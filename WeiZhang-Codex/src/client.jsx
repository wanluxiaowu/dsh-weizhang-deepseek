import React, { useState, useEffect, useRef, useSyncExternalStore, useMemo } from 'react';
import { Widget } from './ui.jsx';
import { makeWallet } from './core.js';
export const inject = ['slots', 'remote', 'remote.session', 'remote.account', 'accountUi', 'locale'];
const key = 'wzCodex1';
function makeStore(ctx, kind) {
  return makeWallet(async () => {
    if (kind === 'none') return null;
    const account = kind === 'account';
    const ui = ctx.accountUi.getSnapshot();
    if (account && (ui.failed || ui.view?.status !== 'credential-stored')) return null;
    const client = account ? ctx.accountUi.clientMetadata(ctx.locale.getSnapshot().active) : null;
    const send = window.__DSH_TRANSPORT__?.fetch ?? window.fetch.bind(window);
    try {
      const res = await send('api/weizhang-codex/' + kind, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ read: true, client }),
        signal: AbortSignal.timeout(35000),
      });
      if (res.ok) return await res.json();
      if (!account || res.status !== 404) return null;
    } catch {
      if (!account) return null;
    }
    const r = await ctx.remote.account.getBalance(client);
    return r.ok ? r.value : null;
  });
}
export function apply(ctx) {
  const stores = {
    key: makeStore(ctx, 'key'),
    account: makeStore(ctx, 'account'),
    none: makeStore(ctx, 'none'),
  };
  const reset = () => Object.values(stores).forEach((w) => w.reset());
  ctx.on('account-ui/change', (s, changed) => {
    if (changed || s.failed || s.view?.status !== 'credential-stored') stores.account.reset();
  });
  ctx.remote.$on('credentials/record-updated', () => stores.key.reset());
  ctx.remote.$on('credentials/reference-updated', () => stores.key.reset());
  ctx.remote.$on('settings/document-updated', () => stores.key.reset());
  ctx.effect(() => () => reset(), 'weizhang: dispose wallet');
  function Dock({ sessionId: id = '', useProjection, useSessions }) {
    const current = useProjection(key),
      selection = useProjection('modelSelection');
    const list = useSessions((s) => s);
    const [open, setOpen] = useState(false),
      [now, setNow] = useState(Date.now);
    const [cache, setCache] = useState(new Map());
    const provider =
      selection?.next?.provider || current?.route?.provider || selection?.lastUsed?.provider;
    const kind =
      provider === 'deepseek-official' ? 'key' : provider === 'deepseek-account' ? 'account' : 'none';
    const store = stores[kind],
      wallet = useSyncExternalStore(store.subscribe, store.get);
    const items = useMemo(
      () =>
        [...new Set([id, ...list.ids])].map((sid) => {
          const meta = list.byId[sid] || {};
          const saved = cache.get(sid);
          const value =
            (sid === id ? current : null) ??
            list.projectionsBySession?.[sid]?.values?.[key] ??
            meta.projectionValues?.[key] ??
            (saved?.stamp === meta.updatedAt ? saved?.value : null);
          return {
            id: sid,
            title: meta.title || meta.displayTitle || sid.slice(-8),
            workspace: meta.cwd?.split(/[\\/]/).filter(Boolean).at(-1),
            origin: meta.origin,
            parentId: meta.parentId,
            blank: meta.blank,
            running: meta.running,
            stamp: meta.updatedAt,
            rows: value?.rows ?? (meta.blank ? [] : undefined),
            turn: value?.turn,
            active: value?.active,
          };
        }),
      [list, id, current, cache],
    );
    const next = open
      ? items.find(
          (s) =>
            s.id &&
            !s.rows &&
            !s.blank &&
            !s.running &&
            (!cache.has(s.id) || s.stamp !== cache.get(s.id)?.stamp),
        )
      : null;
    useEffect(() => {
      if (!next) return;
      const ctl = new AbortController();
      const timer = setTimeout(async () => {
        let value;
        try {
          const r = await ctx.remote.session.projections({ sessionId: next.id }, ctl.signal);
          if (r.ok && r.value?.kind === 'sequenced') value = r.value.values?.[key];
        } catch {}
        if (!ctl.signal.aborted)
          setCache((old) => new Map(old).set(next.id, { stamp: next.stamp, value }));
      }, 120);
      return () => {
        clearTimeout(timer);
        ctl.abort();
      };
    }, [next?.id, next?.stamp]);
    const active = JSON.stringify(
      items
        .filter((s) => s.running || s.active)
        .map((s) => s.id)
        .sort(),
    );
    const busy = active !== '[]',
      previous = useRef([]),
      finishTimer = useRef(null);
    useEffect(() => {
      previous.current = [];
      return () => clearTimeout(finishTimer.current);
    }, [store]);
    useEffect(() => {
      const live = new Set(JSON.parse(active)),
        finished = previous.current.some((id) => !live.has(id));
      previous.current = [...live];
      if (!finished || kind === 'none') return;
      clearTimeout(finishTimer.current);
      const afterTurn = () => {
        const w = store.get();
        if (w.failed || document.hidden) return;
        const wait = w.attempt + 10000 - Date.now();
        if (wait > 0 || w.loading) {
          finishTimer.current = setTimeout(afterTurn, Math.max(1000, wait));
          return;
        }
        void store.load();
      };
      finishTimer.current = setTimeout(afterTurn, 2600);
    }, [active, kind, store]);
    useEffect(() => {
      if (kind === 'none') return;
      const tick = () => {
        if (document.hidden) return;
        const time = Date.now();
        const w = store.get();
        const wait = w.failed ? Math.min(600000, 30000 * 2 ** (w.failed - 1)) : busy ? 30000 : 300000;
        if (!w.loading && time - w.attempt >= wait) void store.load();
      };
      tick();
      const timer = setInterval(tick, 5000);
      document.addEventListener('visibilitychange', tick);
      return () => {
        clearInterval(timer);
        document.removeEventListener('visibilitychange', tick);
      };
    }, [busy, store, kind, wallet.attempt === 0]);
    useEffect(() => {
      const w = store.get();
      if (open && kind !== 'none' && !document.hidden && !w.failed && Date.now() - w.attempt >= 30000)
        void store.load();
    }, [open, store, kind]);
    useEffect(() => {
      setOpen(false);
    }, [id]);
    useEffect(() => {
      if (!open) return;
      setNow(Date.now());
      const timer = setInterval(() => setNow(Date.now()), 30000);
      return () => clearInterval(timer);
    }, [open]);
    const refresh = () => {
      void store.load();
      setCache((old) => new Map([...old].filter(([, v]) => v.value)));
    };
    return <Widget key={id} {...{ id, items, open, setOpen, wallet, kind, refresh, now }} />;
  }
  ctx.slots.inject('conversation.composer.dock', () =>
    ctx.slots.register({ name: 'conversation.composer.dock', id: 'weizhang-codex', order: 5 }, Dock),
  );
}
