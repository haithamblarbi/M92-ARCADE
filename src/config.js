// كل اللي يتغير من البانل ينحفظ في db.configs[السيرفر] ويتطبق فوق القيم الأصلية بدون إعادة تشغيل
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { loadImage } from '@napi-rs/canvas';
import './art.js';
import { DEFAULTS, setBuilder, setView } from './scope.js';
import { CAPITALS, FLAGS, COMPANIES, CUT, PLURALS, QUESTIONS, TRANSLATIONS, TYPOS, WORDS } from './data.js';
import { ANIMALS, BLUFF, FACTS, WORDLE, WYR, YEARS, LANDMARKS, NAMES, OBJECTS, PLACES, PLANTS, PRODUCTS } from './partydata.js';
import './shop.js';
import './progress.js';
import './many.js';
import './more.js';

// ملاك البوت: صلاحية دائمة في كل السيرفرات
export const OWNERS = (process.env.BOT_OWNERS ?? '1239601830611386413').split(',').map(id => id.trim()).filter(Boolean);
export const LISTS = { words: WORDS, capitals: CAPITALS, flags: FLAGS, typos: TYPOS, questions: QUESTIONS,
  plurals: PLURALS, companies: COMPANIES, translations: TRANSLATIONS, cut: CUT,
  names: NAMES, animals: ANIMALS, plants: PLANTS, objects: OBJECTS, places: PLACES, products: PRODUCTS, landmarks: LANDMARKS, bluff: BLUFF, facts: FACTS, years: YEARS, wyr: WYR, wordle: WORDLE };

const LIST_KEYS = { words: 'WORDS', capitals: 'CAPITALS', flags: 'FLAGS', typos: 'TYPOS', questions: 'QUESTIONS',
  plurals: 'PLURALS', companies: 'COMPANIES', translations: 'TRANSLATIONS', cut: 'CUT', names: 'NAMES', animals: 'ANIMALS',
  plants: 'PLANTS', objects: 'OBJECTS', places: 'PLACES', products: 'PRODUCTS', landmarks: 'LANDMARKS', bluff: 'BLUFF', facts: 'FACTS', years: 'YEARS', wyr: 'WYR', wordle: 'WORDLE' };

const pictures = new Map(); // guildId -> { name: image }
const settings = new Map(); // guildId -> cfg

// يبني نسخة كاملة للسيرفر: الأصلي + تعديلاته
function build(id) {
  const cfg = settings.get(id) ?? {}, view = {};
  for (const [key, value] of Object.entries(DEFAULTS)) if (key !== 'IMAGES' && key !== 'BG') view[key] = structuredClone(value);
  Object.assign(view.C, cfg.theme);
  Object.assign(view.TILE, cfg.tile);
  for (const [key, item] of Object.entries(view.ITEMS)) Object.assign(item, cfg.items?.[key], { off: Boolean(cfg.itemsOff?.includes(key)) });
  for (const [name, key] of Object.entries(LIST_KEYS)) if (cfg.lists?.[name]) view[key] = structuredClone(cfg.lists[name]);
  if (cfg.spy) view.SPY = structuredClone(cfg.spy);
  Object.assign(view.REWARD, cfg.reward);
  if (cfg.tasks) view.TASKS = structuredClone(cfg.tasks);
  if (cfg.challenges) view.CHALLENGES = structuredClone(cfg.challenges);
  if (cfg.ranks) view.RANKS = structuredClone(cfg.ranks);
  const { bg = null, ...images } = pictures.get(id) ?? {};
  view.BG = { image: bg };
  view.IMAGES = images;
  return view;
}
setBuilder(build);

export function apply(id, cfg) {
  settings.set(id, cfg);
  setView(id, build(id));
}

// الصور: خلفية البطاقات (bg) وشخصية كل لعبة، لكل سيرفر مجلد
const dir = id => `assets/${id}`;
const file = (id, name) => `${dir(id)}/${name}.img`;
const put = (id, name, image) => pictures.set(id, { ...pictures.get(id), [name]: image });
export async function loadImages(id, names) {
  for (const name of names) if (existsSync(file(id, name))) put(id, name, await loadImage(readFileSync(file(id, name))).catch(() => null));
}
// رابط فاضي = حذف الصورة. نقبل روابط ديسكورد فقط
export async function setImage(id, name, url) {
  if (!url) { rmSync(file(id, name), { force: true }); return put(id, name, null); }
  const { protocol, hostname } = new URL(url);
  if (protocol !== 'https:' || !['cdn.discordapp.com', 'media.discordapp.net'].includes(hostname)) throw new Error('الرابط لازم يكون من ديسكورد');
  const res = await fetch(url, { signal: AbortSignal.timeout(8000), redirect: 'error' });
  if (!res.ok || Number(res.headers.get('content-length')) > 8e6) throw new Error('ما قدرت أحمل الصورة أو حجمها كبير');
  const data = Buffer.from(await res.arrayBuffer());
  const image = await loadImage(data);
  mkdirSync(dir(id), { recursive: true });
  writeFileSync(file(id, name), data);
  put(id, name, image);
}

// ينقل البيانات القديمة (إعدادات مشتركة) إلى إعدادات منفصلة لكل سيرفر معروف
export function migrateGuilds(db) {
  if (db.version >= 2) return false;
  const ids = new Set(['scores', 'settings', 'wallet', 'bag', 'earned'].flatMap(table => Object.keys(db[table] ?? {})));
  const { status, ...old } = db.config ?? {};
  const admins = Array.isArray(db.admins) ? db.admins : null;
  // بدون أي سيرفر معروف ما نقدر ننقل، فنترك القديم زي ما هو
  if (!ids.size && (Object.keys(old).length || admins?.length)) return false;
  db.configs ??= {};
  if (admins) db.admins = {};
  for (const id of ids) {
    db.configs[id] ??= structuredClone(old);
    if (admins) db.admins[id] = [...admins];
    if (!existsSync('assets')) continue;
    for (const name of readdirSync('assets').filter(n => n.endsWith('.img'))) {
      mkdirSync(dir(id), { recursive: true });
      cpSync(`assets/${name}`, `${dir(id)}/${name}`);
    }
  }
  if (status) db.status = status;
  delete db.config;
  db.version = 2;
  return true;
}
