// عزل السيرفرات: كل حدث يشتغل داخل "سياق" سيرفره، والقيم المشتركة (ألوان، قوائم، أسعار...) تقرأ نسخة هالسيرفر
import { AsyncLocalStorage } from 'node:async_hooks';

const store = new AsyncLocalStorage();
const views = new Map(); // guildId -> { key: value }
export const DEFAULTS = {}; // القيم الأصلية، ما تتعدل
let build = () => structuredClone(DEFAULTS);

export const guildId = () => store.getStore();
export const inGuild = (id, fn) => store.run(id, fn);
export const setBuilder = fn => { build = fn; };
export const setView = (id, value) => views.set(id, value);
const viewOf = id => views.get(id) ?? views.set(id, build(id)).get(id);

export function scoped(key, value) {
  DEFAULTS[key] = value;
  const list = Array.isArray(value);
  const current = () => (store.getStore() ? viewOf(store.getStore())[key] : DEFAULTS[key]);
  return new Proxy(list ? [] : {}, {
    get: (_, p) => Reflect.get(current(), p),
    set: (_, p, v) => Reflect.set(current(), p, v),
    has: (_, p) => Reflect.has(current(), p),
    deleteProperty: (_, p) => Reflect.deleteProperty(current(), p),
    defineProperty: (_, p, d) => Reflect.defineProperty(current(), p, d),
    ownKeys: () => Reflect.ownKeys(current()),
    getOwnPropertyDescriptor: (_, p) => {
      const d = Reflect.getOwnPropertyDescriptor(current(), p);
      if (d && !(list && p === 'length')) d.configurable = true;
      return d;
    },
  });
}
