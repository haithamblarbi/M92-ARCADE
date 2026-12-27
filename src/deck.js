// منع التكرار: ما يرجع العنصر لين تخلص القائمة كلها (لكل سيرفر)
import { guildId } from './scope.js';

export function makeDeck(db, save) {
  return (name, list) => {
    const all = ((db.seen ??= {})[guildId() ?? '-'] ??= {});
    const key = x => String(Array.isArray(x) ? x[0] : x);
    const seen = new Set(all[name]);
    let fresh = [...list].filter(x => !seen.has(key(x)));
    if (!fresh.length) { seen.clear(); fresh = [...list]; }
    const item = fresh[Math.floor(Math.random() * fresh.length)];
    seen.add(key(item));
    all[name] = [...seen];
    save();
    return item;
  };
}
