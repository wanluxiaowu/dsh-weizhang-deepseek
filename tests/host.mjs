if (!process.env.DSHP)
  throw Error('Set DSHP to the Harness node_modules/@deepseek-ai directory. See README.');
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
import * as plugin from '../WeiZhang-Codex/index.js';
const get = (pkg, file = 'index') =>
  import(pathToFileURL(process.env.DSHP + '/' + pkg + '/lib/' + file + '.js'));
const { Context } = await get('cordis'),
  { SessionDataService, ReadonlyArraySessionData } = await get('dsh-session-data'),
  { SessionProjectionRegistry } = await get('dsh-session-projection'),
  { deriveTurnTokenUsage } = await get('dsh-token-meter', 'types/client'),
  { HostConnectionService, ConnectionAuthentication } = await get('dsh-client-connection');
const ctx = new Context();
try {
  await ctx.plugin(SessionDataService);
  await ctx.plugin(SessionProjectionRegistry);
  await ctx.plugin(ConnectionAuthentication);
  await ctx.plugin({
    inject: ['connection.authentication'],
    apply(c) {
      new HostConnectionService(c, []);
    },
  });
  let calls = 0;
  await ctx.plugin((c) => {
    c.provide('deepseekAccount', {
      getBalance: async () => {
        calls++;
        return { status: 'ready', value: [{ currency: 'CNY', balance: '12.34' }], bonusWallets: [] };
      },
    });
    c.provide('deepseekAuth', { authorize: async () => undefined });
  });
  const f = ctx.plugin(plugin);
  await f;
  await new Promise((r) => setTimeout(r, 35));
  const header = { id: 'offline', createdAt: Date.now() };
  const route = { provider: 'deepseek-official', model: 'deepseek-flash' };
  const usage = {
    inputTokens: 5000,
    outputTokens: 1000,
    cacheReadTokens: 100000,
    cacheWriteTokens: 0,
    totalTokens: 106000,
  };
  const events = [
    'turn/start',
    'request/header',
    'step/start',
    'assistant/message',
    'step/end',
    'turn/end',
  ].map((type, seq) => ({
    seq,
    type,
    time: Date.parse('2026-12-24T03:05Z') + seq,
    data: {
      turn: 1,
      step: 1,
      ...(seq === 1
        ? { header: { config: route } }
        : seq === 3
          ? { usage, stream: [], message: { source: route } }
          : {}),
    },
  }));
  const log = new ReadonlyArraySessionData({ header, inheritedEventCount: 0, events }, ctx.sessionData);
  const check = ctx.sessionProjections.getProjections(log);
  console.log(check);
  assert(!check.error);
  const r = check.values.wzCodex1.rows[0];
  const derived = deriveTurnTokenUsage(events);
  assert.equal(r.m + r.o + r.h, derived.totalTokens);
  console.log('official token-meter PASS');
  const handler = ctx.connection.createSharedFetchHandler('/api');
  const read = (kind, peer = ctx.connection.browserPeer) =>
    handler.fetch(
      new Request('http://localhost/api/weizhang-codex/' + kind, {
        method: 'POST',
        body: JSON.stringify({
          read: true,
          client: { version: '0.3.0-rc.5', timezoneOffsetSeconds: 28800, locale: 'zh' },
        }),
      }),
      peer,
    );
  const res = await Promise.all([read('account'), read('account')]);
  assert.equal(res[0].status, 200);
  assert.equal((await res[0].json()).paid, 12.34);
  assert.equal(calls, 1);
  assert.equal((await read('account', { principal: { kind: 'guest' } })).status, 403);
  assert.equal(await (await read('key')).json(), null);
  console.log('owner-only wallet route PASS');
  await f.dispose();
  assert.equal((await read('account')).status, 404);
  console.log('dispose PASS');
} finally {
  await ctx.fiber.dispose();
}
