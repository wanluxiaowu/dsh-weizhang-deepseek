import React, { useState, useRef, useLayoutEffect, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { TABLE, stats, money, day, period, rates, label, groupSessions } from './core.js';
import css from './style.css';
const paths = {
  wallet:
    'M19 8V5a1 1 0 0 0-1.3-1L5 7a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2H5m16 5h-5a2 2 0 0 0 0 4h5',
  up: 'm6 15 6-6 6 6',
  right: 'm9 6 6 6-6 6',
  back: 'm14 6-6 6 6 6',
  close: 'm6 6 12 12m0-12L6 18',
  refresh: 'M20 10a8 8 0 1 0 0 5M20 4v6h-6',
  list: 'M8 6h12M8 12h12M8 18h12M4 6h.2M4 12h.2M4 18h.2',
  rank: 'M4 20V10h4v10m2 0V4h4v16m2 0v-7h4v7',
};
export const Icon = ({ name, size = 16 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    fill="none"
    aria-hidden="true"
  >
    <path d={paths[name]} />
  </svg>
);
const exact = (n) => n.toLocaleString('en-US'),
  compact = (n) =>
    n >= 1e6 ? (n / 1e6).toFixed(2) + 'M' : n >= 1e4 ? (n / 1000).toFixed(1) + 'K' : exact(n);
const clock = (t) => new Date(t + 8 * 36e5).toISOString().slice(11, 16),
  when = (t) => day(t).slice(5) + ' ' + clock(t);
const funds = (w, n) => (Number.isFinite(n) ? (w.currency === 'USD' ? '$' : '¥') + n.toFixed(2) : '—');
const names = { key: '官方 API Key', account: 'Harness 登录', none: '路线未确认' };
const pct = (n, total) => (total ? ((100 * n) / total).toFixed(1) + '%' : '—');
function split(rows, key) {
  const m = new Map();
  for (const r of rows) {
    let k = key(r);
    if (!m.has(k)) m.set(k, []);
    m.get(k).push(r);
  }
  return Array.from(m, ([name, rows]) => ({ name, rows, ...stats(rows) }));
}
function summary(s) {
  return `共 ${exact(s.tokens)} Token · 输入命中 ${exact(s.hit)} · 未命中 ${exact(s.miss)} · 输出 ${exact(s.out)}`;
}
function ModelRows({ g, s }) {
  const models = split(g.rows, (r) => label(r.model)).sort((a, b) => b.cost - a.cost);
  return (
    <div className="wz-section">
      <div className="wz-line">
        <strong>模型费用占比</strong>
        <small>本会话 · 已计价部分</small>
      </div>
      {models.length ? (
        <>
          <div className="wz-stack">
            {models.map(
              (m) =>
                m.cost > 0 && (
                  <span
                    key={m.name}
                    style={{ width: (100 * m.cost) / s.cost + '%', background: color(m.name) }}
                  />
                ),
            )}
          </div>
          {models.map((m) => (
            <div className="wz-line wz-model" key={m.name} title={summary(m)}>
              <span>
                <i style={{ background: color(m.name) }} />
                {m.name}
              </span>
              <small>{m.known ? pct(m.cost, s.cost) : '待核实'}</small>
              <b>{money(m)}</b>
            </div>
          ))}
        </>
      ) : (
        <p>还没有可统计的请求</p>
      )}
    </div>
  );
}
const color = (n) => (n === 'Flash' ? 'var(--green)' : n === 'Pro' ? 'var(--blue)' : 'var(--muted)');
function Overview({ g, s, turn, session, today, kind, wallet, refresh, go, coverage, demo }) {
  const { data: w, loading, failed, time } = wallet;
  const [tokens, setTokens] = useState(false);
  const total = w?.total ?? (w?.bonus != null ? w.paid + w.bonus : null);
  return (
    <>
      <div className="wz-hero">
        <div className="wz-line">
          <span>
            充值余额<span className="wz-kind">{names[kind]}</span>
          </span>
          <button
            type="button"
            disabled={loading || kind === 'none'}
            onClick={refresh}
            aria-label="刷新余额"
          >
            <Icon name="refresh" size={14} />
            {loading ? '更新中' : failed ? '重试' : time ? clock(time) + ' 更新' : '刷新'}
          </button>
        </div>
        <div className="wz-big">{funds(w, w?.paid)}</div>
        {w && (
          <div className="wz-line">
            <span>
              赠金　<b>{funds(w, w.bonus)}</b>
            </span>
            <span>
              可用合计　<b>{funds(w, total)}</b>
            </span>
          </div>
        )}
        {!!failed && (
          <div>
            {w
              ? `更新失败，显示 ${when(time)} 的余额`
              : kind === 'key'
                ? '暂不可用，请检查官方 Key 和网络'
                : '请检查 Harness 登录状态和网络'}
          </div>
        )}
        {kind === 'none' && <small>选择官方模型并发送后，才能确认钱包。</small>}
      </div>
      <div className="wz-metrics">
        {[
          ['本轮', turn],
          ['会话累计', session],
          ['今日 · 本机', money(today)],
        ].map(([name, value]) => (
          <div key={name}>
            <small>{name}</small>
            <b>{value}</b>
          </div>
        ))}
      </div>
      <button
        type="button"
        className="wz-line wz-usage"
        title={summary(s)}
        onClick={() => setTokens(!tokens)}
        aria-expanded={tokens}
      >
        <span>
          会话 Token　<b>{s.usage ? compact(s.tokens) : '—'}</b>
        </span>
        <span>
          缓存命中　<b>{pct(s.hit, s.hit + s.miss)}</b>
        </span>
        <Icon name={tokens ? 'up' : 'right'} size={13} />
      </button>
      {tokens && <p className="wz-note">{s.usage ? summary(s) : '无可用明细'}</p>}
      <ModelRows g={g} s={s} />
      <div className="wz-nav">
        {[
          ['list', '逐轮明细'],
          ['rank', '历史排行'],
        ].map(([k, t]) => (
          <button type="button" key={k} onClick={() => go(k)}>
            <Icon name={k} />
            {t}
            <Icon name="right" size={14} />
          </button>
        ))}
      </div>
      <div className="wz-note">
        {s.missing > 0 && <div>本会话有 {s.missing} 笔缺用量或价格，未计入费用。</div>}
        {g.members.length > 1 && <div>会话含子任务；本轮仅计当前对话。</div>}
        {coverage}北京时间 · {TABLE} 参考价，非账户账单。
        {!demo && (
          <a href="https://platform.deepseek.com/usage" target="_blank" rel="noreferrer">
            平台用量 ↗
          </a>
        )}
      </div>
    </>
  );
}
function Turns({ g }) {
  const list = split(g.rows, (r) => (r.child || '') + ':' + r.turn).sort(
    (a, b) => b.rows.at(-1).at - a.rows.at(-1).at,
  );
  const [n, setN] = useState(25);
  return (
    <>
      <div className="wz-line wz-sub">
        <strong>{g.title || '当前会话'}</strong>
        <b>{money(stats(g.rows))}</b>
      </div>
      <div className="wz-note">
        北京时间 · 点击展开请求。单价顺序为命中 / 未命中 / 输出，单位元 / 百万 Token。
      </div>
      {!list.length && <p>还没有已记录的轮次</p>}
      {list.slice(0, n).map((a) => {
        const first = a.rows[0];
        return (
          <details key={a.name}>
            <summary>
              <div className="wz-line">
                <strong>
                  {first.child ? '子任务 · ' : ''}第 {first.turn} 轮
                </strong>
                <b>{money(a)}</b>
              </div>
              <div className="wz-line">
                <small>
                  {when(first.at)} · {[...new Set(a.rows.map((r) => label(r.model)))].join(' / ')}
                </small>
                <small>{a.usage ? compact(a.tokens) + ' Token' : '用量缺失'}</small>
              </div>
            </summary>
            {a.rows.map((r, i) => {
              const u = rates(r);
              return (
                <div className="wz-detail" key={i}>
                  <div className="wz-line">
                    <b>
                      {clock(r.at)}　{label(r.model)}
                    </b>
                    <b>{money(stats([r]))}</b>
                  </div>
                  <div>
                    {r.gap
                      ? '缺少完整用量'
                      : `命中 ${exact(r.h)}　未中 ${exact(r.m)}　输出 ${exact(r.o)}`}
                  </div>
                  <div>
                    {u
                      ? `${period(r.at) ? '高峰' : '空闲'} · ${u.map((v) => v / 100).join(' / ')}`
                      : '渠道或历史价格待核实'}{' '}
                    ·{' '}
                    {r.provider === 'deepseek-account'
                      ? '登录'
                      : r.provider === 'deepseek-official'
                        ? '官方 Key'
                        : '其他'}
                  </div>
                </div>
              );
            })}
          </details>
        );
      })}
      {n < list.length && (
        <button type="button" onClick={() => setN(n + 25)}>
          加载更多
        </button>
      )}
    </>
  );
}
function Rankings({ groups, filter, setFilter, show, coverage }) {
  const list = groups
    .filter((g) => g.rows.length)
    .map((g) => ({ ...g, ...stats(g.rows) }))
    .sort((a, b) => Number(!!b.known) - Number(!!a.known) || b.cost - a.cost);
  const [n, setN] = useState(30);
  const total = stats(list.flatMap((g) => g.rows));
  return (
    <>
      <div className="wz-tabs">
        {['今日', '近 7 天', '全部'].map((t, i) => (
          <button type="button" key={t} aria-pressed={filter === i} onClick={() => setFilter(i)}>
            {t}
          </button>
        ))}
      </div>
      <div className="wz-line wz-sub">
        <small>{list.length} 个会话 · 已计费用</small>
        <b>{money(total)}</b>
      </div>
      {list.slice(0, n).map((g, i) => (
        <button type="button" key={g.id} className="wz-rank" onClick={() => show(g.id)}>
          <small>{String(i + 1).padStart(2, '0')}</small>
          <span>
            <span className="wz-line">
              <strong>{g.title}</strong>
              <b>
                {g.incomplete && g.known && !g.missing ? '已计 ' : ''}
                {money(g)}
              </b>
            </span>
            <span className="wz-line">
              <small>
                {g.workspace || '本机'} · {g.id.slice(-5)}
              </small>
              <small>{g.known ? pct(g.cost, total.cost) : '待核实'}</small>
            </span>
            <span className="wz-bar">
              <i style={{ width: (total.cost ? (g.cost / total.cost) * 100 : 0) + '%' }} />
            </span>
          </span>
        </button>
      ))}
      {n < list.length && (
        <button type="button" onClick={() => setN(n + 30)}>
          加载更多
        </button>
      )}
      <div className="wz-note">{coverage}北京时间，按请求开始时间归属。</div>
    </>
  );
}
export function Widget({ items, id, wallet, kind, refresh, now, open, setOpen, demo = false, scope }) {
  const [page, go] = useState('home'),
    [filter, setFilter] = useState(2),
    [selected, select] = useState('');
  const dock = useRef(),
    card = useRef(),
    body = useRef();
  const groups = useMemo(() => groupSessions(items, open ? null : id), [items, id, open]);
  const current = items.find((s) => s.id === id);
  const g = groups.find((g) => g.members.includes(id)) ?? { rows: [], members: [] };
  const s = stats(g.rows),
    recent = (current?.rows || []).filter((r) => r.turn === current.turn),
    w = wallet.data;
  const session =
    current?.blank && !g.rows.length && !current.active
      ? '≈¥0.0000'
      : g.incomplete && s.known && !s.missing
        ? '已计 ' + money(s)
        : money(s);
  const turn = current?.active && !recent.length ? '统计中' : money(stats(recent));
  const balance = w ? funds(w, w.paid) : wallet.loading ? '…' : '—';
  const today = day(now),
    min = filter === 2 ? '' : filter === 1 ? day(now - 6 * 864e5) : today;
  const ranked =
    page === 'rank' || page === 'other'
      ? groups.map((g) => ({ ...g, rows: g.rows.filter((r) => day(r.at) >= min && day(r.at) <= today) }))
      : [];
  const todayStats = open
    ? stats(groups.flatMap((g) => g.rows.filter((r) => day(r.at) === today)))
    : null;
  const missing = open ? items.filter((s) => !s.rows && !s.blank).length : 0;
  if (missing && todayStats) todayStats.missing += missing;
  const coverage = (
    <div>
      本机可见会话 · 不区分账号{missing ? ` · ${missing} 个未加载` : ''}
      {scope}
    </div>
  );
  const close = () => {
    setOpen(false);
    dock.current?.focus({ preventScroll: true });
  };
  useEffect(() => {
    if (!open) {
      go('home');
      setFilter(2);
    }
  }, [open]);
  useLayoutEffect(() => {
    if (!open) return;
    const place = () => {
      const a = dock.current?.getBoundingClientRect(),
        c = card.current;
      if (!a || !c) return;
      const left = Math.max(8, Math.min(a.left, innerWidth - c.offsetWidth - 8)),
        above = a.top > innerHeight - a.bottom;
      Object.assign(c.style, {
        left: left + 'px',
        bottom: above ? innerHeight - a.top + 8 + 'px' : 'auto',
        top: above ? 'auto' : a.bottom + 8 + 'px',
        maxHeight: Math.max(60, (above ? a.top : innerHeight - a.bottom) - 16) + 'px',
      });
    };
    const outside = (e) => {
      if (
        !card.current?.contains(e.target) &&
        !dock.current?.contains(e.target) &&
        !(demo && e.target.closest('[data-demo]'))
      )
        setOpen(false);
    };
    const key = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        close();
      }
    };
    place();
    card.current?.focus({ preventScroll: true });
    const observer = new ResizeObserver(place);
    observer.observe(dock.current);
    document.addEventListener('pointerdown', outside, true);
    document.addEventListener('keydown', key, true);
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    return () => {
      observer.disconnect();
      document.removeEventListener('pointerdown', outside, true);
      document.removeEventListener('keydown', key, true);
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place, true);
    };
  }, [open]);
  useLayoutEffect(() => {
    if (body.current) body.current.scrollTop = 0;
  }, [page, filter]);
  const title = page === 'home' ? '微账' : page === 'rank' ? '历史排行' : '逐轮明细';
  const selectedGroup = page === 'other' ? ranked.find((x) => x.id === selected) : g;
  return (
    <div className="wz-wrap">
      <style>{css}</style>
      <button
        type="button"
        className="wz-dock"
        ref={dock}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        title={`微账 · Codex ｜ ${names[kind]} · 充值余额 ${balance}　 本轮 ${turn}　 会话 ${session}`}
      >
        <Icon name="wallet" size={15} />
        <span className="wz-label">充值余额</span>
        <b>
          {balance}
          {wallet.failed && w ? ' *' : ''}
        </b>
        <span className="wz-turn">本轮 {turn}</span>
        <span className="wz-total">会话 {session}</span>
        <Icon name="up" size={13} />
      </button>
      {open &&
        createPortal(
          <div
            ref={card}
            className="wz-card"
            role="dialog"
            aria-label={title}
            tabIndex={-1}
            onKeyDown={(e) => e.stopPropagation()}
          >
            <div className="wz-head">
              {page !== 'home' ? (
                <button
                  type="button"
                  aria-label="返回"
                  onClick={() => go(page === 'other' ? 'rank' : 'home')}
                >
                  <Icon name="back" />
                </button>
              ) : (
                <Icon name="wallet" size={19} />
              )}
              <strong>{title}</strong>
              {page === 'home' && <small>CODEX</small>}
              {demo && <small>演示数据</small>}
              <button type="button" aria-label="关闭" onClick={close}>
                <Icon name="close" size={18} />
              </button>
            </div>
            <div className="wz-body" ref={body}>
              {page === 'home' ? (
                <Overview
                  {...{
                    g,
                    s,
                    turn,
                    session,
                    today: todayStats,
                    kind,
                    wallet,
                    refresh,
                    go,
                    coverage,
                    demo,
                  }}
                />
              ) : page === 'rank' ? (
                <Rankings
                  groups={ranked}
                  {...{ filter, setFilter, coverage }}
                  show={(id) => {
                    select(id);
                    go('other');
                  }}
                />
              ) : selectedGroup ? (
                <Turns g={selectedGroup} />
              ) : (
                <p>该会话已不可用</p>
              )}
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
