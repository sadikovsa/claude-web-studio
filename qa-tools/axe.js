// axe-core по странице: node axe.js <url> [--sizes 1440x900,390x844]
// Прогоняет WCAG 2.0/2.1/2.2 A и AA + best-practice на каждом размере в трёх положениях прокрутки (0, 50, 100 %).
const launch = require('./launch');
const { AxeBuilder } = require('@axe-core/playwright');

const url = process.argv[2];
if (!url) { console.error('usage: node axe.js <url> [--sizes 1440x900,390x844]'); process.exit(2); }
const si = process.argv.indexOf('--sizes');
const sizes = (si > 0 ? process.argv[si + 1] : '1440x900,390x844').split(',').map(s => s.split('x').map(Number));

(async () => {
  const b = await launch();
  const seen = {};
  let violations = 0;
  for (const [w, h] of sizes) {
    for (const f of [0, 0.5, 1]) {
      const p = await (await b.newContext({ viewport: { width: w, height: h } })).newPage();
      await p.goto(url);
      await p.waitForTimeout(500);
      if (f) {
        await p.evaluate(k => { document.documentElement.style.scrollBehavior = 'auto'; window.scrollTo(0, (document.documentElement.scrollHeight - innerHeight) * k); }, f);
        await p.waitForTimeout(2600);
      }
      const res = await new AxeBuilder({ page: p }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice']).analyze();
      violations += res.violations.length;
      console.log(`${w}x${h} scroll=${f}: violations=${res.violations.length} incomplete=${res.incomplete.length} passes=${res.passes.length}`);
      for (const [kind, list] of [['', res.violations], ['[incomplete] ', res.incomplete]]) {
        for (const v of list) {
          const k = kind + v.id;
          seen[k] = seen[k] || { impact: v.impact, help: v.help, nodes: new Set() };
          v.nodes.forEach(n => seen[k].nodes.add(n.target.join(' ')));
        }
      }
    }
  }
  for (const [k, v] of Object.entries(seen)) console.log(k, v.impact, '-', v.help, '\n    ', [...v.nodes].slice(0, 6).join(' ; '));
  await b.close();
  process.exit(violations ? 1 : 0);
})();
