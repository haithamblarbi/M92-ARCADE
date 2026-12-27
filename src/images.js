// صور حقيقية من النت، وتنحفظ في مجلد images عشان ما تتحمل مرتين وتقدر تبدل أي صورة.
// الترتيب: الملف المحفوظ ← رابط مباشر ← صور قوقل (لو حطيت SERPER_API_KEY) ← ويكيبيديا
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { lookup } from 'node:dns/promises';
import { loadImage } from '@napi-rs/canvas';

const AGENT = { 'User-Agent': 'M92Arcade/1.0 (Discord game bot)' };
const MAX = 8e6;
export const fileFor = (kind, title) => `images/${kind}/${title.replace(/^https:\/\//, '').replace(/[\\/:*?"<>|]/g, '_').slice(0, 120)}.jpg`;

// الروابط جاية من نتائج بحث: https فقط، وما نوصل لعناوين الشبكة الداخلية
const PRIVATE = /^(0\.|10\.|127\.|169\.254\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|::1$|f[cd]|fe80|::ffff:)/i;
async function download(url, hops = 3) {
  const { protocol, hostname } = new URL(url);
  if (protocol !== 'https:' || PRIVATE.test((await lookup(hostname)).address)) return null;
  const res = await fetch(url, { headers: AGENT, redirect: 'manual', signal: AbortSignal.timeout(8000) });
  const next = res.status >= 300 && res.status < 400 && res.headers.get('location');
  if (next) return hops ? download(new URL(next, url).href, hops - 1) : null;
  if (!res.ok || Number(res.headers.get('content-length')) > MAX) return null;
  const chunks = [];
  let size = 0;
  for await (const chunk of res.body) {
    if ((size += chunk.length) > MAX) return null;
    chunks.push(chunk);
  }
  const data = Buffer.concat(chunks);
  if (/^\s*</.test(data.subarray(0, 100).toString())) return null; // svg أو صفحة ويب
  const image = await loadImage(data);
  return image.width >= 250 && image.height >= 200 ? data : null;
}

async function google(query) {
  const key = process.env.SERPER_API_KEY;
  if (!key) return [];
  const res = await fetch('https://google.serper.dev/images', { method: 'POST', signal: AbortSignal.timeout(8000),
    headers: { 'X-API-KEY': key, 'Content-Type': 'application/json' }, body: JSON.stringify({ q: query, num: 10 }) });
  if (!res.ok) { console.error('بحث الصور:', res.status); return []; }
  return ((await res.json()).images ?? []).filter(x => x.imageWidth >= 600).slice(0, 6).map(x => x.imageUrl);
}
async function wikipedia(title) {
  const res = await fetch(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}`, { headers: AGENT, signal: AbortSignal.timeout(8000) });
  if (!res.ok) return {};
  const info = await res.json(), small = info.thumbnail?.source, big = info.originalimage;
  return { coords: info.coordinates, urls: [big?.width > 960 && small?.replace(/\/\d+px-/, '/960px-'), big?.width <= 2400 && big.source, small].filter(Boolean) };
}
const first = async urls => {
  for (const url of urls) {
    const data = await download(url).catch(() => null);
    if (data) return data;
  }
  return null;
};

// kind: products أو landmarks. ترجع { data, coords } أو null
export async function photo(kind, title) {
  try {
    const file = fileFor(kind, title), meta = `${file}.json`;
    if (existsSync(file)) return { data: readFileSync(file), coords: existsSync(meta) ? JSON.parse(readFileSync(meta, 'utf8')) : undefined };
    const direct = title.startsWith('https://');
    const wiki = direct ? {} : await wikipedia(title).catch(() => ({}));
    let data = direct ? await first([title]) : null;
    data ??= await first(await google(kind === 'products' ? `${title} official product photo` : `${title} photo`).catch(() => []));
    data ??= await first(wiki.urls ?? []);
    if (!data) return null;
    mkdirSync(`images/${kind}`, { recursive: true });
    writeFileSync(file, data);
    if (wiki.coords) writeFileSync(meta, JSON.stringify(wiki.coords));
    return { data, coords: wiki.coords };
  } catch (error) { console.error('صورة:', title, error.message); return null; }
}
