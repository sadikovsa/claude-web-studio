#!/usr/bin/env node
// Проверка упаковки ролика (04-package.json) по лимитам YouTube и Instagram (research/platforms.md, 2026-11).
// Использование: node check-meta.mjs <04-package.json> [--profile <profile.json>] [--json]
// profile.json (необязательно): { "gameName": "MyGame", "gameNames": ["MyGame", "«Моя игра»"], "banned": ["слово", ...], "requireUtm": true }
// Код выхода: 0 PASS / PASS_WITH_NOTES, 1 FAIL, 2 ошибка запуска.

import { readFileSync, existsSync } from 'node:fs';

const args = process.argv.slice(2);
const pIdx = args.indexOf('--profile');
const file = args.find((a, i) => !a.startsWith('--') && !(pIdx >= 0 && i === pIdx + 1));
const profilePath = pIdx >= 0 ? args[pIdx + 1] : null;
const asJson = args.includes('--json');

if (!file || !existsSync(file)) {
  console.error('Использование: node check-meta.mjs <04-package.json> [--profile <profile.json>] [--json]');
  process.exit(2);
}
let pkg, profile = {};
try {
  pkg = JSON.parse(readFileSync(file, 'utf8').replace(/^﻿/, ''));
  if (profilePath) profile = JSON.parse(readFileSync(profilePath, 'utf8').replace(/^﻿/, ''));
} catch (e) {
  console.error(`Не читается JSON: ${e.message}`);
  process.exit(2);
}

const checks = [];
const add = (level, id, msg) => checks.push({ level, id, msg });
const hashtagsIn = (s = '') => (s.match(/(^|\s)#[\p{L}\p{N}_]+/gu) || []).map((h) => h.trim());
const urls = (s = '') => s.match(/https?:\/\/\S+/g) || [];
const gameNames = [...(profile.gameNames || []), profile.gameName, pkg.gameName].filter(Boolean);
const gameName = gameNames[0] || 'игра';
const hasGameName = (s = '') => gameNames.some((n) => s.toLowerCase().includes(n.toLowerCase()));
// Запреты по границам слов; «слово*» = любые формы (россия*, украин*), иначе точное слово или фраза.
const banned = (profile.banned || []).map((w) => w.toLowerCase().trim()).filter(Boolean);
const esc = (x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const bannedRe = banned.map((w) => [w, new RegExp(`(^|[^\\p{L}\\p{N}])${esc(w.replace(/\*$/, ''))}${w.endsWith('*') ? '' : '(?=$|[^\\p{L}\\p{N}])'}`, 'u')]);
const findBanned = (s = '') => bannedRe.filter(([, re]) => re.test(s.toLowerCase())).map(([w]) => w);
const isBool = (x) => typeof x === 'boolean';

function checkLinks(where, text) {
  for (const u of urls(text)) {
    if (/store\.steampowered\.com/.test(u) && !/utm_(source|campaign)=/.test(u)) {
      add(profile.requireUtm === false ? 'NOTE' : 'FAIL', `${where}.utm`, `ссылка на Steam без utm_source/utm_campaign: ${u}`);
    }
  }
}

// YouTube
const yt = pkg.youtube;
if (!yt) add('NOTE', 'youtube', 'блока youtube нет (ролик не идёт на YouTube?)');
else {
  const t = yt.title || '';
  if (!t.trim()) add('FAIL', 'yt.title', 'пустое название');
  else if ([...t].length > 100) add('FAIL', 'yt.title', `название ${[...t].length} символов, предел 100`);
  else if ([...t].length > 70) add('NOTE', 'yt.title', `название ${[...t].length} символов: в ленте обрежется, суть в первые ~40`);
  else add('OK', 'yt.title', `${[...t].length} символов`);
  if (/[<>]/.test(t)) add('FAIL', 'yt.title', 'символы < и > запрещены в названии');

  const d = yt.description || '';
  const dBytes = Buffer.byteLength(d, 'utf8');
  if (dBytes > 5000) add('FAIL', 'yt.description', `описание ${dBytes} байт, предел 5000`);
  else add('OK', 'yt.description', `${dBytes} байт`);
  if (/[<>]/.test(d)) add('FAIL', 'yt.description', 'символы < и > запрещены в описании');

  const tagsLen = (yt.tags || []).reduce((n, x) => n + [...x].length + (x.includes(' ') ? 2 : 0), 0) + Math.max(0, (yt.tags || []).length - 1);
  if (tagsLen > 500) add('FAIL', 'yt.tags', `теги ${tagsLen} символов, предел 500`);
  else add('OK', 'yt.tags', `${(yt.tags || []).length} тегов, ${tagsLen} символов (роль в поиске минимальная)`);

  const ytHash = [...hashtagsIn(t), ...hashtagsIn(d)];
  if (ytHash.length > 60) add('FAIL', 'yt.hashtags', `${ytHash.length} хэштегов: больше 60 игнорируются все`);
  else if (ytHash.length > 5) add('NOTE', 'yt.hashtags', `${ytHash.length} хэштегов: над названием видны 3, лучше 3–5 точных`);
  else add('OK', 'yt.hashtags', `${ytHash.length}`);

  if (!['private', 'unlisted', 'public'].includes(yt.privacyStatus)) add('FAIL', 'yt.privacyStatus', 'privacyStatus не задан явно: без него API публикует как public');
  else add('OK', 'yt.privacyStatus', yt.privacyStatus);
  if (yt.publishAt && yt.privacyStatus !== 'private') add('FAIL', 'yt.publishAt', 'для отложенной публикации privacyStatus должен быть private');
  if (!isBool(yt.containsSyntheticMedia)) add('FAIL', 'yt.containsSyntheticMedia', 'флаг ИИ-контента не задан (true/false)');
  if (!isBool(yt.hasPaidProductPlacement)) add('FAIL', 'yt.hasPaidProductPlacement', 'не задан явно (с 16.11.2026 обязателен)');
  if (!isBool(yt.selfDeclaredMadeForKids)) add('FAIL', 'yt.madeForKids', 'selfDeclaredMadeForKids не задан');
  if (yt.categoryId !== undefined && String(yt.categoryId) !== '20') add('NOTE', 'yt.categoryId', `категория ${yt.categoryId}, для игры обычно 20 (Gaming)`);
  if (!hasGameName(t + ' ' + d)) add('NOTE', 'yt.gameName', `название игры (${gameNames.join(' / ')}) не встречается ни в названии, ни в описании`);
  if (!yt.pinnedComment) add('NOTE', 'yt.pinnedComment', 'нет закреплённого комментария (вопрос зрителю или CTA)');
  checkLinks('yt', d);
  const b = findBanned(t + ' ' + d + ' ' + (yt.pinnedComment || ''));
  if (b.length) add('FAIL', 'yt.banned', `запрещённые слова профиля: ${b.join(', ')}`);
}

// Instagram
const ig = pkg.instagram;
if (!ig) add('NOTE', 'instagram', 'блока instagram нет (ролик не идёт в Instagram?)');
else {
  const c = ig.caption || '';
  if (!c.trim()) add('FAIL', 'ig.caption', 'пустая подпись');
  else if ([...c].length > 2200) add('FAIL', 'ig.caption', `подпись ${[...c].length} символов, предел 2200`);
  else add('OK', 'ig.caption', `${[...c].length} символов`);
  const firstLine = c.split('\n')[0] || '';
  if ([...firstLine].length > 125) add('NOTE', 'ig.caption', 'первая строка длиннее ~125 символов: свернётся до «ещё»');
  const h = hashtagsIn(c);
  if (h.length > 5) add('FAIL', 'ig.hashtags', `${h.length} хэштегов: с 19.12.2025 предел 5`);
  else add('OK', 'ig.hashtags', `${h.length}`);
  const generic = h.filter((x) => /^#(reels|explore|fyp|foryou|viral|reelsinstagram)$/i.test(x));
  if (generic.length) add('NOTE', 'ig.hashtags', `общие хэштеги без пользы: ${generic.join(' ')}`);
  const mentions = (c.match(/(^|\s)@[\w.]+/g) || []).length;
  if (mentions > 20) add('FAIL', 'ig.mentions', `${mentions} упоминаний, предел 20`);
  if ((ig.collaborators || []).length > 3) add('FAIL', 'ig.collaborators', 'больше 3 соавторов');
  if (!isBool(ig.isAiGenerated)) add('FAIL', 'ig.isAiGenerated', 'флаг ИИ-контента не задан (true/false)');
  if (!hasGameName(c)) add('NOTE', 'ig.gameName', `названия игры (${gameNames.join(' / ')}) нет в подписи: Reels ищут по ключевым словам`);
  if (urls(c).length) add('NOTE', 'ig.links', 'ссылки в подписи Reels не кликабельны: ссылка в био, в подписи «ссылка в профиле»');
  const b = findBanned(c + ' ' + (ig.coverText || ''));
  if (b.length) add('FAIL', 'ig.banned', `запрещённые слова профиля: ${b.join(', ')}`);
}

if (pkg.youtube && pkg.instagram && pkg.youtube.containsSyntheticMedia !== pkg.instagram.isAiGenerated) {
  add('NOTE', 'ai.flags', 'флаги ИИ на YouTube и в Instagram различаются: проверь, что это осознанно');
}

const verdict = checks.some((c) => c.level === 'FAIL') ? 'FAIL' : checks.some((c) => c.level === 'NOTE') ? 'PASS_WITH_NOTES' : 'PASS';
if (asJson) console.log(JSON.stringify({ file, verdict, checks }, null, 2));
else {
  for (const c of checks) console.log(`${c.level.padEnd(5)} ${c.id.padEnd(26)} ${c.msg}`);
  console.log(`ВЕРДИКТ: ${verdict}`);
}
process.exit(verdict === 'FAIL' ? 1 : 0);
