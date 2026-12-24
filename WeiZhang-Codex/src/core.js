import { price } from './rates.js';
export * from './rates.js';
export function stats(rows) {
  const s = { cost: 0, tokens: 0, hit: 0, miss: 0, out: 0, known: 0, missing: 0, usage: 0 };
  for (const r of rows) {
    const v = price(r);
    if (v === null || !Number.isSafeInteger(v + s.cost)) s.missing++;
    else {
      s.cost += v;
      s.known++;
    }
    if (!r.gap) {
      s.hit += r.h;
      s.miss += r.m;
      s.out += r.o;
      s.tokens += r.h + r.m + r.o;
      s.usage++;
    }
  }
  return s;
}
export function money(s) {
  return !s.known
    ? '—'
    : (s.missing ? '已计 ' : '') +
        (s.cost > 0 && s.cost < 10000
          ? '<¥0.0001'
          : '≈¥' + (Math.round(s.cost / 10000) / 10000).toFixed(4));
}
export function groupSessions(sessions, focusId) {
  const groups = new Map(),
    all = new Map(sessions.map((s) => [s.id, s]));
  const rootOf = (s) => {
    let root = s;
    const seen = new Set();
    while (root.origin === 'subagent' && all.has(root.parentId) && !seen.has(root.parentId)) {
      seen.add(root.id);
      root = all.get(root.parentId);
    }
    return root;
  };
  const focus = focusId != null && all.has(focusId) ? rootOf(all.get(focusId)) : null;
  for (const s of all.values()) {
    const root = rootOf(s);
    if (focus && root !== focus) continue;
    if (!groups.has(root.id)) groups.set(root.id, { ...root, rows: [], members: [], incomplete: false });
    const g = groups.get(root.id);
    g.members.push(s.id);
    if (!s.rows) g.incomplete = true;
    for (const r of s.rows || []) g.rows.push(s === root ? r : { ...r, child: s.id });
  }
  return [...groups.values()];
}
const amount = (x) =>
  typeof x === 'string' && /^-?\d+(\.\d+)?$/.test(x) && Number.isFinite(+x) ? +x : null;
export function readWallet(v) {
  if (v?.status !== 'ready' || !Array.isArray(v.value)) return null;
  const w = v.value.find((x) => x.currency === 'CNY') ?? v.value.find((x) => x.currency === 'USD');
  if (!w || amount(w.balance) === null) return null;
  const bonus = v.bonusWallets?.find((b) => b.currency === w.currency);
  return {
    currency: w.currency,
    paid: amount(w.balance),
    bonus: bonus ? amount(bonus.balance) : v.bonusWallets?.length === 0 ? 0 : null,
  };
}
export function readKey(v) {
  const list = v?.balance_infos;
  if (!Array.isArray(list)) return null;
  const w = list.find((x) => x.currency === 'CNY') ?? list.find((x) => x.currency === 'USD');
  if (!w || amount(w.topped_up_balance) === null) return null;
  return {
    currency: w.currency,
    paid: amount(w.topped_up_balance),
    bonus: amount(w.granted_balance),
    total: amount(w.total_balance),
  };
}
export function makeWallet(query) {
  const initial = { data: null, time: 0, loading: false, failed: 0, attempt: 0 };
  let state = initial,
    epoch = 0,
    flight = null;
  const listeners = new Set();
  const set = (s) => {
    state = s;
    for (const f of listeners) f();
  };
  return {
    get: () => state,
    subscribe: (f) => {
      listeners.add(f);
      return () => listeners.delete(f);
    },
    reset() {
      epoch++;
      flight = null;
      set(initial);
    },
    load() {
      if (flight) return flight;
      const id = epoch;
      set({ ...state, loading: true, attempt: Date.now() });
      flight = Promise.resolve()
        .then(query)
        .then((v) => (v?.status ? readWallet(v) : v))
        .catch(() => null)
        .then((data) => {
          if (id !== epoch) return;
          flight = null;
          set(
            data && Number.isFinite(data.paid)
              ? { ...initial, data, time: Date.now(), attempt: Date.now() }
              : { ...state, loading: false, failed: state.failed + 1 },
          );
        });
      return flight;
    },
  };
}
