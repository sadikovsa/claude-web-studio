#!/usr/bin/env node
// Техническая проверка вертикального ролика перед публикацией (YouTube Shorts, Instagram Reels).
// Использование: node check-short.mjs <video.mp4> [--max-sec 60] [--json]
// Требует ffmpeg и ffprobe в PATH. Ничего не меняет в файле, только читает.
// Код выхода: 0 — PASS или PASS_WITH_NOTES, 1 — FAIL, 2 — ошибка запуска.

import { spawnSync } from 'node:child_process';
import { statSync, existsSync } from 'node:fs';

const args = process.argv.slice(2);
const maxSecIdx = args.indexOf('--max-sec');
const file = args.find((a, i) => !a.startsWith('--') && !(maxSecIdx >= 0 && i === maxSecIdx + 1));
const maxSec = maxSecIdx >= 0 ? Number(args[maxSecIdx + 1]) : 60;
const asJson = args.includes('--json');

if (!file || !existsSync(file)) {
  console.error('Использование: node check-short.mjs <video.mp4> [--max-sec 60] [--json]');
  process.exit(2);
}

function run(cmd, cmdArgs) {
  const r = spawnSync(cmd, cmdArgs, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  if (r.error) {
    console.error(`Не удалось запустить ${cmd}: ${r.error.message}`);
    process.exit(2);
  }
  return r;
}

const probe = run('ffprobe', ['-v', 'error', '-print_format', 'json', '-show_format', '-show_streams', file]);
if (probe.status !== 0) {
  console.error(probe.stderr);
  process.exit(2);
}
const info = JSON.parse(probe.stdout);
const v = info.streams.find((s) => s.codec_type === 'video');
const a = info.streams.find((s) => s.codec_type === 'audio');
const duration = Number(info.format.duration || v?.duration || 0);
const sizeMb = statSync(file).size / 1024 / 1024;

const checks = [];
const add = (level, id, msg) => checks.push({ level, id, msg });

// Видео
if (!v) add('FAIL', 'video', 'нет видеодорожки');
else {
  const rot = Number(v.tags?.rotate || v.side_data_list?.find((d) => d.rotation !== undefined)?.rotation || 0);
  let w = v.width, h = v.height;
  if (Math.abs(rot) === 90 || Math.abs(rot) === 270) [w, h] = [h, w];
  const ratio = w / h;
  if (Math.abs(ratio - 9 / 16) > 0.01) add('FAIL', 'aspect', `соотношение ${w}x${h} (${ratio.toFixed(3)}), нужно 9:16`);
  else if (w < 1080) add('NOTE', 'resolution', `${w}x${h}: ниже 1080x1920, на телефоне будет мягко`);
  else add('OK', 'resolution', `${w}x${h}`);

  const [num, den] = String(v.avg_frame_rate || v.r_frame_rate || '0/1').split('/').map(Number);
  const fps = den ? num / den : 0;
  if (fps < 23.5) add('FAIL', 'fps', `частота ${fps.toFixed(2)} к/с, нужно 24-60`);
  else if (fps > 60.5) add('NOTE', 'fps', `частота ${fps.toFixed(2)} к/с выше 60, платформа пережмёт`);
  else add('OK', 'fps', `${fps.toFixed(2)} к/с`);

  if (v.codec_name !== 'h264' && v.codec_name !== 'hevc') add('NOTE', 'vcodec', `кодек ${v.codec_name}, надёжнее H.264`);
  else add('OK', 'vcodec', v.codec_name);
  if (v.pix_fmt && v.pix_fmt !== 'yuv420p') add('NOTE', 'pix_fmt', `${v.pix_fmt}, для совместимости нужен yuv420p`);

  const vbr = Number(v.bit_rate || info.format.bit_rate || 0) / 1e6;
  if (vbr && vbr < 4) add('NOTE', 'bitrate', `битрейт ${vbr.toFixed(1)} Мбит/с: для 1080p лучше 8-15`);
}

// Длительность
if (duration <= 0) add('FAIL', 'duration', 'длительность не определена');
else if (duration > 180) add('FAIL', 'duration', `${duration.toFixed(1)} с: больше 3 минут, это уже не Shorts/Reels`);
else if (duration > maxSec) add('NOTE', 'duration', `${duration.toFixed(1)} с: длиннее цели ${maxSec} с из сценария`);
else add('OK', 'duration', `${duration.toFixed(1)} с`);

// Размер
if (sizeMb > 4096) add('FAIL', 'size', `${sizeMb.toFixed(0)} МБ: больше 4 ГБ`);
else add('OK', 'size', `${sizeMb.toFixed(1)} МБ`);

// Звук и громкость (EBU R128)
let loud = null;
if (!a) add('NOTE', 'audio', 'нет звуковой дорожки: для комедии почти всегда ошибка');
else {
  if (a.codec_name !== 'aac') add('NOTE', 'acodec', `аудио ${a.codec_name}, надёжнее AAC`);
  const r = run('ffmpeg', ['-hide_banner', '-nostats', '-i', file, '-map', '0:a:0', '-af', 'ebur128=peak=true', '-f', 'null', '-']);
  const tail = r.stderr.slice(r.stderr.lastIndexOf('Summary:'));
  const I = tail.match(/I:\s+(-?[\d.]+) LUFS/);
  const TP = tail.match(/Peak:\s+(-?[\d.]+) dBFS/);
  loud = { lufs: I ? Number(I[1]) : null, truePeak: TP ? Number(TP[1]) : null };
  if (loud.lufs === null) add('NOTE', 'loudness', 'громкость не измерена');
  else if (loud.lufs < -18 || loud.lufs > -11) add('FAIL', 'loudness', `интегральная громкость ${loud.lufs} LUFS, цель -14 (допуск -16…-12)`);
  else if (loud.lufs < -16 || loud.lufs > -12) add('NOTE', 'loudness', `${loud.lufs} LUFS, цель -14`);
  else add('OK', 'loudness', `${loud.lufs} LUFS`);
  if (loud.truePeak !== null && loud.truePeak > -1) add('NOTE', 'true_peak', `пик ${loud.truePeak} dBFS, лучше не выше -1`);
}

// Тишина в первые 0,5 с убивает крючок
if (a && duration > 1) {
  const r = run('ffmpeg', ['-hide_banner', '-nostats', '-t', '1.5', '-i', file, '-map', '0:a:0', '-af', 'silencedetect=noise=-45dB:d=0.5', '-f', 'null', '-']);
  const m = r.stderr.match(/silence_start:\s*(-?[\d.]+)/);
  if (m && Number(m[1]) < 0.2) add('NOTE', 'hook_audio', 'первые 0,5 с тишина: крючку нужен звук с первого кадра');
}

// Чёрный или статичный первый кадр
if (v && duration > 1) {
  const r = run('ffmpeg', ['-hide_banner', '-nostats', '-t', '1', '-i', file, '-vf', 'blackdetect=d=0.3:pix_th=0.10', '-an', '-f', 'null', '-']);
  if (/black_start:0(\.0+)?\b/.test(r.stderr)) add('FAIL', 'hook_video', 'ролик начинается с чёрного кадра');
}

const verdict = checks.some((c) => c.level === 'FAIL') ? 'FAIL' : checks.some((c) => c.level === 'NOTE') ? 'PASS_WITH_NOTES' : 'PASS';
const result = { file, verdict, duration: Number(duration.toFixed(2)), sizeMb: Number(sizeMb.toFixed(2)), loudness: loud, checks };

if (asJson) console.log(JSON.stringify(result, null, 2));
else {
  console.log(`Файл: ${file}`);
  for (const c of checks) console.log(`${c.level.padEnd(5)} ${c.id.padEnd(11)} ${c.msg}`);
  console.log(`ВЕРДИКТ: ${verdict}`);
}
process.exit(verdict === 'FAIL' ? 1 : 0);
