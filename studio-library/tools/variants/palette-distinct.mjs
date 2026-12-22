#!/usr/bin/env node
/* Различимость палитр набора вариантов (урок L-031). Обобщение .studio/tools/palette-neighbors.mjs проекта ceramics-template.
   Вход: JSON-файл, массив по порядку номеров n = 1..N: [{ "slug": "studio-1", "bg": "#0e1224", "accent": "#e8d44d" }, ...].
   Метрика: расстояние в OKLab, ΔE x100 (около 2 это порог заметности). Оценка пары = ΔE(фоны) + ΔE(акценты) / 2.
   Правило: у соседей n и n+1 оценка не меньше --neighbor (по умолчанию 12), у любой пары набора не меньше --pair (по умолчанию 4).
   Запуск: node palette-distinct.mjs palettes.json [--neighbor 12] [--pair 4]. Код выхода 1, если правило нарушено. */
import fs from 'node:fs';

const args = process.argv.slice(2);
const option = (name, fallback) => { const i = args.indexOf(name); return i >= 0 ? Number(args[i + 1]) : fallback; };
const file = args.find((arg, i) => !arg.startsWith('--') && !(i > 0 && args[i - 1].startsWith('--')));
if (!file) { console.error('нужен JSON: [{ slug, bg, accent }, ...] по порядку номеров'); process.exit(2); }
const NEIGHBOR_MIN = option('--neighbor', 12);
const PAIR_MIN = option('--pair', 4);
const items = JSON.parse(fs.readFileSync(file, 'utf8'));

const toLinear = (v) => { const s = v / 255; return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; };
function oklab(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => toLinear(parseInt(hex.slice(i, i + 2), 16)));
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}
const delta = (a, b) => { const [x, y] = [oklab(a), oklab(b)]; return 100 * Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]); };
const score = (a, b) => ({ bg: delta(a.bg, b.bg), acc: delta(a.accent, b.accent), total: delta(a.bg, b.bg) + delta(a.accent, b.accent) / 2 });

let bad = 0;
console.log(`Соседние номера (n, n+1): оценка = фон + акцент/2, нужно не меньше ${NEIGHBOR_MIN}`);
for (let i = 0; i < items.length - 1; i += 1) {
  const s = score(items[i], items[i + 1]);
  const ok = s.total >= NEIGHBOR_MIN;
  if (!ok) { bad += 1; }
  console.log(`${String(i + 1).padStart(2)}-${String(i + 2).padEnd(2)} ${items[i].slug.padEnd(18)} ${items[i + 1].slug.padEnd(18)} фон ${s.bg.toFixed(1).padStart(5)}  акцент ${s.acc.toFixed(1).padStart(5)}  оценка ${s.total.toFixed(1).padStart(5)}${ok ? '' : '  СЛИШКОМ БЛИЗКИ'}`);
}
let worst = [Infinity, '', ''];
for (let i = 0; i < items.length; i += 1) {
  for (let j = i + 1; j < items.length; j += 1) {
    const { total } = score(items[i], items[j]);
    if (total < worst[0]) { worst = [total, items[i].slug, items[j].slug]; }
    if (total < PAIR_MIN) { bad += 1; console.log(`близкая пара набора: ${items[i].slug} и ${items[j].slug}: ${total.toFixed(1)}`); }
  }
}
console.log(`\nСамая близкая пара набора: ${worst[1]} и ${worst[2]} (${worst[0].toFixed(1)}, нужно не меньше ${PAIR_MIN})`);
console.log(bad ? `Нарушений: ${bad}` : 'Правило различимости выполнено');
process.exit(bad ? 1 : 0);
