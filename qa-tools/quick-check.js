// Быстрая механическая проверка сайта без модели: консоль, сеть, горизонтальный скролл, SEO-теги, alt, ссылки, плейсхолдеры.
// node quick-check.js --dir <папка-сайта> [--shots <папка>] [--external] [--widths 360,390,768,820,1280,1440,1920]
// node quick-check.js <http://адрес/> ...   (если сайт уже отдаётся)
// С --dir скрипт сам поднимает serve.js на свободном порту и гасит его в конце.
// Вывод: только FAIL и WARN, затем строка «RESULT: fail=N warn=M». Код выхода 1, если есть FAIL.
// Чего скрипт НЕ делает: контраст, Lighthouse (lighthouse.js), axe (axe.js), дерево доступности (a11y-tree.js), оценку дизайна.
const launch = require('./launch');
const { spawn } = require('child_process');
const path = require('path');

const args = process.argv.slice(2);
const opt = (n) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : null; };
const dir = opt('--dir');
const shotsDir = opt('--shots');
const checkExternal = args.includes('--external');
const widths = (opt('--widths') || '360,390,768,820,1280,1440,1920').split(',').map(Number);
const PLACEHOLDERS = /\[НУЖНО ОТ КЛИЕНТА|\[НУЖЕН|\[ДОМЕН\]|lorem ipsum/i;
const PASSES = [[390, 844], [820, 1180], [1440, 900]];
const results = [];
const add = (lvl, msg) => results.push({ lvl, msg });

function startServer() {
  const child = spawn(process.execPath, [path.join(__dirname, 'serve.js'), path.resolve(dir), '0'], { stdio: ['ignore', 'pipe', 'inherit'], windowsHide: true });
  process.on('exit', () => child.kill());
  return new Promise((resolve, reject) => {
    child.once('exit', () => reject(new Error('сервер не поднялся')));
    child.stdout.on('data', (d) => { const m = /http:\/\/127\.0\.0\.1:\d+/.exec(String(d)); if (m) resolve({ child, base: m[0] + '/' }); });
  });
}

async function sweep(p) {
  const { total, vh } = await p.evaluate(() => ({ total: document.documentElement.scrollHeight - innerHeight, vh: innerHeight }));
  for (let y = 0; y < total; y += Math.round(vh * 0.8)) { await p.evaluate((v) => window.scrollTo(0, v), y); await p.waitForTimeout(50); }
  await p.evaluate((v) => window.scrollTo(0, v), total);
  await p.waitForTimeout(300);
  return total;
}

function domAudit() {
  const meta = (sel) => { const e = document.querySelector(sel); return e ? e.getAttribute('content') : null; };
  const vh = innerHeight;
  const imgs = [...document.images].map((i) => ({
    src: i.getAttribute('src') || '', alt: i.getAttribute('alt'), w: i.getAttribute('width'), h: i.getAttribute('height'),
    lazy: i.loading === 'lazy', high: i.fetchPriority === 'high', top: i.getBoundingClientRect().top + scrollY, broken: i.complete && i.naturalWidth === 0 && !!i.currentSrc,
  }));
  const levels = [...document.querySelectorAll('h1,h2,h3,h4,h5,h6')].map((h) => Number(h.tagName[1]));
  const ld = [...document.querySelectorAll('script[type="application/ld+json"]')].map((s) => { try { JSON.parse(s.textContent); return true; } catch (e) { return false; } });
  const links = [...document.querySelectorAll('a[href]')].map((a) => ({ href: a.getAttribute('href'), abs: a.href, target: a.target, rel: a.rel, id: a.getAttribute('href').startsWith('#') ? a.getAttribute('href').slice(1) : null }));
  const text = document.body.innerText + ' ' + [...document.querySelectorAll('meta[content]')].map((m) => m.content).join(' ') + ' ' + imgs.map((i) => i.alt || '').join(' ');
  return {
    title: document.title, description: meta('meta[name=description]'), canonical: (document.querySelector('link[rel=canonical]') || {}).href || null,
    lang: document.documentElement.lang, robots: meta('meta[name=robots]'), vh,
    og: ['og:title', 'og:description', 'og:image', 'og:url'].filter((k) => !meta(`meta[property="${k}"]`)),
    tw: meta('meta[name="twitter:card"]'), ogImage: meta('meta[property="og:image"]'),
    h1: levels.filter((l) => l === 1).length, levels, ld, imgs, links, text,
    anchorsMissing: links.filter((l) => l.id && !document.getElementById(l.id)).map((l) => l.href),
    scriptsBlocking: [...document.querySelectorAll('script[src]')].filter((s) => !s.defer && !s.async && s.type !== 'module').map((s) => s.getAttribute('src')),
  };
}

function judgeDom(d) {
  if (!d.lang) add('FAIL', 'у <html> нет lang');
  if (d.h1 !== 1) add('FAIL', `h1 на странице: ${d.h1} (нужен один)`);
  if (d.levels.some((l, i) => i && l - d.levels[i - 1] > 1)) add('WARN', 'в иерархии заголовков есть пропуск уровня');
  if (!d.title || d.title.length < 10 || d.title.length > 65) add('WARN', `title ${d.title.length} знаков (ориентир 10-65)`);
  if (!d.description || d.description.length < 70 || d.description.length > 165) add('WARN', `description ${(d.description || '').length} знаков (ориентир 70-165)`);
  if (!d.canonical) add('WARN', 'нет canonical');
  if (d.og.length) add('WARN', `нет Open Graph: ${d.og.join(', ')}`);
  if (!d.tw) add('WARN', 'нет twitter:card');
  if (d.ld.includes(false)) add('FAIL', 'JSON-LD не разбирается как JSON');
  const noAlt = d.imgs.filter((i) => i.alt === null);
  if (noAlt.length) add('FAIL', `img без alt: ${noAlt.length} (${noAlt.slice(0, 3).map((i) => i.src).join(', ')})`);
  const noSize = d.imgs.filter((i) => !i.w || !i.h);
  if (noSize.length) add('WARN', `img без width/height: ${noSize.length} (${noSize.slice(0, 3).map((i) => i.src).join(', ')})`);
  const notLazy = d.imgs.filter((i) => !i.lazy && !i.high && i.top > d.vh * 1.5);
  if (notLazy.length) add('WARN', `img ниже первого экрана без lazy: ${notLazy.length} (${notLazy.slice(0, 3).map((i) => i.src).join(', ')})`);
  if (d.imgs.some((i) => i.broken)) add('FAIL', `битые изображения: ${d.imgs.filter((i) => i.broken).map((i) => i.src).join(', ')}`);
  if (d.scriptsBlocking.length) add('WARN', `скрипты без defer/async: ${d.scriptsBlocking.join(', ')}`);
  if (PLACEHOLDERS.test(d.text)) add('FAIL', `в тексте остался маркер/плейсхолдер: ${(d.text.match(PLACEHOLDERS) || [])[0]}`);
  if (d.anchorsMissing.length) add('FAIL', `якоря без цели: ${d.anchorsMissing.join(', ')}`);
  const blank = d.links.filter((l) => l.target === '_blank' && !/noopener|noreferrer/.test(l.rel));
  if (blank.length) add('FAIL', `target=_blank без rel=noopener: ${blank.length}`);
}

async function checkLinksAndFiles(d, base) {
  const own = new URL(base).origin;
  const internal = [...new Set(d.links.filter((l) => !l.id && l.abs.startsWith(own)).map((l) => l.abs.split('#')[0]))];
  for (const u of internal) {
    try { const r = await fetch(u); if (r.status >= 400) add('FAIL', `внутренняя ссылка ${r.status}: ${u}`); } catch (e) { add('FAIL', `внутренняя ссылка не открылась: ${u}`); }
  }
  const external = [...new Set(d.links.filter((l) => /^https?:/.test(l.abs) && !l.abs.startsWith(own)).map((l) => l.abs))];
  if (checkExternal) {
    for (const u of external) {
      try { const r = await fetch(u, { method: 'GET', redirect: 'follow', signal: AbortSignal.timeout(8000) }); if (r.status >= 400) add('WARN', `внешняя ссылка ${r.status}: ${u}`); } catch (e) { add('WARN', `внешняя ссылка недоступна: ${u}`); }
    }
  }
  const get = async (p) => { try { return await fetch(new URL(p, base)); } catch (e) { return null; } };
  const robots = await get('robots.txt');
  const sitemapRes = await get('sitemap.xml');
  const noindex = /noindex/i.test(d.robots || '');
  if (!robots || !robots.ok) add('WARN', 'нет robots.txt');
  else {
    const txt = await robots.text();
    if (/^Disallow:\s*\/\s*$/mi.test(txt) && noindex) add('WARN', 'robots.txt закрывает всё и есть noindex: поисковик не прочитает noindex');
    const sm = txt.match(/^Sitemap:\s*(\S+)/mi);
    if (sm && !(sitemapRes && sitemapRes.ok)) add('FAIL', 'robots.txt ссылается на sitemap.xml, которого нет');
  }
  if (noindex && sitemapRes && sitemapRes.ok) add('WARN', 'есть sitemap.xml при noindex: противоречие');
  if (d.ogImage && d.canonical) {
    const root = d.canonical.endsWith('/') ? d.canonical : d.canonical.replace(/[^/]*$/, '');
    if (d.ogImage.startsWith(root)) { const r = await get(d.ogImage.slice(root.length)); if (!r || !r.ok) add('FAIL', `og:image не открывается локально: ${d.ogImage}`); }
    else add('WARN', `og:image на другом адресе, не проверено: ${d.ogImage}`);
  }
  return { externalCount: external.length };
}

async function shots(b, url) {
  const plan = [[1440, 900, [0, 0.1, 0.25, 0.45, 0.65, 0.85, 1]], [390, 844, [0, 0.3, 0.6, 1]]];
  for (const [w, h, fr] of plan) {
    const p = await (await b.newContext({ viewport: { width: w, height: h } })).newPage();
    await p.goto(url, { waitUntil: 'networkidle' });
    await p.waitForTimeout(500);
    const total = await sweep(p);
    for (const f of fr) {
      await p.evaluate((v) => window.scrollTo(0, v), Math.round(total * f));
      await p.waitForTimeout(700);
      await p.screenshot({ path: path.join(shotsDir, `qc-${w}-${String(Math.round(f * 100)).padStart(3, '0')}.png`) });
    }
    await p.close();
  }
}

(async () => {
  let server = null;
  let url = args.find((a) => /^https?:/.test(a));
  if (!url) {
    if (!dir) { console.error('usage: node quick-check.js --dir <папка> | <url> [--shots папка] [--external] [--widths ...]'); process.exit(2); }
    server = await startServer();
    url = server.base;
  }
  const own = new URL(url).hostname;
  const b = await launch();
  let audit = null;
  for (const [w, h] of PASSES) {
    const ctx = await b.newContext({ viewport: { width: w, height: h } });
    const p = await ctx.newPage();
    const bad = []; const ext = new Set();
    p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') bad.push(`${m.type()}: ${m.text().slice(0, 160)}`); });
    p.on('pageerror', (e) => bad.push(`pageerror: ${e.message.slice(0, 160)}`));
    p.on('response', (r) => { if (r.status() >= 400) bad.push(`HTTP ${r.status()} ${r.url().slice(0, 120)}`); });
    p.on('request', (r) => { try { const u = new URL(r.url()); if (/^https?:$/.test(u.protocol) && u.hostname !== own) ext.add(u.origin); } catch (e) { /* data: и blob: пропускаем */ } });
    await p.goto(url, { waitUntil: 'networkidle' });
    await p.waitForTimeout(600);
    await sweep(p);
    if (bad.length) add('FAIL', `консоль/сеть ${w}x${h}: ${[...new Set(bad)].slice(0, 4).join(' | ')}`);
    if (ext.size) add('WARN', `внешние запросы ${w}x${h}: ${[...ext].join(', ')}`);
    if (w === 1440) {
      audit = await p.evaluate(domAudit);
      const bad2 = [];
      for (const ww of widths) {
        await p.setViewportSize({ width: ww, height: 900 });
        await p.waitForTimeout(250);
        for (const pos of [0, 1]) {
          await p.evaluate((k) => window.scrollTo(0, (document.documentElement.scrollHeight - innerHeight) * k), pos);
          await p.waitForTimeout(120);
          if (await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)) bad2.push(`${ww}${pos ? ' (низ)' : ''}`);
        }
      }
      if (bad2.length) add('FAIL', `горизонтальный скролл на ширинах: ${[...new Set(bad2)].join(', ')}`);
    }
    await ctx.close();
  }
  judgeDom(audit);
  const info = await checkLinksAndFiles(audit, url);
  if (shotsDir) await shots(b, url);
  await b.close();
  if (server) server.child.kill();
  const fail = results.filter((r) => r.lvl === 'FAIL').length;
  const warn = results.filter((r) => r.lvl === 'WARN').length;
  results.forEach((r) => console.log(`${r.lvl}: ${r.msg}`));
  console.log(`проверено: консоль/сеть на ${PASSES.map((p) => p[0]).join('/')}, скролл на ${widths.join(',')}, SEO-теги, ${audit.imgs.length} img, ${audit.links.length} ссылок (внешних: ${info.externalCount}${checkExternal ? ', проверены' : ', не проверялись'})${shotsDir ? ', кадры в ' + shotsDir : ''}`);
  console.log(`RESULT: fail=${fail} warn=${warn}`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error('quick-check упал:', e.message); process.exit(2); });
