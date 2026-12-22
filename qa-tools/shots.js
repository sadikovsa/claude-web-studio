// Скриншоты для QA и ревью: node shots.js <url> <outdir>
// Десктоп 1440x900 и телефон 390x844: полная страница, первый экран и каждая секция main > section[id].
// Если есть сцена #top с липким .stage, дополнительно кадры прогресса 0/25/50/75/100 %.
const launch = require('./launch');
const fs = require('fs');

const url = process.argv[2];
const out = process.argv[3];
if (!url || !out) { console.error('usage: node shots.js <url> <outdir>'); process.exit(2); }
fs.mkdirSync(out, { recursive: true });

(async () => {
  const b = await launch();
  const errs = [];
  for (const [name, w, h] of [['desktop', 1440, 900], ['mobile', 390, 844]]) {
    const p = await (await b.newContext({ viewport: { width: w, height: h } })).newPage();
    p.on('console', m => { if (['error', 'warning'].includes(m.type())) errs.push(`${name}: ${m.text()}`); });
    p.on('pageerror', e => errs.push(`${name} pageerror: ${e.message}`));
    p.on('requestfailed', r => errs.push(`${name} failed: ${r.url()}`));
    await p.goto(url);
    await p.waitForTimeout(800);
    await p.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; });
    const scene = await p.evaluate(() => { const s = document.getElementById('top'); return s ? s.offsetHeight - innerHeight : 0; });
    if (scene > 200) {
      for (const q of [0, 0.25, 0.5, 0.75, 1]) {
        await p.evaluate(y => window.scrollTo(0, y), scene * q);
        await p.waitForTimeout(400);
        await p.screenshot({ path: `${out}/${name}-hero-${Math.round(q * 100)}.png` });
      }
    }
    const ids = await p.evaluate(() => [...document.querySelectorAll('main > section[id]')].map(s => s.id));
    for (const id of ids) {
      await p.evaluate(i => { const e = document.getElementById(i); window.scrollTo(0, e.getBoundingClientRect().top + scrollY - 62); }, id);
      await p.waitForTimeout(300);
      await p.screenshot({ path: `${out}/${name}-${id}.png` });
    }
    await p.evaluate(() => window.scrollTo(0, 0));
    await p.waitForTimeout(300);
    await p.screenshot({ path: `${out}/${name}-full.png`, fullPage: true });
  }
  console.log(errs.join('\n') || 'консоль и сеть: ошибок нет');
  await b.close();
})();
