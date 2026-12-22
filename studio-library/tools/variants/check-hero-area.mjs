/* Проверка в браузере: в первом экране hero каждого типа есть видимое изображение с реальным файлом, не display:none и не меньше заданной доли площади.
   Запуск: node studio-library/tools/variants/check-hero-area.mjs <папка сборки> [...ещё папки] [--min 0.35] [--sizes 1440x900,390x844] [--mode normal|reduce|nojs]
   Что считается. Область: hero (секция #hero; у сцен и шторки весь липкий трек) в первом экране окна. Изображение: <img> внутри области с загруженным
   файлом (naturalWidth > 0), display не none, visibility visible, итоговая непрозрачность (с предками) не меньше 0,9. Доля = площадь объединения таких
   картинок в первом экране / площадь hero в первом экране. Подложки и скримы не вычитаются: «без выцветания» проверяется глазами по листам кадров и контрастом по
   пикселям (README, «Крупный кадр в каждом hero»). Порог по умолчанию 0,35. Нужен Chrome (путь можно задать в CHROME_PATH).
   Выход 1, если доля ниже порога или изображения нет. Сервер и браузер закрываются в finally. */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

const BROWSER = process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' };
const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.json': 'application/json', '.ico': 'image/x-icon' };
const SETTLE_MS = 2600;   // вход при загрузке (до 1,4 с) и шторки изображений закончены

const args = process.argv.slice(2);
const option = (name, fallback) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : fallback; };
const min = Number(option('--min', 0.35));
const sizes = option('--sizes', '1440x900,390x844').split(',').map((item) => item.split('x').map(Number));
const mode = option('--mode', 'normal');
const dirs = args.filter((arg, i) => !arg.startsWith('--') && !(i > 0 && args[i - 1].startsWith('--')));
if (!dirs.length) { console.error('нужна папка сборки'); process.exit(2); }

/* Площадь объединения прямоугольников [x1, y1, x2, y2] (сжатие координат). */
export function unionArea(rects) {
  const xs = [...new Set(rects.flatMap((r) => [r[0], r[2]]))].sort((a, b) => a - b);
  let area = 0;
  for (let i = 0; i < xs.length - 1; i += 1) {
    const slab = rects.filter((r) => r[0] <= xs[i] && r[2] >= xs[i + 1]).sort((a, b) => a[1] - b[1]);
    let top = -Infinity;
    let covered = 0;
    for (const r of slab) {
      const from = Math.max(r[1], top);
      if (r[3] > from) { covered += r[3] - from; top = r[3]; }
    }
    area += covered * (xs[i + 1] - xs[i]);
  }
  return area;
}

/* В странице: прямоугольники видимых картинок в области и площадь области в первом экране. */
function measureInPage(minOpacity) {
  const view = { w: window.innerWidth, h: window.innerHeight };
  const region = document.querySelector('[data-zt="track"]') || document.querySelector('#hero');
  if (!region) { return { error: 'нет #hero' }; }
  const clip = (r) => [Math.max(r.left, 0), Math.max(r.top, 0), Math.min(r.right, view.w), Math.min(r.bottom, view.h)];
  const box = clip(region.getBoundingClientRect());
  const hero = document.querySelector('#hero');
  const heroBox = hero ? clip(hero.getBoundingClientRect()) : box;
  const base = region.matches('[data-zt="track"]') ? [0, 0, view.w, view.h] : heroBox;   // сцена: первый экран целиком
  const baseArea = Math.max(0, base[2] - base[0]) * Math.max(0, base[3] - base[1]);
  const rects = [];
  const notes = [];
  for (const img of region.querySelectorAll('img')) {
    const style = getComputedStyle(img);
    let opacity = 1;
    for (let el = img; el && el !== document.documentElement; el = el.parentElement) {
      const s = getComputedStyle(el);
      if (s.display === 'none' || s.visibility === 'hidden') { opacity = 0; break; }
      opacity *= Number(s.opacity);
    }
    const r = img.getBoundingClientRect();
    const c = [Math.max(r.left, base[0]), Math.max(r.top, base[1]), Math.min(r.right, base[2]), Math.min(r.bottom, base[3])];
    // у родителей с overflow: hidden/clip картинка обрезается: берём пересечение с каждым таким предком
    let inter = c;
    for (let el = img.parentElement; el && el !== document.documentElement; el = el.parentElement) {
      const s = getComputedStyle(el);
      if (/hidden|clip|scroll|auto/.test(s.overflowX + s.overflowY)) {
        const pr = el.getBoundingClientRect();
        inter = [Math.max(inter[0], pr.left), Math.max(inter[1], pr.top), Math.min(inter[2], pr.right), Math.min(inter[3], pr.bottom)];
      }
    }
    const real = img.complete && img.naturalWidth > 0;
    const shown = style.display !== 'none' && opacity >= minOpacity && inter[2] > inter[0] && inter[3] > inter[1];
    if (!real) { notes.push(`не загружено: ${img.getAttribute('src')}`); }
    if (real && shown) { rects.push(inter); }
  }
  return { baseArea, rects, notes, hero: heroBox };
}

async function main() {
  const require = createRequire(import.meta.url);
  const { chromium } = require('playwright-core');
  const servers = [];
  let browser;
  let failed = 0;
  try {
    browser = await chromium.launch({ ...BROWSER, headless: true });
    for (const dir of dirs) {
      const root = path.resolve(dir);
      const server = http.createServer((req, res) => {
        const url = decodeURIComponent(req.url.split('?')[0]);
        const file = path.join(root, url.endsWith('/') ? `${url}index.html` : url);
        if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end(); return; }
        res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream' });
        fs.createReadStream(file).pipe(res);
      });
      await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
      servers.push(server);
      const url = `http://127.0.0.1:${server.address().port}/index.html`;
      const meta = fs.existsSync(`${root}.build.json`) ? JSON.parse(fs.readFileSync(`${root}.build.json`, 'utf8')) : {};
      const type = (meta.design && meta.design.explicit ? meta.design.hero : 'scene') || 'scene';
      for (const [w, h] of sizes) {
        const context = await browser.newContext({ viewport: { width: w, height: h }, reducedMotion: mode === 'reduce' ? 'reduce' : 'no-preference', javaScriptEnabled: mode !== 'nojs' });
        const page = await context.newPage();
        await page.goto(url, { waitUntil: 'load' });
        await page.waitForTimeout(SETTLE_MS);
        const data = await page.evaluate(measureInPage, 0.9);
        await context.close();
        const share = data.error ? 0 : unionArea(data.rects) / data.baseArea;
        const ok = !data.error && data.rects.length > 0 && share >= min;
        if (!ok) { failed += 1; }
        console.log(`${ok ? 'OK  ' : 'FAIL'}  ${path.basename(root)} (${type}) ${w}x${h} ${mode}: кадр ${(share * 100).toFixed(1)}% первого экрана hero, изображений ${data.error ? 0 : data.rects.length}${data.error ? `, ${data.error}` : ''}${data.notes && data.notes.length ? `, ${data.notes.join('; ')}` : ''} (порог ${(min * 100).toFixed(0)}%)`);
      }
    }
  } finally {
    if (browser) { await browser.close(); }
    for (const server of servers) { server.close(); }
  }
  process.exit(failed ? 1 : 0);
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) { main(); }
