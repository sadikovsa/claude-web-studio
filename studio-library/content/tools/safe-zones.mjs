#!/usr/bin/env node
// Контактный лист стоп-кадров с наложенными зонами интерфейса YouTube Shorts и Instagram Reels.
// Использование: node safe-zones.mjs <video.mp4> <out.png> [--at 0.5,3,8,15] [--count 5]
// Зоны (research/platforms.md, research/production.md; сторонние гайды, платформы пикселей не публикуют):
//   Reels: сверху ~14% (270 px), снизу ~35% (670 px), по бокам ~6% (65 px);
//   Shorts: снизу ~300 px (канал, подписка), справа ~120 px (кнопки).
// Красное = закрывает интерфейс; текст, лица и панч там не размещать. Смотреть глазами.

import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const args = process.argv.slice(2);
const [file, out] = args.filter((a, i) => !a.startsWith('--') && !['--at', '--count'].includes(args[i - 1]));
if (!file || !out || !existsSync(file)) {
  console.error('Использование: node safe-zones.mjs <video.mp4> <out.png> [--at 0.5,3,8] [--count 5]');
  process.exit(2);
}
const atIdx = args.indexOf('--at');
const countIdx = args.indexOf('--count');

const probe = spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file], { encoding: 'utf8' });
const duration = Number(probe.stdout.trim());
if (!duration) { console.error('Не удалось определить длительность'); process.exit(2); }

let times;
if (atIdx >= 0) times = args[atIdx + 1].split(',').map(Number).filter((t) => t >= 0 && t < duration);
else {
  const n = countIdx >= 0 ? Number(args[countIdx + 1]) : 5;
  times = [0.3, ...Array.from({ length: n - 1 }, (_, i) => (duration * (i + 1)) / n)].map((t) => Math.min(t, duration - 0.05));
}

// Кадр масштабируется к 1080x1920, зоны рисуются в этих координатах
const zones = [
  'drawbox=x=0:y=0:w=1080:h=270:color=red@0.35:t=fill',            // Reels сверху
  'drawbox=x=0:y=1250:w=1080:h=670:color=red@0.35:t=fill',         // Reels снизу (подпись, звук)
  'drawbox=x=0:y=1620:w=1080:h=300:color=orange@0.35:t=fill',      // Shorts снизу (канал)
  'drawbox=x=960:y=900:w=120:h=1020:color=orange@0.35:t=fill',     // Shorts справа (кнопки)
  'drawbox=x=0:y=0:w=65:h=1920:color=red@0.25:t=fill',             // бока
  'drawbox=x=1015:y=0:w=65:h=1920:color=red@0.25:t=fill',
  'drawbox=x=90:y=270:w=900:h=980:color=lime@0.9:t=4',            // безопасное ядро
].join(',');

const dir = mkdtempSync(join(tmpdir(), 'safezones-'));
try {
  const frames = [];
  times.forEach((t, i) => {
    const f = join(dir, `f${i}.png`);
    const r = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-ss', String(t), '-i', file, '-frames:v', '1',
      '-vf', `scale=1080:1920:force_original_aspect_ratio=decrease,pad=1080:1920:(ow-iw)/2:(oh-ih)/2,${zones},drawtext=text='${t.toFixed(1)}s':x=20:y=20:fontsize=56:fontcolor=white:box=1:boxcolor=black@0.6`,
      '-y', f], { encoding: 'utf8' });
    if (r.status !== 0) {
      // drawtext может не работать без шрифтов: повтор без подписи времени
      spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-ss', String(t), '-i', file, '-frames:v', '1',
        '-vf', `scale=1080:1920:force_original_aspect_ratio=decrease,pad=1080:1920:(ow-iw)/2:(oh-ih)/2,${zones}`, '-y', f]);
    }
    if (existsSync(f)) frames.push(f);
  });
  if (!frames.length) { console.error('Кадры не извлечены'); process.exit(2); }
  const inputs = frames.flatMap((f) => ['-i', f]);
  const filter = `${frames.map((_, i) => `[${i}:v]scale=360:640[s${i}]`).join(';')};${frames.map((_, i) => `[s${i}]`).join('')}hstack=inputs=${frames.length}`;
  const r = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', ...inputs, '-filter_complex', frames.length > 1 ? filter : '[0:v]scale=360:640', '-y', out], { encoding: 'utf8' });
  if (r.status !== 0) { console.error(r.stderr); process.exit(2); }
  console.log(`Контактный лист: ${out} (кадры ${times.map((t) => t.toFixed(1)).join(', ')} с). Красное и оранжевое закрыто интерфейсом, зелёная рамка = безопасное ядро.`);
} finally {
  rmSync(dir, { recursive: true, force: true });
}
