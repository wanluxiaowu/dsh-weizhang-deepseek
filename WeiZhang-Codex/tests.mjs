import test from 'node:test';
import assert from 'node:assert/strict';
import { projection as p, apply } from './index.js';
import { period, stats, day, price, groupSessions, money, readWallet, makeWallet } from './src/core.js';
const t = Date.parse('2026-12-24T09:00:00+08:00'),
  route = { provider: 'deepseek-account', model: 'deepseek-flash' },
  usage = {
    inputTokens: 5000,
    outputTokens: 1000,
    cacheReadTokens: 100000,
    totalTokens: 106000,
    reasoningTokens: 300,
  };
const ev = (type, data = {}, time = t) => ({ type, time, data: { turn: 1, step: 1, ...data } });
const msg = (u = usage, r = route) =>
  ev('assistant/message', { message: { source: r, content: 'private' }, usage: u });
const begin = [ev('turn/start'), ev('request/header', { header: { config: route } }), ev('step/start')],
  end = [ev('step/end'), ev('turn/end')];
const run = (list, cut = 0) =>
  list.reduce((s, e, seq) => p.apply(s, { ...e, seq }), p.init({ id: 'x' }, cut));
const full = [...begin, msg(), ...end];
test('独立注册，宿主负责持久回放', async () => {
  let def;
  await apply({
    sessionProjections: {
      register(x) {
        def = x;
      },
    },
  });
  assert.equal(def.key, 'wzCodex1');
  const s = run(full);
  assert.deepEqual(def.stateSchema.parse(JSON.parse(JSON.stringify(s))), s);
  assert.ok(!JSON.stringify(s).includes('private'));
  assert.throws(() => def.stateSchema.parse({}));
});
test('北京时间峰谷、周末和假日', () => {
  for (const [h, v] of [
    [-1, 0],
    [0, 1],
    [3, 0],
    [5, 1],
    [9, 0],
    [48, 0],
  ])
    assert.equal(period(t + h * 3600000), v);
  assert.equal(period(Date.parse('2026-10-01T02:00Z')), 0);
  assert.equal(period(Date.parse('2027-02-08T02:00Z')), 0);
  assert.notEqual(day(t - 9 * 36e5 - 1), day(t - 9 * 36e5));
});
test('分桶、高峰、空闲，推理不重复计费', () => {
  const r = run(full).rows[0];
  assert.equal(price(r), 2200000);
  assert.equal(price({ ...r, at: t - 1 }), 1100000);
  assert.equal(stats([r]).tokens, 106000);
  assert.equal(money(stats([r])), '≈¥0.0220');
  assert.equal(stats([r]).hit, 100000);
  assert.equal(price({ ...r, model: 'deepseek-v4-pro' }), 10200000);
});
test('流式样本只取末次，重试为独立调用', () => {
  let stream = [usage, { ...usage }].map((usage) => ({
    type: 'chunk',
    chunk: { type: 'usage', usage },
  }));
  const s = run([
    ...begin,
    ev('assistant/attempt', { stream }),
    ev('llm/retry'),
    ev('llm/retry-started'),
    msg(),
    msg(),
    ...end,
  ]);
  assert.equal(stats(s.rows).cost, 4400000);
  assert.equal(s.rows.length, 2);
  assert.equal(s.active, false);
  assert.equal(p.apply(s, { ...msg(), seq: 2 }), s);
});
test('继承的分支不计费，重新发送单独收费', () => {
  assert.equal(run([...full, ...full], full.length).rows.length, 1);
  assert.equal(run(full, full.length).rows.length, 0);
});
test('中断、未知模型、错误总数、非官方渠道均不假定为零', () => {
  for (const s of [
    run([...begin, ...end]),
    run([...begin, msg(usage, { ...route, model: 'other' })]),
    run([...begin, msg({ ...usage, totalTokens: 1 })]),
    run([...begin, msg(usage, { ...route, provider: 'proxy' })]),
  ])
    assert.equal(money(stats(s.rows)), '—');
});
test('输入缓存按 Token 加权，不平均百分比', () => {
  const a = run(full).rows[0],
    b = run([...begin, msg({ inputTokens: 95000, outputTokens: 0, cacheReadTokens: 0 })]).rows[0];
  const x = stats([a, b]);
  assert.equal(x.hit / (x.hit + x.miss), 0.5);
  assert.equal(money(stats([{ ...a, h: 1, m: 0, o: 0 }])), '<¥0.0001');
});
test('两会话、嵌套子任务、分支与跨日', () => {
  let r = run(full).rows[0];
  const g = groupSessions([
    { id: 'a', rows: [r] },
    { id: 'b', origin: 'subagent', parentId: 'a', rows: [r] },
    { id: 'c', parentId: 'b', origin: 'subagent', rows: [r] },
    { id: 'd', origin: 'side', parentId: 'a', rows: [{ ...r, at: t - 86400000 }] },
  ]);
  assert.equal(g.length, 2);
  assert.equal(stats(g[0].rows).cost, 6600000);
  assert.equal(stats(g.flatMap((x) => x.rows).filter((x) => day(x.at) === day(t))).cost, 6600000);
});
test('钱包正确选币种，空响应不造余额', () => {
  assert.deepEqual(
    readWallet({
      status: 'ready',
      value: [
        { currency: 'USD', balance: '9' },
        { currency: 'CNY', balance: '20.57' },
      ],
      bonusWallets: [{ currency: 'CNY', balance: '2' }],
    }),
    { paid: 20.57, bonus: 2, currency: 'CNY' },
  );
  assert.equal(readWallet({ status: 'failed' }), null);
});
test('并发刷新合并，身份切换后丢弃旧结果', async () => {
  let resolve,
    n = 0;
  const w = makeWallet(() => {
    n++;
    return new Promise((r) => (resolve = r));
  });
  const a = w.load();
  w.load();
  await Promise.resolve();
  assert.equal(n, 1);
  w.reset();
  resolve({ status: 'ready', value: [{ currency: 'CNY', balance: '1' }], bonusWallets: [] });
  await a;
  assert.equal(w.get().data, null);
});
import { readKey } from './src/core.js';
import { keyBalance } from './src/host.js';
test('官方钱包只显示同一币种，充值不含赠金', () => {
  const balance_infos = [
    { currency: 'USD', topped_up_balance: '9.5' },
    { currency: 'CNY', topped_up_balance: '20.57', total_balance: '22.57', granted_balance: '2' },
  ];
  assert.deepEqual(readKey({ balance_infos }), { currency: 'CNY', paid: 20.57, total: 22.57, bonus: 2 });
  assert.equal(readKey({ balance_infos: [{ currency: 'CNY', total_balance: '10' }] }), null);
  assert.equal(readKey({ balance_infos: balance_infos.slice(0, 1) }).bonus, null);
});
test('模拟授权，只访问官方余额接口且禁止跳转', async () => {
  let calls = 0;
  const url = 'https://api.deepseek.com/user/balance';
  const fake = async (dest, request) => {
    calls++;
    assert.equal(dest, url);
    assert.equal(request.redirect, 'error');
    assert.equal(request.method, 'GET');
    return Response.json({ balance_infos: [{ currency: 'CNY', topped_up_balance: '11.00' }] });
  };
  const auth = (endpoint) => ({
    authorize: async (req) => {
      assert.equal(req.destination.url, url);
      return { kind: 'api-key', endpoint, headers: {} };
    },
  });
  assert.equal((await keyBalance(auth(url), fake)).paid, 11);
  assert.equal(await keyBalance(auth('https://example.invalid/'), fake), null);
  assert.equal(calls, 1);
});
test('更新失败保留上次快照，清理后不显示旧值', async () => {
  let i = 0;
  const w = makeWallet(async () => {
    if (i++) throw Error('offline');
    return { paid: 20, currency: 'CNY' };
  });
  await w.load();
  const stamp = w.get().time;
  await w.load();
  assert.equal(w.get().time, stamp);
  assert.equal(w.get().data.paid, 20);
  assert.equal(w.get().failed, 1);
  w.reset();
  assert.equal(w.get().data, null);
});
test('缺失缓存仅在总数和写入量已知时推导，缺价不回填', () => {
  const s = run([...begin, msg({ ...usage, cacheReadTokens: undefined, cacheWriteTokens: 0 }), ...end]);
  assert.equal(s.rows[0].h, 100000);
  assert.equal(price({ ...s.rows[0], at: t - 86400000 }), null);
  assert.equal(run([...begin, msg({ ...usage, cacheReadTokens: undefined }), ...end]).rows[0].gap, true);
});
test('收起时仅折叠目标根会话，忽略无关会话的请求', () => {
  const a = run(full).rows[0];
  const xs = groupSessions(
    [
      { id: 'a', rows: [a] },
      { id: 'c', parentId: 'a', origin: 'subagent', rows: [a] },
      {
        id: 'b',
        get rows() {
          throw Error('unrelated');
        },
      },
    ],
    'c',
  );
  assert.equal(xs.length, 1);
  assert.equal(xs[0].rows.length, 2);
});
