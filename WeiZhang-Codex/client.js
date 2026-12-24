window.__ModuleLoader__.load({id:'@local/weizhang-codex',factory(require){const module={exports:{}};
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key2 of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key2) && key2 !== except)
        __defProp(to, key2, { get: () => from[key2], enumerable: !(desc = __getOwnPropDesc(from, key2)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/client.jsx
var client_exports = {};
__export(client_exports, {
  apply: () => apply,
  inject: () => inject
});
module.exports = __toCommonJS(client_exports);
var import_react2 = __toESM(require("react"), 1);

// src/ui.jsx
var import_react = __toESM(require("react"), 1);
var import_react_dom = require("react-dom");

// src/rates.js
var TABLE = "2026-12-24";
var holidays = [
  "0101-0103 0215-0223 0404-0406 0501-0505 0619-0621 0925-0927 1001-1007",
  "0101-0103 0205-0213 0403-0405 0501-0505 0609-0609 0915-0915 1001-1007"
].map((x) => x.split(" ").map((y) => y.split("-")));
var day = (at) => new Date(at + 8 * 36e5).toISOString().slice(0, 10);
function period(at) {
  const d = new Date(at + 8 * 36e5), h = d.getUTCHours(), w = d.getUTCDay();
  if (!w || w === 6 || !(h >= 9 && h < 12 || h >= 14 && h < 18)) return 0;
  const md = day(at).slice(5).replace("-", ""), ranges = holidays[d.getUTCFullYear() - 2026];
  return !ranges ? null : +!ranges.some(([a, b]) => a <= md && md <= b);
}
function label(model) {
  if (["deepseek-flash", "deepseek-v4-flash", "deepseek-v4-flash-vision-exp"].includes(model))
    return "Flash";
  return model === "deepseek-v4-pro" ? "Pro" : model || "未知模型";
}
function rates(r) {
  if (!["deepseek-account", "deepseek-official"].includes(r.provider) || r.table !== TABLE) return null;
  const k = period(r.at);
  if (k === null || day(r.at) < TABLE || day(r.at) > "2027-12-31") return null;
  if (["deepseek-flash", "deepseek-v4-flash", "deepseek-v4-flash-vision-exp"].includes(r.model))
    return k ? [4, 200, 800] : [2, 100, 400];
  return r.model === "deepseek-v4-pro" ? k ? [30, 900, 2700] : [15, 450, 1350] : null;
}
function price(r) {
  const a = rates(r);
  if (!a || r.gap) return null;
  const v = r.h * a[0] + r.m * a[1] + r.o * a[2];
  return Number.isSafeInteger(v) ? v : null;
}

// src/core.js
function stats(rows) {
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
function money(s) {
  return !s.known ? "—" : (s.missing ? "已计 " : "") + (s.cost > 0 && s.cost < 1e4 ? "<¥0.0001" : "≈¥" + (Math.round(s.cost / 1e4) / 1e4).toFixed(4));
}
function groupSessions(sessions, focusId) {
  const groups = /* @__PURE__ */ new Map(), all = new Map(sessions.map((s) => [s.id, s]));
  const rootOf = (s) => {
    let root = s;
    const seen = /* @__PURE__ */ new Set();
    while (root.origin === "subagent" && all.has(root.parentId) && !seen.has(root.parentId)) {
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
var amount = (x) => typeof x === "string" && /^-?\d+(\.\d+)?$/.test(x) && Number.isFinite(+x) ? +x : null;
function readWallet(v) {
  if (v?.status !== "ready" || !Array.isArray(v.value)) return null;
  const w = v.value.find((x) => x.currency === "CNY") ?? v.value.find((x) => x.currency === "USD");
  if (!w || amount(w.balance) === null) return null;
  const bonus = v.bonusWallets?.find((b) => b.currency === w.currency);
  return {
    currency: w.currency,
    paid: amount(w.balance),
    bonus: bonus ? amount(bonus.balance) : v.bonusWallets?.length === 0 ? 0 : null
  };
}
function makeWallet(query) {
  const initial = { data: null, time: 0, loading: false, failed: 0, attempt: 0 };
  let state = initial, epoch = 0, flight = null;
  const listeners = /* @__PURE__ */ new Set();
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
      flight = Promise.resolve().then(query).then((v) => v?.status ? readWallet(v) : v).catch(() => null).then((data) => {
        if (id !== epoch) return;
        flight = null;
        set(
          data && Number.isFinite(data.paid) ? { ...initial, data, time: Date.now(), attempt: Date.now() } : { ...state, loading: false, failed: state.failed + 1 }
        );
      });
      return flight;
    }
  };
}

// src/style.css
var style_default = ".wz-wrap,\n.wz-card {\n  --fg: var(--dsw-alias-label-primary, light-dark(#18312d, #eef7f4));\n  --muted: var(--dsw-alias-label-secondary, light-dark(#62736f, #adbfba));\n  --panel: var(--dsw-specific-menu, light-dark(white, #1c2726));\n  --green: light-dark(#087c68, #55d4b2);\n  --blue: light-dark(#8393e2, #a0aaf1);\n  --line: color-mix(in srgb, var(--fg) 10%, transparent);\n  --soft: color-mix(in srgb, var(--fg) 4%, transparent);\n  --tint: color-mix(in srgb, var(--green) 9%, transparent);\n  color: var(--fg);\n  font-variant-numeric: tabular-nums;\n  font-family: inherit;\n  text-align: left;\n  letter-spacing: normal;\n}\n/* Harness sizes this flex row to its content. Never contain the intrinsic\n   width of our own flex item: that would give the native labels zero space. */\n.wz-wrap {\n  flex: 0 0 auto;\n  max-width: 100%;\n  display: flex;\n  justify-content: center;\n}\n/* Scoped to rows containing this widget. Leave all native items untouched. */\n[data-composer-dock]:has(.wz-wrap) {\n  width: min(100%, var(--dsh-composer-card-max-width, 100%));\n  container: wz-composer / inline-size;\n  flex-wrap: wrap;\n  row-gap: 2px;\n}\n[data-composer-dock] .wz-wrap {\n  order: 1;\n}\n.wz-wrap button,\n.wz-card button {\n  border: 0;\n  outline-offset: -2px;\n  border-radius: 7px;\n  background: none;\n  min-width: 0;\n  color: inherit;\n  font: inherit;\n  display: inline-flex;\n  align-items: center;\n  justify-content: center;\n  padding: 5px;\n  gap: 5px;\n  cursor: pointer;\n  transition: background 0.16s;\n}\n.wz-wrap button:hover,\n.wz-wrap button[aria-expanded='true'],\n.wz-card button:hover,\n.wz-card summary:hover {\n  background: var(--soft);\n}\n.wz-wrap button:focus-visible,\n.wz-card button:focus-visible,\n.wz-card summary:focus-visible {\n  outline: 2px solid var(--green);\n}\n.wz-wrap .wz-dock {\n  font-size: 12px;\n  line-height: 20px;\n  padding: 1px 5px;\n  white-space: nowrap;\n  color: var(--muted);\n  gap: 5px;\n  max-width: 100%;\n}\n.wz-dock b {\n  color: var(--fg);\n  font-weight: 600;\n}\n.wz-dock svg:first-child,\n.wz-head > svg {\n  color: var(--green);\n}\n.wz-dock[aria-expanded='true'] svg:last-child {\n  transform: rotate(180deg);\n}\n.wz-turn:before,\n.wz-total:before {\n  content: '·';\n  margin-right: 5px;\n  opacity: 0.6;\n}\n@container wz-composer (max-width: 670px) {\n  .wz-label {\n    display: none;\n  }\n}\n@container wz-composer (max-width: 600px) {\n  .wz-turn {\n    display: none;\n  }\n}\n@container wz-composer (max-width: 500px) {\n  .wz-total {\n    display: none;\n  }\n}\n@container wz-composer (max-width: 375px) {\n  .wz-wrap {\n    flex-basis: 100%;\n  }\n}\n.wz-card,\n.wz-card * {\n  box-sizing: border-box;\n}\n.wz-card {\n  position: fixed;\n  z-index: 1110;\n  display: flex;\n  flex-direction: column;\n  background: var(--panel);\n  backdrop-filter: blur(28px);\n  border: 1px solid var(--line);\n  border-radius: 19px;\n  box-shadow:\n    0 14px 55px #102f2b1a,\n    0 3px 12px #102f2b0d;\n  width: min(400px, calc(100vw - 16px));\n  font-size: 13px;\n  line-height: 1.55;\n  outline: 0;\n  overflow: hidden;\n  white-space: normal;\n  animation: wzIn 0.16s ease-out;\n}\n@keyframes wzIn {\n  from {\n    opacity: 0;\n    transform: translateY(4px);\n  }\n}\n@media (prefers-reduced-motion: reduce) {\n  .wz-card {\n    animation: none;\n  }\n}\n.wz-card strong,\n.wz-card b {\n  font-weight: 600;\n}\n.wz-card small,\n.wz-note,\n.wz-card p {\n  font-size: 12px;\n  color: var(--muted);\n}\n.wz-card p {\n  margin: 10px 0;\n}\n.wz-card a {\n  color: var(--green);\n  text-decoration: none;\n  white-space: nowrap;\n}\n.wz-card b {\n  white-space: nowrap;\n}\n.wz-head,\n.wz-line,\n.wz-nav,\n.wz-tabs {\n  display: flex;\n  align-items: center;\n  gap: 8px;\n}\n.wz-head {\n  padding: 13px 15px 11px 19px;\n  flex: none;\n}\n.wz-head strong {\n  font-size: 15px;\n}\n.wz-head small {\n  font-size: 10px;\n  letter-spacing: 1px;\n  color: var(--muted);\n}\n.wz-head button:last-child {\n  margin-left: auto;\n  color: var(--muted);\n}\n.wz-line {\n  justify-content: space-between;\n  min-width: 0;\n}\n.wz-body {\n  padding: 0 18px 16px;\n  overflow: auto;\n  overscroll-behavior: contain;\n  scrollbar-width: thin;\n  min-height: 0;\n}\n.wz-hero {\n  padding: 12px 15px 14px;\n  border-radius: 14px;\n  background: linear-gradient(112deg, var(--tint), color-mix(in srgb, var(--green) 4%, transparent));\n  font-size: 12px;\n  color: var(--muted);\n}\n.wz-kind {\n  border-left: 1px solid var(--line);\n  padding-left: 8px;\n  margin-left: 8px;\n  font-size: 11px;\n}\n.wz-hero button {\n  padding: 2px;\n}\n.wz-big {\n  font-size: 32px;\n  font-weight: 650;\n  line-height: 1.35;\n  letter-spacing: -0.9px;\n  margin: 3px 0 7px;\n  color: var(--green);\n  overflow-wrap: anywhere;\n}\n.wz-hero b {\n  color: var(--fg);\n  font-size: 13px;\n}\n.wz-metrics {\n  display: grid;\n  grid-template-columns: repeat(3, minmax(0, 1fr));\n  margin: 18px 0 14px;\n  gap: 6px;\n}\n.wz-metrics > div {\n  padding-left: 3px;\n}\n.wz-metrics > div + div {\n  padding-left: 13px;\n  border-left: 1px solid var(--line);\n}\n.wz-metrics b {\n  display: block;\n  font-size: 15px;\n  margin-top: 4px;\n  white-space: normal;\n  overflow-wrap: anywhere;\n  letter-spacing: -0.3px;\n}\n.wz-card .wz-usage {\n  display: flex;\n  width: 100%;\n  justify-content: space-between;\n  background: var(--soft);\n  font-size: 12px;\n  padding: 10px 12px;\n  color: var(--muted);\n  border-radius: 9px;\n}\n.wz-usage b {\n  color: var(--fg);\n}\n.wz-card .wz-usage:hover {\n  background: var(--line);\n}\n.wz-section {\n  padding: 18px 1px 10px;\n}\n.wz-stack,\n.wz-bar {\n  display: flex;\n  overflow: hidden;\n  gap: 3px;\n  width: 100%;\n  height: 7px;\n  border-radius: 6px;\n  margin: 13px 0 10px;\n}\n.wz-stack span {\n  border-radius: 2px;\n}\n.wz-model {\n  padding: 3px 0;\n}\n.wz-model span {\n  overflow: hidden;\n  white-space: nowrap;\n  text-overflow: ellipsis;\n}\n.wz-model i {\n  display: inline-block;\n  width: 8px;\n  height: 8px;\n  border-radius: 50%;\n  margin-right: 8px;\n}\n.wz-model small {\n  margin-left: auto;\n}\n.wz-model b {\n  min-width: 79px;\n  text-align: right;\n}\n.wz-nav {\n  border-top: 1px solid var(--line);\n  padding-top: 11px;\n  margin: 2px 0 10px;\n}\n.wz-nav button {\n  flex: 1;\n  padding: 8px;\n  background: var(--soft);\n  gap: 7px;\n}\n.wz-nav button:hover {\n  color: var(--green);\n  background: var(--tint);\n}\n.wz-nav svg:first-child {\n  color: var(--green);\n}\n.wz-note {\n  font-size: 11.5px;\n  line-height: 1.7;\n}\n.wz-card details {\n  border-bottom: 1px solid var(--line);\n  padding: 6px 0;\n}\n.wz-card summary {\n  cursor: pointer;\n  list-style: none;\n  padding: 7px 5px;\n  border-radius: 7px;\n}\n.wz-card summary .wz-line + .wz-line,\n.wz-rank .wz-line + .wz-line {\n  margin-top: 4px;\n}\n.wz-card summary strong:before {\n  content: '›';\n  display: inline-block;\n  margin-right: 7px;\n  color: var(--green);\n}\n.wz-card details[open] summary strong:before {\n  transform: rotate(90deg);\n}\n.wz-detail {\n  padding: 10px 12px;\n  margin: 4px 0;\n  background: var(--soft);\n  border-radius: 8px;\n  font-size: 12px;\n  line-height: 1.8;\n  color: var(--muted);\n  overflow-wrap: anywhere;\n}\n.wz-detail b {\n  color: var(--fg);\n}\n.wz-sub {\n  margin: 4px 0 12px;\n}\n.wz-line strong,\n.wz-rank small {\n  overflow: hidden;\n  white-space: nowrap;\n  text-overflow: ellipsis;\n}\n.wz-tabs {\n  background: var(--soft);\n  padding: 3px;\n  border-radius: 10px;\n  margin-bottom: 16px;\n}\n.wz-tabs button {\n  flex: 1;\n  color: var(--muted);\n}\n.wz-tabs button[aria-pressed='true'] {\n  background: var(--panel);\n  box-shadow: 0 1px 5px #0001;\n  color: var(--green);\n  font-weight: 600;\n}\n.wz-card .wz-rank {\n  display: flex;\n  width: 100%;\n  padding: 10px 4px;\n  gap: 10px;\n  text-align: left;\n}\n.wz-rank > span {\n  flex: 1;\n  min-width: 0;\n}\n.wz-rank > small {\n  align-self: flex-start;\n  color: var(--green);\n  font-weight: 600;\n}\n.wz-bar {\n  height: 4px;\n  background: var(--soft);\n  margin: 8px 0 0;\n}\n.wz-bar i {\n  background: var(--green);\n  border-radius: 5px;\n}\n.wz-rank + .wz-note {\n  margin-top: 11px;\n}\n@media (max-width: 380px) {\n  .wz-body {\n    padding: 0 12px 12px;\n  }\n  .wz-metrics b {\n    font-size: 13px;\n  }\n  .wz-metrics > div + div {\n    padding-left: 5px;\n  }\n  .wz-card .wz-usage {\n    padding: 8px 6px;\n    gap: 2px;\n  }\n  .wz-hero {\n    padding: 10px;\n  }\n  .wz-kind {\n    display: block;\n    margin-left: 0;\n    padding: 0;\n    border: 0;\n  }\n  .wz-nav button {\n    gap: 3px;\n  }\n}\n";

// src/ui.jsx
var paths = {
  wallet: "M19 8V5a1 1 0 0 0-1.3-1L5 7a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2H5m16 5h-5a2 2 0 0 0 0 4h5",
  up: "m6 15 6-6 6 6",
  right: "m9 6 6 6-6 6",
  back: "m14 6-6 6 6 6",
  close: "m6 6 12 12m0-12L6 18",
  refresh: "M20 10a8 8 0 1 0 0 5M20 4v6h-6",
  list: "M8 6h12M8 12h12M8 18h12M4 6h.2M4 12h.2M4 18h.2",
  rank: "M4 20V10h4v10m2 0V4h4v16m2 0v-7h4v7"
};
var Icon = ({ name, size = 16 }) => /* @__PURE__ */ import_react.default.createElement(
  "svg",
  {
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    stroke: "currentColor",
    strokeWidth: "1.8",
    strokeLinecap: "round",
    strokeLinejoin: "round",
    fill: "none",
    "aria-hidden": "true"
  },
  /* @__PURE__ */ import_react.default.createElement("path", { d: paths[name] })
);
var exact = (n) => n.toLocaleString("en-US");
var compact = (n) => n >= 1e6 ? (n / 1e6).toFixed(2) + "M" : n >= 1e4 ? (n / 1e3).toFixed(1) + "K" : exact(n);
var clock = (t) => new Date(t + 8 * 36e5).toISOString().slice(11, 16);
var when = (t) => day(t).slice(5) + " " + clock(t);
var funds = (w, n) => Number.isFinite(n) ? (w.currency === "USD" ? "$" : "¥") + n.toFixed(2) : "—";
var names = { key: "官方 API Key", account: "Harness 登录", none: "路线未确认" };
var pct = (n, total) => total ? (100 * n / total).toFixed(1) + "%" : "—";
function split(rows, key2) {
  const m = /* @__PURE__ */ new Map();
  for (const r of rows) {
    let k = key2(r);
    if (!m.has(k)) m.set(k, []);
    m.get(k).push(r);
  }
  return Array.from(m, ([name, rows2]) => ({ name, rows: rows2, ...stats(rows2) }));
}
function summary(s) {
  return `共 ${exact(s.tokens)} Token · 输入命中 ${exact(s.hit)} · 未命中 ${exact(s.miss)} · 输出 ${exact(s.out)}`;
}
function ModelRows({ g, s }) {
  const models = split(g.rows, (r) => label(r.model)).sort((a, b) => b.cost - a.cost);
  return /* @__PURE__ */ import_react.default.createElement("div", { className: "wz-section" }, /* @__PURE__ */ import_react.default.createElement("div", { className: "wz-line" }, /* @__PURE__ */ import_react.default.createElement("strong", null, "模型费用占比"), /* @__PURE__ */ import_react.default.createElement("small", null, "本会话 · 已计价部分")), models.length ? /* @__PURE__ */ import_react.default.createElement(import_react.default.Fragment, null, /* @__PURE__ */ import_react.default.createElement("div", { className: "wz-stack" }, models.map(
    (m) => m.cost > 0 && /* @__PURE__ */ import_react.default.createElement(
      "span",
      {
        key: m.name,
        style: { width: 100 * m.cost / s.cost + "%", background: color(m.name) }
      }
    )
  )), models.map((m) => /* @__PURE__ */ import_react.default.createElement("div", { className: "wz-line wz-model", key: m.name, title: summary(m) }, /* @__PURE__ */ import_react.default.createElement("span", null, /* @__PURE__ */ import_react.default.createElement("i", { style: { background: color(m.name) } }), m.name), /* @__PURE__ */ import_react.default.createElement("small", null, m.known ? pct(m.cost, s.cost) : "待核实"), /* @__PURE__ */ import_react.default.createElement("b", null, money(m))))) : /* @__PURE__ */ import_react.default.createElement("p", null, "还没有可统计的请求"));
}
var color = (n) => n === "Flash" ? "var(--green)" : n === "Pro" ? "var(--blue)" : "var(--muted)";
function Overview({ g, s, turn, session, today, kind, wallet, refresh, go, coverage, demo }) {
  const { data: w, loading, failed, time } = wallet;
  const [tokens, setTokens] = (0, import_react.useState)(false);
  const total = w?.total ?? (w?.bonus != null ? w.paid + w.bonus : null);
  return /* @__PURE__ */ import_react.default.createElement(import_react.default.Fragment, null, /* @__PURE__ */ import_react.default.createElement("div", { className: "wz-hero" }, /* @__PURE__ */ import_react.default.createElement("div", { className: "wz-line" }, /* @__PURE__ */ import_react.default.createElement("span", null, "充值余额", /* @__PURE__ */ import_react.default.createElement("span", { className: "wz-kind" }, names[kind])), /* @__PURE__ */ import_react.default.createElement(
    "button",
    {
      type: "button",
      disabled: loading || kind === "none",
      onClick: refresh,
      "aria-label": "刷新余额"
    },
    /* @__PURE__ */ import_react.default.createElement(Icon, { name: "refresh", size: 14 }),
    loading ? "更新中" : failed ? "重试" : time ? clock(time) + " 更新" : "刷新"
  )), /* @__PURE__ */ import_react.default.createElement("div", { className: "wz-big" }, funds(w, w?.paid)), w && /* @__PURE__ */ import_react.default.createElement("div", { className: "wz-line" }, /* @__PURE__ */ import_react.default.createElement("span", null, "赠金　", /* @__PURE__ */ import_react.default.createElement("b", null, funds(w, w.bonus))), /* @__PURE__ */ import_react.default.createElement("span", null, "可用合计　", /* @__PURE__ */ import_react.default.createElement("b", null, funds(w, total)))), !!failed && /* @__PURE__ */ import_react.default.createElement("div", null, w ? `更新失败，显示 ${when(time)} 的余额` : kind === "key" ? "暂不可用，请检查官方 Key 和网络" : "请检查 Harness 登录状态和网络"), kind === "none" && /* @__PURE__ */ import_react.default.createElement("small", null, "选择官方模型并发送后，才能确认钱包。")), /* @__PURE__ */ import_react.default.createElement("div", { className: "wz-metrics" }, [
    ["本轮", turn],
    ["会话累计", session],
    ["今日 · 本机", money(today)]
  ].map(([name, value]) => /* @__PURE__ */ import_react.default.createElement("div", { key: name }, /* @__PURE__ */ import_react.default.createElement("small", null, name), /* @__PURE__ */ import_react.default.createElement("b", null, value)))), /* @__PURE__ */ import_react.default.createElement(
    "button",
    {
      type: "button",
      className: "wz-line wz-usage",
      title: summary(s),
      onClick: () => setTokens(!tokens),
      "aria-expanded": tokens
    },
    /* @__PURE__ */ import_react.default.createElement("span", null, "会话 Token　", /* @__PURE__ */ import_react.default.createElement("b", null, s.usage ? compact(s.tokens) : "—")),
    /* @__PURE__ */ import_react.default.createElement("span", null, "缓存命中　", /* @__PURE__ */ import_react.default.createElement("b", null, pct(s.hit, s.hit + s.miss))),
    /* @__PURE__ */ import_react.default.createElement(Icon, { name: tokens ? "up" : "right", size: 13 })
  ), tokens && /* @__PURE__ */ import_react.default.createElement("p", { className: "wz-note" }, s.usage ? summary(s) : "无可用明细"), /* @__PURE__ */ import_react.default.createElement(ModelRows, { g, s }), /* @__PURE__ */ import_react.default.createElement("div", { className: "wz-nav" }, [
    ["list", "逐轮明细"],
    ["rank", "历史排行"]
  ].map(([k, t]) => /* @__PURE__ */ import_react.default.createElement("button", { type: "button", key: k, onClick: () => go(k) }, /* @__PURE__ */ import_react.default.createElement(Icon, { name: k }), t, /* @__PURE__ */ import_react.default.createElement(Icon, { name: "right", size: 14 })))), /* @__PURE__ */ import_react.default.createElement("div", { className: "wz-note" }, s.missing > 0 && /* @__PURE__ */ import_react.default.createElement("div", null, "本会话有 ", s.missing, " 笔缺用量或价格，未计入费用。"), g.members.length > 1 && /* @__PURE__ */ import_react.default.createElement("div", null, "会话含子任务；本轮仅计当前对话。"), coverage, "北京时间 · ", TABLE, " 参考价，非账户账单。", !demo && /* @__PURE__ */ import_react.default.createElement("a", { href: "https://platform.deepseek.com/usage", target: "_blank", rel: "noreferrer" }, "平台用量 ↗")));
}
function Turns({ g }) {
  const list = split(g.rows, (r) => (r.child || "") + ":" + r.turn).sort(
    (a, b) => b.rows.at(-1).at - a.rows.at(-1).at
  );
  const [n, setN] = (0, import_react.useState)(25);
  return /* @__PURE__ */ import_react.default.createElement(import_react.default.Fragment, null, /* @__PURE__ */ import_react.default.createElement("div", { className: "wz-line wz-sub" }, /* @__PURE__ */ import_react.default.createElement("strong", null, g.title || "当前会话"), /* @__PURE__ */ import_react.default.createElement("b", null, money(stats(g.rows)))), /* @__PURE__ */ import_react.default.createElement("div", { className: "wz-note" }, "北京时间 · 点击展开请求。单价顺序为命中 / 未命中 / 输出，单位元 / 百万 Token。"), !list.length && /* @__PURE__ */ import_react.default.createElement("p", null, "还没有已记录的轮次"), list.slice(0, n).map((a) => {
    const first = a.rows[0];
    return /* @__PURE__ */ import_react.default.createElement("details", { key: a.name }, /* @__PURE__ */ import_react.default.createElement("summary", null, /* @__PURE__ */ import_react.default.createElement("div", { className: "wz-line" }, /* @__PURE__ */ import_react.default.createElement("strong", null, first.child ? "子任务 · " : "", "第 ", first.turn, " 轮"), /* @__PURE__ */ import_react.default.createElement("b", null, money(a))), /* @__PURE__ */ import_react.default.createElement("div", { className: "wz-line" }, /* @__PURE__ */ import_react.default.createElement("small", null, when(first.at), " · ", [...new Set(a.rows.map((r) => label(r.model)))].join(" / ")), /* @__PURE__ */ import_react.default.createElement("small", null, a.usage ? compact(a.tokens) + " Token" : "用量缺失"))), a.rows.map((r, i) => {
      const u = rates(r);
      return /* @__PURE__ */ import_react.default.createElement("div", { className: "wz-detail", key: i }, /* @__PURE__ */ import_react.default.createElement("div", { className: "wz-line" }, /* @__PURE__ */ import_react.default.createElement("b", null, clock(r.at), "　", label(r.model)), /* @__PURE__ */ import_react.default.createElement("b", null, money(stats([r])))), /* @__PURE__ */ import_react.default.createElement("div", null, r.gap ? "缺少完整用量" : `命中 ${exact(r.h)}　未中 ${exact(r.m)}　输出 ${exact(r.o)}`), /* @__PURE__ */ import_react.default.createElement("div", null, u ? `${period(r.at) ? "高峰" : "空闲"} · ${u.map((v) => v / 100).join(" / ")}` : "渠道或历史价格待核实", " ", "·", " ", r.provider === "deepseek-account" ? "登录" : r.provider === "deepseek-official" ? "官方 Key" : "其他"));
    }));
  }), n < list.length && /* @__PURE__ */ import_react.default.createElement("button", { type: "button", onClick: () => setN(n + 25) }, "加载更多"));
}
function Rankings({ groups, filter, setFilter, show, coverage }) {
  const list = groups.filter((g) => g.rows.length).map((g) => ({ ...g, ...stats(g.rows) })).sort((a, b) => Number(!!b.known) - Number(!!a.known) || b.cost - a.cost);
  const [n, setN] = (0, import_react.useState)(30);
  const total = stats(list.flatMap((g) => g.rows));
  return /* @__PURE__ */ import_react.default.createElement(import_react.default.Fragment, null, /* @__PURE__ */ import_react.default.createElement("div", { className: "wz-tabs" }, ["今日", "近 7 天", "全部"].map((t, i) => /* @__PURE__ */ import_react.default.createElement("button", { type: "button", key: t, "aria-pressed": filter === i, onClick: () => setFilter(i) }, t))), /* @__PURE__ */ import_react.default.createElement("div", { className: "wz-line wz-sub" }, /* @__PURE__ */ import_react.default.createElement("small", null, list.length, " 个会话 · 已计费用"), /* @__PURE__ */ import_react.default.createElement("b", null, money(total))), list.slice(0, n).map((g, i) => /* @__PURE__ */ import_react.default.createElement("button", { type: "button", key: g.id, className: "wz-rank", onClick: () => show(g.id) }, /* @__PURE__ */ import_react.default.createElement("small", null, String(i + 1).padStart(2, "0")), /* @__PURE__ */ import_react.default.createElement("span", null, /* @__PURE__ */ import_react.default.createElement("span", { className: "wz-line" }, /* @__PURE__ */ import_react.default.createElement("strong", null, g.title), /* @__PURE__ */ import_react.default.createElement("b", null, g.incomplete && g.known && !g.missing ? "已计 " : "", money(g))), /* @__PURE__ */ import_react.default.createElement("span", { className: "wz-line" }, /* @__PURE__ */ import_react.default.createElement("small", null, g.workspace || "本机", " · ", g.id.slice(-5)), /* @__PURE__ */ import_react.default.createElement("small", null, g.known ? pct(g.cost, total.cost) : "待核实")), /* @__PURE__ */ import_react.default.createElement("span", { className: "wz-bar" }, /* @__PURE__ */ import_react.default.createElement("i", { style: { width: (total.cost ? g.cost / total.cost * 100 : 0) + "%" } }))))), n < list.length && /* @__PURE__ */ import_react.default.createElement("button", { type: "button", onClick: () => setN(n + 30) }, "加载更多"), /* @__PURE__ */ import_react.default.createElement("div", { className: "wz-note" }, coverage, "北京时间，按请求开始时间归属。"));
}
function Widget({ items, id, wallet, kind, refresh, now, open, setOpen, demo = false, scope }) {
  const [page, go] = (0, import_react.useState)("home"), [filter, setFilter] = (0, import_react.useState)(2), [selected, select] = (0, import_react.useState)("");
  const dock = (0, import_react.useRef)(), card = (0, import_react.useRef)(), body = (0, import_react.useRef)();
  const groups = (0, import_react.useMemo)(() => groupSessions(items, open ? null : id), [items, id, open]);
  const current = items.find((s2) => s2.id === id);
  const g = groups.find((g2) => g2.members.includes(id)) ?? { rows: [], members: [] };
  const s = stats(g.rows), recent = (current?.rows || []).filter((r) => r.turn === current.turn), w = wallet.data;
  const session = current?.blank && !g.rows.length && !current.active ? "≈¥0.0000" : g.incomplete && s.known && !s.missing ? "已计 " + money(s) : money(s);
  const turn = current?.active && !recent.length ? "统计中" : money(stats(recent));
  const balance = w ? funds(w, w.paid) : wallet.loading ? "…" : "—";
  const today = day(now), min = filter === 2 ? "" : filter === 1 ? day(now - 6 * 864e5) : today;
  const ranked = page === "rank" || page === "other" ? groups.map((g2) => ({ ...g2, rows: g2.rows.filter((r) => day(r.at) >= min && day(r.at) <= today) })) : [];
  const todayStats = open ? stats(groups.flatMap((g2) => g2.rows.filter((r) => day(r.at) === today))) : null;
  const missing = open ? items.filter((s2) => !s2.rows && !s2.blank).length : 0;
  if (missing && todayStats) todayStats.missing += missing;
  const coverage = /* @__PURE__ */ import_react.default.createElement("div", null, "本机可见会话 · 不区分账号", missing ? ` · ${missing} 个未加载` : "", scope);
  const close = () => {
    setOpen(false);
    dock.current?.focus({ preventScroll: true });
  };
  (0, import_react.useEffect)(() => {
    if (!open) {
      go("home");
      setFilter(2);
    }
  }, [open]);
  (0, import_react.useLayoutEffect)(() => {
    if (!open) return;
    const place = () => {
      const a = dock.current?.getBoundingClientRect(), c = card.current;
      if (!a || !c) return;
      const left = Math.max(8, Math.min(a.left, innerWidth - c.offsetWidth - 8)), above = a.top > innerHeight - a.bottom;
      Object.assign(c.style, {
        left: left + "px",
        bottom: above ? innerHeight - a.top + 8 + "px" : "auto",
        top: above ? "auto" : a.bottom + 8 + "px",
        maxHeight: Math.max(60, (above ? a.top : innerHeight - a.bottom) - 16) + "px"
      });
    };
    const outside = (e) => {
      if (!card.current?.contains(e.target) && !dock.current?.contains(e.target) && !(demo && e.target.closest("[data-demo]")))
        setOpen(false);
    };
    const key2 = (e) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        close();
      }
    };
    place();
    card.current?.focus({ preventScroll: true });
    const observer = new ResizeObserver(place);
    observer.observe(dock.current);
    document.addEventListener("pointerdown", outside, true);
    document.addEventListener("keydown", key2, true);
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      observer.disconnect();
      document.removeEventListener("pointerdown", outside, true);
      document.removeEventListener("keydown", key2, true);
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [open]);
  (0, import_react.useLayoutEffect)(() => {
    if (body.current) body.current.scrollTop = 0;
  }, [page, filter]);
  const title = page === "home" ? "微账" : page === "rank" ? "历史排行" : "逐轮明细";
  const selectedGroup = page === "other" ? ranked.find((x) => x.id === selected) : g;
  return /* @__PURE__ */ import_react.default.createElement("div", { className: "wz-wrap" }, /* @__PURE__ */ import_react.default.createElement("style", null, style_default), /* @__PURE__ */ import_react.default.createElement(
    "button",
    {
      type: "button",
      className: "wz-dock",
      ref: dock,
      "aria-haspopup": "dialog",
      "aria-expanded": open,
      onClick: () => setOpen(!open),
      title: `微账 · Codex ｜ ${names[kind]} · 充值余额 ${balance}　 本轮 ${turn}　 会话 ${session}`
    },
    /* @__PURE__ */ import_react.default.createElement(Icon, { name: "wallet", size: 15 }),
    /* @__PURE__ */ import_react.default.createElement("span", { className: "wz-label" }, "充值余额"),
    /* @__PURE__ */ import_react.default.createElement("b", null, balance, wallet.failed && w ? " *" : ""),
    /* @__PURE__ */ import_react.default.createElement("span", { className: "wz-turn" }, "本轮 ", turn),
    /* @__PURE__ */ import_react.default.createElement("span", { className: "wz-total" }, "会话 ", session),
    /* @__PURE__ */ import_react.default.createElement(Icon, { name: "up", size: 13 })
  ), open && (0, import_react_dom.createPortal)(
    /* @__PURE__ */ import_react.default.createElement(
      "div",
      {
        ref: card,
        className: "wz-card",
        role: "dialog",
        "aria-label": title,
        tabIndex: -1,
        onKeyDown: (e) => e.stopPropagation()
      },
      /* @__PURE__ */ import_react.default.createElement("div", { className: "wz-head" }, page !== "home" ? /* @__PURE__ */ import_react.default.createElement(
        "button",
        {
          type: "button",
          "aria-label": "返回",
          onClick: () => go(page === "other" ? "rank" : "home")
        },
        /* @__PURE__ */ import_react.default.createElement(Icon, { name: "back" })
      ) : /* @__PURE__ */ import_react.default.createElement(Icon, { name: "wallet", size: 19 }), /* @__PURE__ */ import_react.default.createElement("strong", null, title), page === "home" && /* @__PURE__ */ import_react.default.createElement("small", null, "CODEX"), demo && /* @__PURE__ */ import_react.default.createElement("small", null, "演示数据"), /* @__PURE__ */ import_react.default.createElement("button", { type: "button", "aria-label": "关闭", onClick: close }, /* @__PURE__ */ import_react.default.createElement(Icon, { name: "close", size: 18 }))),
      /* @__PURE__ */ import_react.default.createElement("div", { className: "wz-body", ref: body }, page === "home" ? /* @__PURE__ */ import_react.default.createElement(
        Overview,
        {
          ...{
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
            demo
          }
        }
      ) : page === "rank" ? /* @__PURE__ */ import_react.default.createElement(
        Rankings,
        {
          groups: ranked,
          ...{ filter, setFilter, coverage },
          show: (id2) => {
            select(id2);
            go("other");
          }
        }
      ) : selectedGroup ? /* @__PURE__ */ import_react.default.createElement(Turns, { g: selectedGroup }) : /* @__PURE__ */ import_react.default.createElement("p", null, "该会话已不可用"))
    ),
    document.body
  ));
}

// src/client.jsx
var inject = ["slots", "remote", "remote.session", "remote.account", "accountUi", "locale"];
var key = "wzCodex1";
function makeStore(ctx, kind) {
  return makeWallet(async () => {
    if (kind === "none") return null;
    const account = kind === "account";
    const ui = ctx.accountUi.getSnapshot();
    if (account && (ui.failed || ui.view?.status !== "credential-stored")) return null;
    const client = account ? ctx.accountUi.clientMetadata(ctx.locale.getSnapshot().active) : null;
    const send = window.__DSH_TRANSPORT__?.fetch ?? window.fetch.bind(window);
    try {
      const res = await send("api/weizhang-codex/" + kind, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ read: true, client }),
        signal: AbortSignal.timeout(35e3)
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
function apply(ctx) {
  const stores = {
    key: makeStore(ctx, "key"),
    account: makeStore(ctx, "account"),
    none: makeStore(ctx, "none")
  };
  const reset = () => Object.values(stores).forEach((w) => w.reset());
  ctx.on("account-ui/change", (s, changed) => {
    if (changed || s.failed || s.view?.status !== "credential-stored") stores.account.reset();
  });
  ctx.remote.$on("credentials/record-updated", () => stores.key.reset());
  ctx.remote.$on("credentials/reference-updated", () => stores.key.reset());
  ctx.remote.$on("settings/document-updated", () => stores.key.reset());
  ctx.effect(() => () => reset(), "weizhang: dispose wallet");
  function Dock({ sessionId: id = "", useProjection, useSessions }) {
    const current = useProjection(key), selection = useProjection("modelSelection");
    const list = useSessions((s) => s);
    const [open, setOpen] = (0, import_react2.useState)(false), [now, setNow] = (0, import_react2.useState)(Date.now);
    const [cache, setCache] = (0, import_react2.useState)(/* @__PURE__ */ new Map());
    const provider = selection?.next?.provider || current?.route?.provider || selection?.lastUsed?.provider;
    const kind = provider === "deepseek-official" ? "key" : provider === "deepseek-account" ? "account" : "none";
    const store = stores[kind], wallet = (0, import_react2.useSyncExternalStore)(store.subscribe, store.get);
    const items = (0, import_react2.useMemo)(
      () => [.../* @__PURE__ */ new Set([id, ...list.ids])].map((sid) => {
        const meta = list.byId[sid] || {};
        const saved = cache.get(sid);
        const value = (sid === id ? current : null) ?? list.projectionsBySession?.[sid]?.values?.[key] ?? meta.projectionValues?.[key] ?? (saved?.stamp === meta.updatedAt ? saved?.value : null);
        return {
          id: sid,
          title: meta.title || meta.displayTitle || sid.slice(-8),
          workspace: meta.cwd?.split(/[\\/]/).filter(Boolean).at(-1),
          origin: meta.origin,
          parentId: meta.parentId,
          blank: meta.blank,
          running: meta.running,
          stamp: meta.updatedAt,
          rows: value?.rows ?? (meta.blank ? [] : void 0),
          turn: value?.turn,
          active: value?.active
        };
      }),
      [list, id, current, cache]
    );
    const next = open ? items.find(
      (s) => s.id && !s.rows && !s.blank && !s.running && (!cache.has(s.id) || s.stamp !== cache.get(s.id)?.stamp)
    ) : null;
    (0, import_react2.useEffect)(() => {
      if (!next) return;
      const ctl = new AbortController();
      const timer = setTimeout(async () => {
        let value;
        try {
          const r = await ctx.remote.session.projections({ sessionId: next.id }, ctl.signal);
          if (r.ok && r.value?.kind === "sequenced") value = r.value.values?.[key];
        } catch {
        }
        if (!ctl.signal.aborted)
          setCache((old) => new Map(old).set(next.id, { stamp: next.stamp, value }));
      }, 120);
      return () => {
        clearTimeout(timer);
        ctl.abort();
      };
    }, [next?.id, next?.stamp]);
    const active = JSON.stringify(
      items.filter((s) => s.running || s.active).map((s) => s.id).sort()
    );
    const busy = active !== "[]", previous = (0, import_react2.useRef)([]), finishTimer = (0, import_react2.useRef)(null);
    (0, import_react2.useEffect)(() => {
      previous.current = [];
      return () => clearTimeout(finishTimer.current);
    }, [store]);
    (0, import_react2.useEffect)(() => {
      const live = new Set(JSON.parse(active)), finished = previous.current.some((id2) => !live.has(id2));
      previous.current = [...live];
      if (!finished || kind === "none") return;
      clearTimeout(finishTimer.current);
      const afterTurn = () => {
        const w = store.get();
        if (w.failed || document.hidden) return;
        const wait = w.attempt + 1e4 - Date.now();
        if (wait > 0 || w.loading) {
          finishTimer.current = setTimeout(afterTurn, Math.max(1e3, wait));
          return;
        }
        void store.load();
      };
      finishTimer.current = setTimeout(afterTurn, 2600);
    }, [active, kind, store]);
    (0, import_react2.useEffect)(() => {
      if (kind === "none") return;
      const tick = () => {
        if (document.hidden) return;
        const time = Date.now();
        const w = store.get();
        const wait = w.failed ? Math.min(6e5, 3e4 * 2 ** (w.failed - 1)) : busy ? 3e4 : 3e5;
        if (!w.loading && time - w.attempt >= wait) void store.load();
      };
      tick();
      const timer = setInterval(tick, 5e3);
      document.addEventListener("visibilitychange", tick);
      return () => {
        clearInterval(timer);
        document.removeEventListener("visibilitychange", tick);
      };
    }, [busy, store, kind, wallet.attempt === 0]);
    (0, import_react2.useEffect)(() => {
      const w = store.get();
      if (open && kind !== "none" && !document.hidden && !w.failed && Date.now() - w.attempt >= 3e4)
        void store.load();
    }, [open, store, kind]);
    (0, import_react2.useEffect)(() => {
      setOpen(false);
    }, [id]);
    (0, import_react2.useEffect)(() => {
      if (!open) return;
      setNow(Date.now());
      const timer = setInterval(() => setNow(Date.now()), 3e4);
      return () => clearInterval(timer);
    }, [open]);
    const refresh = () => {
      void store.load();
      setCache((old) => new Map([...old].filter(([, v]) => v.value)));
    };
    return /* @__PURE__ */ import_react2.default.createElement(Widget, { key: id, ...{ id, items, open, setOpen, wallet, kind, refresh, now } });
  }
  ctx.slots.inject(
    "conversation.composer.dock",
    () => ctx.slots.register({ name: "conversation.composer.dock", id: "weizhang-codex", order: 5 }, Dock)
  );
}
return module.exports;}});
