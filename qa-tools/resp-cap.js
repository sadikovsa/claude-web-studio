// Полностраничные кадры для гейта responsive: node resp-cap.js <url> <outdir> [desktopHeight=960]
const launch = require('./launch');
(async () => {
  const [url, out, dh] = [process.argv[2], process.argv[3], Number(process.argv[4] || 960)];
  const b = await launch({ args: ['--disable-lcd-text', '--font-render-hinting=none'] });
  for (const [name, w, h] of [['desktop', 1440, dh], ['mobile', 390, 844]]) {
    const p = await (await b.newContext({ viewport: { width: w, height: h }, reducedMotion: 'reduce' })).newPage();
    await p.goto(url); await p.waitForTimeout(1500);
    await p.evaluate(async () => { for (const i of document.images) { i.loading = 'eager'; } await Promise.all([...document.images].map(i => i.decode().catch(() => {}))); });
    await p.waitForTimeout(500);
    await p.screenshot({ path: `${out}/${name}.png`, fullPage: true });
    console.log(name, 'ok');
  }
  await b.close();
})();
