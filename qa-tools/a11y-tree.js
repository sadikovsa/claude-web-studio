// Дерево доступности и порядок Tab: node a11y-tree.js <url> [tabs=45]
// Пишет reports/aria-tree.yml и печатает последовательность фокуса (с паузой на плавную прокрутку).
// Это не настоящий скринридер: NVDA/VoiceOver остаются «не проверено», пока их не запускал человек.
const launch = require('./launch');
const fs = require('fs');

const url = process.argv[2];
const tabs = Number(process.argv[3] || 45);
if (!url) { console.error('usage: node a11y-tree.js <url> [tabs]'); process.exit(2); }
fs.mkdirSync('reports', { recursive: true });

(async () => {
  const b = await launch();
  const p = await (await b.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
  await p.goto(url);
  await p.waitForTimeout(500);
  const snap = await p.locator('body').ariaSnapshot();
  fs.writeFileSync('reports/aria-tree.yml', snap);
  console.log(`дерево доступности: ${snap.split('\n').length} строк, reports/aria-tree.yml; заголовки:`);
  console.log(snap.split('\n').filter(l => l.includes('heading')).join('\n'));
  for (let i = 1; i <= tabs; i++) {
    await p.keyboard.press('Tab');
    await p.waitForTimeout(i < 8 ? 60 : 700);
    const s = await p.evaluate(() => {
      const e = document.activeElement; const r = e.getBoundingClientRect(); const cs = getComputedStyle(e);
      return { tag: e.tagName.toLowerCase(), name: (e.getAttribute('aria-label') || e.textContent || e.id || '').trim().replace(/\s+/g, ' ').slice(0, 48), inView: r.bottom > 0 && r.top < innerHeight, outline: cs.outlineStyle + ' ' + cs.outlineWidth };
    });
    console.log(`${i}. ${s.tag} "${s.name}" inView=${s.inView} outline=${s.outline}`);
  }
  await b.close();
})();
