import { today } from './progress.js';
import { balance } from './shop.js';

export const frames = [
  ['classic','كلاسيك','#FFCE72',0], ['reef','مرجان','#56E8CF',15],
  ['iris','بنفسج','#C3A5FF',25], ['rose','ياقوت','#FF88A6',35],
];
const record = (db,g,u) => (((db.players ??= {})[g] ??= {})[u] ??= {});
function wallet(db,g,u) {
  balance(db,g,u,'general');
  return db.wallet[g][u];
}
export function claim(db,g,u,now = new Date()) {
  const p = record(db,g,u), day = today(now);
  if (p.day >= day) return { reward:0, streak:p.streak };
  p.streak = p.day === today(new Date(+now - 86400000)) ? p.streak + 1 : 1;
  p.best = Math.max(p.best ?? 0,p.streak);
  p.day = day;
  const reward = Math.min(7,p.streak + 1);
  wallet(db,g,u).general = balance(db,g,u,'general') + reward;
  return { reward, streak:p.streak };
}
export function equip(db,g,u,key) {
  const item = frames.find(f => f[0] === key);
  if (!item) return null;
  const p = record(db,g,u);
  const price = (p.owned ??= []).includes(key) ? 0 : item[3];
  if (balance(db,g,u,'general') < price) return null;
  if (price) {
    wallet(db,g,u).general -= price;
    p.owned.push(key);
  }
  p.frame = key;
  (p.style??={}).frame='off';
  return { name:item[1], price };
}
export function passport(db,g,u,now = new Date()) {
  const p = db.players?.[g]?.[u] ?? {};
  const games = Object.values(db.stats?.[g]?.users?.[u] ?? {});
  const wins = games.reduce((sum,v) => sum + v[1],0);
  const types=games.filter(([a,b])=>a||b).length;
  const badges = [
    ['الانطلاقة','فوز واحد',wins,1],
    ['المنافس','فوز',wins,10],
    ['المخضرم','فوز',wins,50],
    ['المستكشف','ألعاب مختلفة',games.filter(([a,b])=>a || b).length,5],
    ['المثابر','أيام متتالية',p.best ?? 0,7],
    ['النجم','نقطة خبرة',db.scores[g]?.[u] ?? 0,250],
    ['الرحّالة','ألعاب مختلفة',types,10],
    ['بطل الساحة','فوز',wins,100],
    ['الأسطورة','فوز',wins,250],
    ['الوفي','أيام متتالية',p.best??0,30],
    ['الموسوعي','ألعاب مختلفة',types,20],
    ['الألفية','نقطة خبرة',db.scores[g]?.[u]??0,1000],
  ];
  return { badges, unlocked:badges.filter(([, ,n,m])=>n>=m).length, wins,
    streak:p.day >= today(new Date(+now-86400000)) ? p.streak : 0,
    frame:frames.find(f=>f[0]===p.frame) ?? frames[0], owned:p.owned ?? [] };
}
