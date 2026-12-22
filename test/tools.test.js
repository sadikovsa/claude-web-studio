const { test } = require('node:test');
const assert = require('node:assert');
const { spawn, spawnSync } = require('node:child_process');
const http = require('node:http');
const path = require('node:path');

const tool = (name) => path.join(__dirname, '..', 'qa-tools', name);
const fixture = (name) => path.join(__dirname, 'fixtures', name);
const quickCheck = (name) => spawnSync(process.execPath, [tool('quick-check.js'), '--dir', fixture(name)], { encoding: 'utf8' });

test('quick-check passes a clean page', () => {
  const r = quickCheck('good');
  assert.strictEqual(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /RESULT: fail=0/);
});

test('quick-check reports each defect of a broken page', () => {
  const r = quickCheck('bad');
  assert.strictEqual(r.status, 1, r.stdout + r.stderr);
  for (const msg of [/нет lang/, /h1 на странице: 2/, /img без alt: 1/, /lorem ipsum/, /#nowhere/, /горизонтальный скролл/, /HTTP 404/]) assert.match(r.stdout, msg);
});

test('serve stays inside its folder and survives malformed URLs', async () => {
  const port = 8960;
  const child = spawn(process.execPath, [tool('serve.js'), fixture('good'), String(port)]);
  const get = (p) => new Promise((resolve, reject) => http.get({ host: '127.0.0.1', port, path: p }, (r) => { r.resume(); resolve(r.statusCode); }).on('error', reject));
  try {
    await new Promise((resolve) => child.stdout.once('data', resolve));
    assert.strictEqual(await get('/%'), 400);
    assert.strictEqual(await get('/%00'), 400);
    assert.strictEqual(await get('/..%2fbad/index.html'), 403);
    assert.strictEqual(await get('/'), 200);
  } finally {
    child.kill();
  }
});
