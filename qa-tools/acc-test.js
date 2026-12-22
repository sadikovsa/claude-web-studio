// Проверка плавного аккордеона: node acc-test.js <url> <селектор группы, напр. #care>
const launch = require('./launch');
const [url, scope] = process.argv.slice(2);
if (!url || !scope) { console.error('usage: node acc-test.js <url> <селектор группы>'); process.exit(2); }

(async () => {
  const browser = await launch();
  const out = [];
  for (const reduce of [false, true]) {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, reducedMotion: reduce ? 'reduce' : 'no-preference' });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    await page.goto(url, { waitUntil: 'load' });
    const items = page.locator(`${scope} details`);
    await items.first().scrollIntoViewIfNeeded();
    const state = () => items.evaluateAll((els) => els.map((e) => e.open));
    const h = (i) => items.nth(i).evaluate((e) => Math.round(e.getBoundingClientRect().height));

    const res = { reduce, errors };
    res.initial = await state();
    res.h0 = await h(0); res.h1 = await h(1);
    await items.nth(1).locator('summary').click();
    await page.waitForTimeout(150);
    res.midH0 = await h(0); res.midH1 = await h(1);
    res.midClosing0 = await items.nth(0).evaluate((e) => e.hasAttribute('data-closing'));
    await page.waitForTimeout(600);
    res.afterOpen1 = await state();
    res.endH0 = await h(0); res.endH1 = await h(1);
    // повторный клик закрывает
    await items.nth(1).locator('summary').click();
    await page.waitForTimeout(150);
    res.midClose1 = await h(1);
    await page.waitForTimeout(600);
    res.afterClose1 = await state();
    res.closedH1 = await h(1);
    // быстрые клики: открыть, сразу закрыть, снова открыть
    const s = items.nth(2).locator('summary');
    await s.click(); await page.waitForTimeout(80); await s.click(); await page.waitForTimeout(60); await s.click();
    await page.waitForTimeout(700);
    res.afterRapid = await state();
    res.leftover = await items.evaluateAll((els) => els.map((e) => e.style.overflow + '|' + e.hasAttribute('data-closing')));
    // клавиатура
    await items.nth(3).locator('summary').focus();
    await page.keyboard.press('Enter');
    await page.waitForTimeout(700);
    res.afterKey = await state();
    out.push(res);
    await ctx.close();
  }
  console.log(JSON.stringify(out, null, 1));
  await browser.close();
})();
