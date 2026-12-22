// Lighthouse мобильный и десктоп: node lighthouse.js <url> [name]
// Пишет reports/<name>-mobile.json и reports/<name>-desktop.json и печатает баллы и метрики.
const { spawnSync } = require('child_process');
const fs = require('fs');

const url = process.argv[2];
const name = process.argv[3] || 'site';
if (!url) { console.error('usage: node lighthouse.js <url> [name]'); process.exit(2); }
fs.mkdirSync('reports', { recursive: true });

for (const [label, flags] of [['mobile', ['--form-factor=mobile']], ['desktop', ['--preset=desktop']]]) {
  const out = `reports/${name}-${label}.json`;
  const r = spawnSync(process.execPath, [require.resolve('lighthouse/cli/index.js'), url, '--chrome-flags=--headless=new', ...flags, '--output=json', `--output-path=${out}`, '--quiet'], { encoding: 'utf8' });
  if (r.status !== 0) { console.error(label, 'failed:', (r.stderr || '').slice(-400)); process.exitCode = 1; continue; }
  const rep = JSON.parse(fs.readFileSync(out, 'utf8'));
  const a = rep.audits;
  console.log(`== ${label} (Lighthouse ${rep.lighthouseVersion})`);
  console.log(Object.entries(rep.categories).map(([k, v]) => `${k}:${Math.round(v.score * 100)}`).join('  '));
  console.log(['first-contentful-paint', 'largest-contentful-paint', 'total-blocking-time', 'cumulative-layout-shift', 'speed-index'].map(k => `${k}=${a[k].displayValue}`).join(' | '));
  Object.values(a).filter(x => x.score !== null && x.score < 0.9 && !['informative', 'notApplicable', 'manual'].includes(x.scoreDisplayMode)).forEach(x => console.log(' -', x.id, x.score, x.displayValue || ''));
}
