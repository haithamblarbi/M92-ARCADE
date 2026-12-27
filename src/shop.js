import { scoped } from './scope.js';
// المتجر: كل لعبة لها نقاطها وخصائصها. الأسعار تنعدل من هنا
const item = (game, name, desc, price, icon, auto = false) => ({ game, name, desc, price, icon, auto });
export const ITEMS = scoped('ITEMS', {
  r_shield: item('roulette', 'درع', 'يحميك من الطرد مرة', 12, 'r_shield', true),
  r_pass: item('roulette', 'تمرير', 'بدورك تعيد تدوير العجلة', 8, 'r_pass'),
  r_double: item('roulette', 'ضربة مزدوجة', 'بدورك تطرد لاعبين', 15, 'r_double'),
  c_shield: item('chairs', 'درع الأحمر', 'الزر الأحمر ما يطلعك', 8, 'c_shield', true),
  c_life: item('chairs', 'فرصة ثانية', 'تبقى لو ما لقيت كرسي', 14, 'c_life', true),
  x_life: item('xo', 'إعادة المباراة', 'إذا خسرت تنعاد المباراة', 12, 'x_life', true),
  h_shield: item('hide', 'درع', 'يحميك لو انكشف مكانك', 12, 'h_shield', true),
  h_move: item('hide', 'انتقال', 'بدورك تغير مخبأك', 10, 'h_move'),
  m_shield: item('mines', 'درع', 'يحميك من لغم واحد', 12, 'm_shield', true),
  m_radar: item('mines', 'كاشف', 'بدورك يوريك مكان لغم', 10, 'm_radar'),
  f_shield: item('mafia', 'حصانة', 'تنقذك من طرد التصويت', 14, 'f_shield', true),
  s_hint: item('spy', 'تلميح', 'إذا انكشفت تقل خيارات التخمين', 10, 's_hint', true),
  q_half: item('race', 'حذف إجابتين', 'يوريك إجابتين خاطئة', 8, 'q_half'),
  q_boost: item('race', 'دفعة', 'إجابتك الصحيحة تزيد خطوة', 10, 'q_boost'),
});
export const itemsOf = game => Object.entries(ITEMS).filter(([, x]) => !x.off && (!game || x.game === game));

// نقاط الفوز: الجماعية حسب عدد اللاعبين، والفردية نقطة وحدة
export const REWARD = scoped('REWARD', { min: 2, per: 2, solo: 1 });
export const reward = players => (players ? Math.max(REWARD.min, Math.floor(players / REWARD.per)) : REWARD.solo);

const slot = (db, table, guild, user) => (((db[table] ??= {})[guild] ??= {})[user] ??= {});
// الروليت له رصيده، وكل الألعاب الثانية رصيد واحد مشترك
export const pool = game => (game === 'roulette' || game === 'rroulette' ? 'roulette' : 'general');
export const balance = (db, guild, user, game) => slot(db, 'wallet', guild, user)[pool(game)] ?? 0;
export const owned = (db, guild, user, key) => slot(db, 'bag', guild, user)[key] ?? 0;
export function earn(db, guild, users, game, points) {
  for (const user of users) {
    const wallet = slot(db, 'wallet', guild, user), key = pool(game);
    wallet[key] = (wallet[key] ?? 0) + points;
    const earned = slot(db, 'earned', guild, user); // للمتصدرين وما ينقص بالشراء
    earned[game] = (earned[game] ?? 0) + points;
  }
}
// data.json القديم كان فيه رصيد لكل لعبة، نجمعها بدون ما يضيع شي
export function migrate(db) {
  for (const users of Object.values(db.wallet ?? {})) for (const wallet of Object.values(users)) {
    for (const [game, points] of Object.entries(wallet)) {
      if (pool(game) === game) continue;
      wallet.general = (wallet.general ?? 0) + points;
      delete wallet[game];
    }
  }
  return db;
}
export function buy(db, guild, user, key) {
  const { game, price, off } = ITEMS[key];
  if (off || balance(db, guild, user, game) < price) return false;
  slot(db, 'wallet', guild, user)[pool(game)] -= price;
  slot(db, 'bag', guild, user)[key] = owned(db, guild, user, key) + 1;
  return true;
}
// تحويل رصيد بين عضوين، ما يأثر على المتصدرين
export function transfer(db, guild, from, to, game, amount) {
  if (!Number.isInteger(amount) || amount <= 0 || from === to || balance(db, guild, from, game) < amount) return false;
  const key = pool(game), target = slot(db, 'wallet', guild, to);
  slot(db, 'wallet', guild, from)[key] -= amount;
  target[key] = (target[key] ?? 0) + amount;
  return true;
}
export function take(db, guild, user, key) {
  if (!owned(db, guild, user, key)) return false;
  slot(db, 'bag', guild, user)[key]--;
  return true;
}
