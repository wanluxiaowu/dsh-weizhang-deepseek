const { chromium } = require('playwright-core'),
  assert = require('assert/strict');
const src = require('esbuild').buildSync({
  stdin: {
    contents: `import React from 'react';import * as dom from 'react-dom';import {createRoot} from 'react-dom/client';window.__ModuleLoader__={load:x=>window.mod=x.factory(n=>n==='react'?React:dom)};window.React=React;window.createRoot=createRoot;`,
    resolveDir: require('path').resolve('.'),
  },
  bundle: true,
  write: false,
  define: { 'process.env.NODE_ENV': '"production"' },
}).outputFiles[0].text;
(async () => {
  const b = await chromium.launch({
    ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' }),
    headless: true,
  });
  try {
    const p = await b.newPage({ viewport: { width: 900, height: 800 } });
    let errors = [];
    p.on('pageerror', (e) => {
      console.error(e);
      errors.push(e);
    });
    p.setDefaultTimeout(3000);
    await p.setContent('<main style="margin-top:650px;width:500px"></main>');
    await p.addScriptTag({ content: src });
    await p.addScriptTag({ path: 'WeiZhang-Codex/client.js' });
    await p.evaluate(() => {
      const handlers = (window.handlers = {}),
        on = (k, f) => (handlers[k] = f);
      let Dock;
      const ctx = {
        on,
        slots: {
          inject: (name, f) => f(),
          register: (d, c) => {
            window.slot = d;
            Dock = c;
          },
        },
        effect: (f) => (window.dispose = f()),
        accountUi: {
          getSnapshot: () => ({ view: { status: 'credential-stored' } }),
          clientMetadata: () => ({ version: 'test', locale: 'zh', timezoneOffsetSeconds: 28800 }),
        },
        locale: { getSnapshot: () => ({ active: 'zh' }) },
        remote: { $on: on, session: { projections: async () => ({ ok: false }) } },
      };
      window.__DSH_TRANSPORT__ = {
        fetch: async (url, opt) => {
          if (window.offline) throw Error('offline');
          if (window.defer) {
            window.defer = false;
            return new Promise(
              (r) => (window.finish = () => r(Response.json({ paid: 88, currency: 'CNY' }))),
            );
          }
          return Response.json({
            paid: url.endsWith('account') ? 9.9 : (window.paid ?? 22.57),
            currency: 'CNY',
            bonus: 0,
          });
        },
      };
      window.mod.apply(ctx);
      const a = {
        turn: 1,
        at: Date.parse('2026-12-24T03:05Z'),
        provider: 'deepseek-official',
        model: 'deepseek-flash',
        table: '2026-12-24',
        h: 100000,
        m: 5000,
        o: 1000,
      };
      const values = {
        a: { turn: 1, rows: [a] },
        b: { turn: 1, rows: [{ ...a, provider: 'deepseek-account', model: 'deepseek-v4-pro' }] },
      };
      const snapshot = {
        ids: ['a', 'b'],
        byId: {
          a: { title: 'A', projectionValues: { wzCodex1: values.a } },
          b: { title: 'B', projectionValues: { wzCodex1: values.b } },
        },
      };
      const root = (window.root = window.createRoot(document.querySelector('main')));
      window.render = (id) =>
        root.render(
          React.createElement(Dock, {
            sessionId: id,
            useProjection: (key) =>
              key === 'modelSelection'
                ? { next: { provider: values[id]?.rows[0].provider } }
                : values[id],
            useSessions: (f) => f(snapshot),
          }),
        );
      render('a');
    });
    const match = async (t) =>
      p.waitForFunction((t) => document.querySelector('.wz-dock')?.innerText.includes(t), t);
    const dock = p.locator('.wz-dock');
    await match('22.57');
    assert.equal((await p.evaluate(() => slot)).id, 'weizhang-codex');
    await match('0.0220');
    await dock.click();
    await p.evaluate(() => render('b'));
    await match('9.90');
    await match('0.1020');
    assert.doesNotMatch(await dock.innerText(), /22.57|0.0220/);
    await p.evaluate(() => render('a'));
    await match('22.57');
    await dock.click();
    await p.evaluate(() => (window.offline = true));
    await p.getByLabel('刷新余额').click();
    await match('*');
    assert.match(await dock.innerText(), /22.57/);
    await p.evaluate(() => {
      window.offline = false;
      window.defer = true;
    });
    await p.getByLabel('刷新余额').click();
    await p.waitForFunction(() => window.finish);
    await p.evaluate(() => {
      window.paid = 30.33;
      handlers['credentials/reference-updated']();
    });
    await match('30.33');
    await p.evaluate(() => finish());
    await p.waitForTimeout(200);
    assert.match(await dock.innerText(), /30.33/);
    await p.evaluate(() => render('z'));
    await match('—');
    assert.doesNotMatch(await dock.innerText(), /30.33|0.0220/);
    await p.evaluate(() => {
      root.unmount();
      dispose();
    });
    assert.equal(await dock.count(), 0);
    assert.deepEqual(errors, []);
    console.log(
      'PASS client bundle: slot, provider, switching, offline, stale response, no route, unmount',
    );
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
