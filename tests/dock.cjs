if (!process.env.DSHP)
  throw Error('Set DSHP to the Harness node_modules/@deepseek-ai directory. See README.');
const fs = require('fs'),
  path = require('path'),
  assert = require('node:assert/strict'),
  { chromium } = require('playwright-core');
const css = (pkg, name) =>
  fs
    .readFileSync(path.join(process.env.DSHP, 'dsh-client-ui-' + pkg, 'lib', 'client.js'), 'utf8')
    .split('/' + name + '.module.css":{text:context=>`')[1]
    .split('`')[0];
const styles =
  css('conversation', 'InputBar') + css('chat', 'StatsPills') + css('conversation', 'ContextMeter');
const pill = (id, text, svg) =>
  `<span class="hNGZaa_anchor" data-composer-stat="${id}"><span class="hNGZaa_pill"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round">${svg}</svg><span class="hNGZaa_label">${text}</span></span></span>`;
const html = `<!DOCTYPE html><meta charset="utf-8"><style>${styles}*{box-sizing:border-box}body{margin:0;background:#151517;color:#a2a5a9;color-scheme:dark;font:14px 'Segoe UI','Microsoft YaHei UI',sans-serif;--dsh-composer-side-clearance:16px;--dsw-alias-label-tertiary:#a2a5a9;--dsw-alias-label-primary:#eee;--dsw-alias-label-secondary:#acafb4}.hNGZaa_pill,.A6Bq1a_trigger{color:#a2a5a9}.input{border-radius:21px;background:#2b2b2e;width:min(680px,100%);height:96px;padding:15px;color:#898e96}.bar{display:flex;align-items:center;gap:16px;margin-top:25px;color:#c4c6c9}.add{padding:5px 10px;background:#363639;border-radius:50%}.model{margin-left:auto}.send{background:#435b80;border-radius:50%;padding:5px 10px}</style><div class="GRgSLq_root" style="margin:540px auto 0;width:720px"><div class="input">发消息或创建任务，/ 调用指令，@ 文件或对话<div class="bar"><span class="add">＋</span>完全权限 ﹀<span class="model">DeepSeek-V4-Pro Max ﹀</span><span class="send">↑</span></div></div><div class="GRgSLq_dock" data-composer-dock>${pill('activity', '183 tok/s', '<path d="M2 12a6.7 6.7 0 1 1 12 0M8 9l3-4"/>')}${pill('usage', '缓存命中 94%', '<ellipse cx="8" cy="3.5" rx="5.5" ry="2.3"/><path d="M2.5 3.5v9c0 3 11 3 11 0v-9M2.5 8c0 3 11 3 11 0"/>')}<main style="display:contents"></main><span class="A6Bq1a_root"><button class="A6Bq1a_trigger"><svg width="14" height="14" viewBox="0 0 14 14"><circle cx="7" cy="7" r="5.8" fill="none" stroke="#56585c" stroke-width="2"/><circle cx="7" cy="7" r="5.8" fill="none" stroke="currentColor" stroke-width="2" stroke-dasharray="17 21" transform="rotate(-90 7 7)"/></svg>46%</button></span></div></div>`;
const js = require('esbuild').buildSync({
  stdin: {
    contents: `import React from 'react';import {createRoot} from 'react-dom/client';import {createPortal} from 'react-dom';import {Widget} from '../WeiZhang-Codex/src/ui.jsx';const root=createRoot(document.createElement('div'));const main=document.querySelector('main');const host=main.parentElement;const tail=window.tail=main.nextElementSibling;main.remove();tail.remove();function App(){const [open,setOpen]=React.useState(false);const r={turn:1,at:Date.parse('2026-12-24T03:05Z'),provider:'deepseek-official',model:'deepseek-flash',table:'2026-12-24',h:100000,m:5000,o:1000};return <Widget {...{items:[{id:'a',rows:[r,{...r,turn:2}],turn:2}],id:'a',open,setOpen,wallet:{data:{currency:'CNY',paid:20.57},time:r.at},kind:'key',now:r.at,refresh(){}}}/>};root.render(createPortal(<App/>,host));`,
    loader: 'jsx',
    resolveDir: __dirname,
  },
  nodePaths: [path.resolve('node_modules')],
  loader: { '.css': 'text' },
  bundle: true,
  write: false,
  define: { 'process.env.NODE_ENV': '"production"' },
}).outputFiles[0].text;
(async () => {
  const browser = await chromium.launch({
    ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' }),
    headless: true,
  });
  try {
    const page = await browser.newPage({
      viewport: { width: 1000, height: 760 },
      deviceScaleFactor: 1.25,
    });
    const errors = [];
    page.on('pageerror', (err) => errors.push(err));
    await page.setContent(html);
    await page.addScriptTag({ content: js });
    await page.waitForSelector('.wz-dock');
    await page.evaluate(() => document.querySelector('[data-composer-dock]').appendChild(tail));
    for (const w of [720, 450, 390, 350, 320, 280, 570, 850]) {
      await page.locator('.GRgSLq_root').evaluate((e, w) => (e.style.width = w + 'px'), w);
      await page.waitForTimeout(110);
      const metrics = await page.evaluate(() => {
        const $ = (s) => document.querySelector(s),
          box = (e) => e.getBoundingClientRect();
        const dock = $('[data-composer-dock]'),
          rects = Array.from(dock.children)
            .filter((x) => box(x).width)
            .map(box);
        return {
          clip: [...document.querySelectorAll('.hNGZaa_label')].map(
            (x) => x.scrollWidth - x.clientWidth,
          ),
          size: box(dock).width,
          rows: new Set(rects.map((r) => Math.round(r.y))).size,
          over: rects.some((r) => r.x < box(dock).x - 1 || r.right > box(dock).right + 1),
          visible: $('.wz-dock').innerText,
          cut: $('.wz-dock').scrollWidth - $('.wz-dock').clientWidth,
        };
      });
      console.log(w, metrics);
      if (w === 720)
        await page.screenshot({
          path: 'dist/dock.png',
          clip: { x: 140, y: 530, width: 720, height: 148 },
        });
      assert.deepEqual(metrics.clip, [0, 0]);
      if (w === 350) assert(metrics.rows > 1);
      assert(!metrics.over);
      assert.equal(metrics.cut, 0);
      assert.match(metrics.visible, /20\.57/);
      if (w >= 720) {
        assert.equal(metrics.rows, 1);
        assert.match(metrics.visible, /0\.0440/);
      }
    }
    await page.locator('.wz-dock').click({ timeout: 2000 });
    await page.waitForSelector('.wz-card', { timeout: 2000 });
    await page.keyboard.press('Escape');
    await page.waitForSelector('.wz-card', { state: 'detached', timeout: 2000 });
    assert.deepEqual(errors, []);
    console.log('PASS native stats and widget');
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
