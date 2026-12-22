#!/usr/bin/env node
// Сводка статистики роликов: сравнение с медианой своего канала (официальных бенчмарков нет).
// Использование: node stats-report.mjs <stats/videos.csv> [--days 28] [--min-age-h 72] [--out report.md]
// Формат CSV (разделитель «;», UTF-8, шапка в templates/videos.csv). Одна строка = снимок метрик ролика на платформе;
// берётся последний снимок каждой пары (video_id, platform). Пустое поле = метрика недоступна.

import { readFileSync, writeFileSync, existsSync } from 'node:fs';

const args = process.argv.slice(2);
const opt = (name, def) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : def; };
const file = args.find((a, i) => !a.startsWith('--') && !['--days', '--min-age-h', '--out'].includes(args[i - 1]));
if (!file || !existsSync(file)) {
  console.error('Использование: node stats-report.mjs <videos.csv> [--days 28] [--min-age-h 72] [--out report.md]');
  process.exit(2);
}
const days = Number(opt('--days', 28));
const minAge = Number(opt('--min-age-h', 72));
const outPath = opt('--out', null);

function parseCsv(text) {
  const rows = [];
  let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) {
      if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') q = false;
      else cell += ch;
    } else if (ch === '"') q = true;
    else if (ch === ';') { row.push(cell); cell = ''; }
    else if (ch === '\n') { row.push(cell.replace(/\r$/, '')); rows.push(row); row = []; cell = ''; }
    else cell += ch;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((c) => c.trim()));
}

const [head, ...body] = parseCsv(readFileSync(file, 'utf8').replace(/^﻿/, ''));
const recs = body.map((r) => Object.fromEntries(head.map((h, i) => [h.trim(), (r[i] ?? '').trim()])));
const num = (x) => (x === '' || x === undefined || isNaN(Number(String(x).replace(',', '.'))) ? null : Number(String(x).replace(',', '.')));

// Последний снимок по (video_id, platform)
const latest = new Map();
for (const r of recs) {
  const k = `${r.video_id}|${r.platform}`;
  if (!latest.has(k) || (r.snapshot_date || '') >= (latest.get(k).snapshot_date || '')) latest.set(k, r);
}
const now = Date.now();
const all = [...latest.values()].map((r) => {
  const pub = Date.parse(r.published_at);
  const ageH = num(r.age_h) ?? (isNaN(pub) ? null : (Date.parse(r.snapshot_date || new Date().toISOString()) - pub) / 36e5);
  const base = num(r.engaged_views) ?? num(r.reach) ?? num(r.views);
  const per1k = (x) => (num(x) !== null && base ? (num(x) / base) * 1000 : null);
  return {
    ...r, ageH, pubMs: pub, base,
    vvs: num(r.viewed_vs_swiped),
    avgPct: num(r.avg_view_pct) ?? (num(r.avg_watch_s) !== null && num(r.duration_s) ? (num(r.avg_watch_s) / num(r.duration_s)) * 100 : null), skip: num(r.skip_rate),
    sharesK: per1k(r.shares), subsK: per1k(r.subs_gained), savesK: per1k(r.saves), wishK: per1k(r.wishlists),
  };
});
const mature = all.filter((r) => r.ageH === null || r.ageH >= minAge);
const young = all.filter((r) => r.ageH !== null && r.ageH < minAge);
const recent = mature.filter((r) => isNaN(r.pubMs) || now - r.pubMs <= days * 864e5);

const median = (xs) => { const v = xs.filter((x) => x !== null).sort((a, b) => a - b); if (!v.length) return null; const m = Math.floor(v.length / 2); return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2; };
const f = (x, d = 1) => (x === null || x === undefined ? '—' : Number(x).toFixed(d));
const metrics = [
  ['base', 'охват/eng. views', 0], ['vvs', 'viewed vs swiped %', 1], ['avgPct', 'ср. досмотр %', 1], ['skip', 'skip rate %', 1],
  ['sharesK', 'пересылки на 1000', 2], ['subsK', 'подписки на 1000', 2], ['wishK', 'вишлисты на 1000', 2],
];

let md = `# Сводка статистики\n\nИсточник: \`${file}\`. Окно: ${days} дн., оцениваются ролики старше ${minAge} ч. Сравнение с медианой своего канала (официальных бенчмарков нет). База «на 1000»: engaged views (YouTube) или reach (Instagram).\n`;
for (const platform of [...new Set(all.map((r) => r.platform))]) {
  const rows = recent.filter((r) => r.platform === platform);
  md += `\n## ${platform}\n\nРоликов в окне: ${rows.length}.`;
  if (!rows.length) { md += '\n'; continue; }
  const med = Object.fromEntries(metrics.map(([k]) => [k, median(rows.map((r) => r[k]))]));
  md += `\n\n| Метрика | Медиана канала |\n|---|---|\n${metrics.map(([k, l, d]) => `| ${l} | ${f(med[k], d)} |`).join('\n')}\n`;
  // Индекс ролика: средняя по доступным метрикам доля от медианы (skip rate инвертирован)
  const score = (r) => {
    const parts = metrics.slice(1).map(([k]) => (r[k] !== null && med[k] ? (k === 'skip' ? med[k] / r[k] : r[k] / med[k]) : null)).filter((x) => x !== null && isFinite(x));
    return parts.length ? parts.reduce((a, b) => a + b, 0) / parts.length : null;
  };
  rows.forEach((r) => (r.score = score(r)));
  const sorted = [...rows].sort((a, b) => (b.score ?? -1) - (a.score ?? -1));
  md += `\n| Ролик | Серия | Хук | Длина, с | ${metrics.map(([, l]) => l).join(' | ')} | Индекс к медиане |\n|${'---|'.repeat(metrics.length + 5)}\n`;
  for (const r of sorted) md += `| ${r.video_id} | ${r.series || '—'} | ${r.hook_type || '—'} | ${r.duration_s || '—'} | ${metrics.map(([k, , d]) => f(r[k], d)).join(' | ')} | ${f(r.score, 2)} |\n`;
  const k = Math.min(2, Math.floor(sorted.length / 2));
  md += k ? `\nЛучшие: ${sorted.slice(0, k).map((r) => r.video_id).join(', ')}. Худшие: ${sorted.slice(-k).reverse().map((r) => r.video_id).join(', ')}.\n` : '\nДля лучших и худших нужно хотя бы 2 ролика.\n';
  for (const dim of ['series', 'hook_type', 'format']) {
    const groups = {};
    for (const r of rows) (groups[r[dim] || '—'] ||= []).push(r);
    if (Object.keys(groups).length < 2) continue;
    md += `\n**По полю \`${dim}\`** (медиана индекса, число роликов): ${Object.entries(groups).map(([g, rs]) => `${g} ${f(median(rs.map((x) => x.score)), 2)} (${rs.length})`).join('; ')}. При 1–2 роликах в группе это не вывод, а гипотеза.\n`;
  }
}
if (young.length) md += `\n## Рано оценивать (младше ${minAge} ч)\n\n${young.map((r) => `${r.video_id} (${r.platform}, ${f(r.ageH, 0)} ч)`).join(', ')}\n`;

if (outPath) { writeFileSync(outPath, md, 'utf8'); console.log(`Сводка: ${outPath}`); }
else console.log(md);
