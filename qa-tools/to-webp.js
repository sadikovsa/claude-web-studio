// PNG -> WebP через Chrome (нет cwebp/magick): node to-webp.js <in.png> <out.webp> [quality 0..1]
const launch = require('./launch');
const { pathToFileURL } = require('url');
const fs = require('fs');
(async () => {
  const [inp, out, q, tw] = [process.argv[2], process.argv[3], Number(process.argv[4] || 0.82), Number(process.argv[5] || 0)];
  const b = await launch();
  const p = await b.newPage();
  await p.goto(pathToFileURL(inp).href);
  const b64 = await p.evaluate(async ([quality, tw]) => {
    const i = document.querySelector('img'); await i.decode();
    const k = tw ? tw / i.naturalWidth : 1; const c = document.createElement('canvas'); c.width = Math.round(i.naturalWidth * k); c.height = Math.round(i.naturalHeight * k);
    c.getContext('2d').drawImage(i, 0, 0, c.width, c.height);
    const blob = await new Promise(r => c.toBlob(r, 'image/webp', quality));
    const buf = new Uint8Array(await blob.arrayBuffer()); let s = ''; for (let k = 0; k < buf.length; k += 0x8000) s += String.fromCharCode.apply(null, buf.subarray(k, k + 0x8000)); return btoa(s);
  }, [q, tw]);
  fs.writeFileSync(out, Buffer.from(b64, 'base64'));
  console.log(out, fs.statSync(out).size, 'bytes');
  await b.close();
})();
