// npm run images : ينزل كل صور المنتجات والمعالم ويسوي صفحة images/review.html تراجعها
import { mkdirSync, writeFileSync } from 'node:fs';
import './config.js';
import { DEFAULTS } from './scope.js';
import { fileFor, photo } from './images.js';

const items = [...DEFAULTS.PRODUCTS.map(([name, price, page]) => ['products', page, `${name} — $${price}`]),
  ...DEFAULTS.LANDMARKS.map(([country, page]) => ['landmarks', page, `${page} — ${country}`])];
const cards = [], missing = [];
mkdirSync('images', { recursive: true });
for (const [n, [kind, page, label]] of items.entries()) {
  const ok = await photo(kind, page);
  console.log(`${n + 1}/${items.length} ${ok ? '✓' : '✗'} ${page}`);
  if (!ok) { missing.push(fileFor(kind, page)); continue; }
  const src = fileFor(kind, page).slice('images/'.length).split('/').map(encodeURIComponent).join('/');
  const text = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  cards.push(`<figure><img src="${src}" loading="lazy"><figcaption>${text(label)}<br><small dir="ltr">${text(fileFor(kind, page))}</small></figcaption></figure>`);
}
writeFileSync('images/review.html', `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><body dir="rtl" style="font-family:sans-serif;display:flex;flex-wrap:wrap;gap:12px"><style>figure{margin:0;width:260px}img{width:260px;height:200px;object-fit:contain;background:#eee}</style>${cards.join('')}`);
console.log(`\nنزلت ${cards.length} صورة. افتح images/review.html وراجعها.`);
if (missing.length) console.log(`ما لقيت ${missing.length}، حط صورها بهالأسماء:\n${missing.join('\n')}`);
