import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Widget, Icon } from '../WeiZhang-Codex/src/ui.jsx';
import { TABLE, price } from '../WeiZhang-Codex/src/core.js';
const base = Date.parse('2027-01-07T16:10:00+08:00');
const row = (turn, minutes, h, m, o, pro = false) => ({
  turn,
  at: base - minutes * 60000,
  h,
  m,
  o,
  model: pro ? 'deepseek-v4-pro' : 'deepseek-flash',
  provider: 'deepseek-official',
  table: TABLE,
});
const sessions = [
  {
    id: 'a6516',
    title: '余额可视化插件',
    workspace: 'Harness',
    turn: 5,
    rows: [
      row(1, 114, 285000, 31000, 6100),
      row(2, 94, 189000, 6300, 1900, true),
      row(3, 62, 332000, 16500, 5300),
      row(4, 21, 263500, 12500, 1545),
      row(5, 3, 100000, 5000, 1000),
    ],
  },
  {
    id: 'b1384',
    title: '重构项目工作台',
    workspace: 'Studio',
    turn: 3,
    rows: [
      row(1, 1640, 461000, 13500, 5200, true),
      row(2, 86, 834000, 45600, 8800, true),
      row(3, 17, 326000, 13800, 5110),
    ],
  },
  {
    id: 'c8291',
    title: '整理本周开发记录',
    workspace: 'Notes',
    turn: 2,
    rows: [row(1, 110, 411000, 21500, 2200), row(2, 54, 243000, 10800, 3190)],
  },
  {
    id: 'd1739',
    title: '排查导出格式问题',
    workspace: 'Studio',
    turn: 1,
    rows: [row(1, 2910, 492000, 10650, 8767, true)],
  },
  {
    id: 'e3495',
    title: '文档站导航设计',
    workspace: 'Docs',
    turn: 1,
    rows: [row(1, 14431, 682000, 15800, 4220, true)],
  },
];
function Preview() {
  const [items, setItems] = useState(sessions),
    [id, setId] = useState(sessions[0].id),
    [open, setOpen] = useState(true),
    [dark, setDark] = useState(false),
    [now, setNow] = useState(base),
    [bonus, setBonus] = useState(2),
    [loading, load] = useState(false),
    [paid, pay] = useState(20.57);
  const busy = items.some((x) => x.active);
  function send() {
    if (busy) return;
    const turn = items.find((x) => x.id === id).turn + 1;
    const r = { ...row(turn, 0, 100000, 5000, 1000, turn % 2 === 0), at: now + 60000 };
    setNow(r.at);
    setItems((xs) => xs.map((x) => (x.id === id ? { ...x, active: true, turn } : x)));
    setTimeout(() => {
      const v = price(r) / 1e8;
      setItems((xs) => xs.map((x) => (x.id === id ? { ...x, active: false, rows: [...x.rows, r] } : x)));
      setBonus(Math.max(0, bonus - v));
      pay(paid - Math.max(0, v - bonus));
    }, 1100);
  }
  function theme() {
    document.documentElement.style.colorScheme = dark ? 'light' : 'dark';
    setDark(!dark);
  }
  const wallet = { data: { paid, bonus, currency: 'CNY' }, time: now, failed: 0, loading };
  return (
    <main>
      <header data-demo="">
        <span>
          <Icon name="wallet" size={24} />
          微账 <em> / </em> Codex
        </span>
        <button onClick={theme}>{dark ? '☀　浅色' : '☾　深色'}</button>
      </header>
      <section className="layout">
        <section className="copy" data-demo="">
          <div className="eyebrow">
            <i /> 离线交互预览　 /　模拟数据
          </div>
          <h1>
            这次对话，
            <br />
            花了多少钱？
          </h1>
          <p>
            切换会话，看看每一笔费用记在了哪里。
            <br />
            点击底部余额栏，展开或收起明细。
          </p>
          <div className="cases">
            {items.slice(0, 2).map((s) => (
              <button
                aria-pressed={s.id === id}
                key={s.id}
                onClick={() => {
                  setId(s.id);
                  setOpen(true);
                }}
              >
                {s.title}
              </button>
            ))}
          </div>
          <div className="actions">
            <button onClick={send} disabled={busy}>
              {busy ? '正在模拟请求…' : '模拟发送一轮　↗'}
            </button>
            <button
              onClick={() => {
                setItems(sessions);
                setId(sessions[0].id);
                setNow(base);
                setBonus(2);
                pay(20.57);
                setOpen(true);
              }}
              disabled={busy}
            >
              重置
            </button>
          </div>
          <div className="caption">不连接账户，不发出模型请求。模拟消费优先扣赠金。</div>
        </section>
        <section className="stage">
          {!open && <span className="hint">点击下方余额栏展开 ↑</span>}
          <div className="sample">
            <Widget
              key={id}
              {...{
                items,
                id,
                wallet,
                kind: 'key',
                now,
                open,
                setOpen,
                demo: true,
                refresh: () => {
                  load(true);
                  setTimeout(() => {
                    load(false);
                    setNow((n) => n + 60000);
                  }, 650);
                },
              }}
            />
          </div>
        </section>
      </section>
    </main>
  );
}
createRoot(document.getElementById('app')).render(<Preview />);
