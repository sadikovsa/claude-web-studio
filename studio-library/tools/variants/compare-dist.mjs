#!/usr/bin/env node
/* Побайтовая регрессия сборок (урок L-039): сравнивает две папки сборки (эталон до правок и результат после) по SHA-256 каждого файла.
   Запуск: node compare-dist.mjs <эталон> <после> [--ignore .build.json,README.md]
   Выход: списки «отличаются», «только в эталоне», «только после»; код 1, если есть любое отличие вне --ignore.
   Эталон = нетронутая копия проекта до правок, собранная той же командой; сборка должна быть детерминирована (две подряд дают те же хэши). */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const args = process.argv.slice(2);
const at = args.indexOf('--ignore');
const ignore = at >= 0 ? args[at + 1].split(',') : [];
const [refDir, newDir] = args.filter((arg, i) => !arg.startsWith('--') && !(i > 0 && args[i - 1] === '--ignore'));
if (!refDir || !newDir) { console.error('нужны две папки: <эталон> <после>'); process.exit(2); }

const walk = (root, dir = root, out = new Map()) => {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) { walk(root, full, out); continue; }
    out.set(path.relative(root, full).split(path.sep).join('/'), crypto.createHash('sha256').update(fs.readFileSync(full)).digest('hex'));
  }
  return out;
};
const skipped = (file) => ignore.some((pattern) => file.endsWith(pattern));
const [a, b] = [walk(refDir), walk(newDir)];
const differ = [...a.keys()].filter((f) => b.has(f) && a.get(f) !== b.get(f) && !skipped(f));
const onlyRef = [...a.keys()].filter((f) => !b.has(f) && !skipped(f));
const onlyNew = [...b.keys()].filter((f) => !a.has(f) && !skipped(f));
const same = [...a.keys()].filter((f) => b.has(f) && a.get(f) === b.get(f)).length;
console.log(`файлов в эталоне ${a.size}, после ${b.size}, совпадают ${same}`);
for (const [title, list] of [['отличаются', differ], ['только в эталоне', onlyRef], ['только после', onlyNew]]) {
  if (list.length) { console.log(`\n${title} (${list.length}):\n  ${list.slice(0, 50).join('\n  ')}${list.length > 50 ? '\n  ...' : ''}`); }
}
const total = differ.length + onlyRef.length + onlyNew.length;
console.log(total ? `\nОтличий: ${total}` : '\nПобайтово одинаково');
process.exit(total ? 1 : 0);
