import { TABLE } from './src/rates.js';
import { mountWallets } from './src/host.js';
export const name = 'weizhang-codex',
  inject = ['sessionProjections'];
const count = (x) => Number.isSafeInteger(x) && x >= 0;
const text = (x) => (typeof x === 'string' && x.length <= 128 ? x : '');
const route = (r) => ({ provider: text(r?.provider), model: text(r?.model) });
function record(s, d) {
  const src = d?.message?.source,
    a = s.open;
  const r = { turn: s.turn, at: a.at, ...(src ? route(src) : s.route), table: TABLE };
  const u =
    d?.usage ??
    (Array.isArray(d?.stream)
      ? d.stream.findLast((c) => c.type === 'chunk' && c.chunk?.type === 'usage')?.chunk.usage
      : null);
  const m = u?.inputTokens,
    o = u?.outputTokens;
  // In the Harness meter, input excludes cache reads and total includes them.
  const h =
    u?.cacheReadTokens ??
    (count(u?.totalTokens) && u.cacheWriteTokens === 0 && count(m) && count(o)
      ? u.totalTokens - m - o
      : undefined);
  if (
    ![h, m, o, h + m + o].every(count) ||
    (u.cacheWriteTokens ?? 0) !== 0 ||
    (u.totalTokens !== undefined && u.totalTokens !== h + m + o) ||
    (u.reasoningTokens !== undefined && (!count(u.reasoningTokens) || u.reasoningTokens > o))
  )
    return { ...r, gap: true };
  return { ...r, h, m, o };
}
const goodRoute = (r) => r && text(r.provider) === r.provider && text(r.model) === r.model;
const schema = {
  parse(v) {
    if (
      !v ||
      !Array.isArray(v.rows) ||
      !Number.isSafeInteger(v.seq) ||
      typeof v.active !== 'boolean' ||
      !goodRoute(v.route) ||
      !(v.turn === null || count(v.turn)) ||
      !(v.open === null || (count(v.open?.at) && count(v.open?.step))) ||
      !v.rows.every(
        (r) =>
          goodRoute(r) &&
          count(r.turn) &&
          count(r.at) &&
          r.at < 8.64e15 &&
          typeof r.table === 'string' &&
          (r.gap === true || [r.h, r.m, r.o].every(count)),
      )
    )
      throw Error('Invalid WeiZhang snapshot');
    return v;
  },
};
export const projection = {
  key: 'wzCodex1',
  stateVersion: 1,
  stateSchema: schema,
  init: (_, cut = 0) => ({
    rows: [],
    seq: cut - 1,
    turn: null,
    active: false,
    route: route(),
    open: null,
  }),
  apply(s, { type, data: d, seq, time }) {
    if (seq <= s.seq) return s;
    const update = (patch) => ({ ...s, seq, ...patch });
    const close = (data) => (s.open ? [...s.rows, record(s, data)] : s.rows);
    switch (type) {
      case 'request/header':
        return update({ route: route(d.header?.config) });
      case 'turn/start':
        return update({ turn: d.turn, active: true, open: null, rows: close() });
      case 'step/start':
      case 'llm/retry-started':
        if (!s.active || d.turn !== s.turn || !count(d.step)) return s;
        return update({ rows: close(), open: { step: d.step, at: time } });
      case 'assistant/attempt':
      case 'assistant/message':
      case 'llm/retry':
      case 'step/end':
        if (!s.open || s.turn !== d.turn || d.step !== s.open.step) return s;
        return update({ rows: close(type.startsWith('assistant/') ? d : null), open: null });
      case 'turn/end':
        return d.turn !== s.turn ? s : update({ rows: close(), active: false, open: null });
      default:
        return s;
    }
  },
  wire: { viewSchema: schema, view: (s) => s, summary: true },
};
export async function apply(ctx) {
  await ctx.sessionProjections.register(projection);
  ctx.inject?.(['connection'], mountWallets);
}
