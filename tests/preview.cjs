const { chromium } = require('playwright-core'),
  assert = require('assert/strict');
(async () => {
  const b = await chromium.launch({
    ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' }),
    headless: true,
  });
  try {
    const p = await b.newPage({ viewport: { width: 1200, height: 800 } });
    let errors = [];
    p.on('pageerror', (e) => errors.push(e));
    p.on('console', (m) => {
      if (m.type() === 'error') console.log(m.text());
    });
    p.setDefaultTimeout(3000);
    await p.goto(
      require('url').pathToFileURL(require('path').resolve('dist/微账-Codex-离线预览.html')).href,
    );
    await p.waitForTimeout(450);
    const shot = async (name) => {
      await p.waitForTimeout(250);
      await p.screenshot({ path: `dist/${name}.png` });
    };
    await shot('start');
    const text = () => p.locator('.wz-dock').innerText();
    const click = async (t) => p.getByText(t, { exact: true }).first().click();
    console.log(await text());
    assert.match(await text(), /0.0220/);
    await click('逐轮明细');
    await p.locator('summary').first().click();
    assert.match(await p.locator('details[open]').innerText(), /100,000/);
    await shot('turns');
    await p.getByLabel('返回').click();
    await click('历史排行');
    assert.equal(await p.locator('.wz-rank').count(), 5);
    await click('今日');
    assert.equal(await p.locator('.wz-rank').count(), 3);
    await click('近 7 天');
    assert.equal(await p.locator('.wz-rank').count(), 4);
    await shot('rank');
    await p.locator('.wz-rank').first().click();
    await p.getByLabel('返回').click();
    await p.keyboard.press('Escape');
    assert.equal(await p.locator('.wz-card').count(), 0);
    assert.equal(await p.locator('.wz-dock:focus').count(), 1);
    await p.keyboard.press('Enter');
    await p.locator('.wz-usage').click();
    await p.getByLabel('刷新余额').click();
    await p.waitForTimeout(800);
    await click('重构项目工作台');
    assert.doesNotMatch(await text(), /0.0220/);
    await click('余额可视化插件');
    await p.locator('.actions button').first().click();
    assert.match(await text(), /统计中/);
    await p.waitForTimeout(1350);
    assert.match(await text(), /0.1020/);
    await p.locator('header button').click();
    await shot('dark');
    for (const [width, height] of [
      [360, 640],
      [800, 480],
      [1024, 680],
      [1280, 720],
    ]) {
      await p.setViewportSize({ width, height });
      await shot('size' + width);
      const state = await p
        .locator('.wz-card')
        .evaluate((x) => [
          x.getBoundingClientRect().left,
          x.getBoundingClientRect().right,
          x.getBoundingClientRect().top,
          x.getBoundingClientRect().bottom,
          x.lastChild.scrollWidth - x.lastChild.clientWidth,
        ]);
      console.log(width, state);
      assert(
        state[0] >= 0 && state[1] <= width && state[2] >= 0 && state[3] <= height && state[4] === 0,
      );
    }
    assert.deepEqual(errors, []);
    console.log('PASS preview');
  } finally {
    await b.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
