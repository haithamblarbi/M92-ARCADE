import { scoped } from './scope.js';
// المستويات والمهمة اليومية ومتصدرين الأسبوع
export const need = level => 5 * level * (level - 1); // مجموع النقاط المطلوب للمستوى
export const levelOf = xp => { let l = 1; while (need(l + 1) <= xp) l++; return l; };
export const RANKS = scoped('RANKS', [[15, 'أسطورة'], [10, 'بطل'], [6, 'محترف'], [3, 'لاعب'], [1, 'مبتدئ']]);
export const rankOf = level => RANKS.find(([min]) => level >= min)[1];

export const today = (now = new Date()) => now.toISOString().slice(0, 10);
// الأسبوع يبدأ الأحد
export const week = (now = new Date()) => today(new Date(now.getTime() - now.getUTCDay() * 86_400_000));

// مجموعة مهام متنوعة: تطلع وحدة كل مرة، وإذا خلصت تطلع غيرها. game = لعبة محددة
export const TASKS = scoped('TASKS', [
  { type: 'play', goal: 3, reward: 5, text: 'شارك في 3 ألعاب جماعية' },
  { type: 'win', goal: 2, reward: 5, text: 'فز مرتين في أي لعبة' },
  { type: 'points', goal: 6, reward: 4, text: 'اجمع 6 نقاط' },
  { type: 'chat', goal: 20, reward: 4, text: 'تفاعل في الشات (20 رسالة)' },
  { type: 'play', game: 'mafia', goal: 1, reward: 4, text: 'العب جولة مافيا' },
  { type: 'play', game: 'roulette', goal: 2, reward: 4, text: 'العب روليت مرتين' },
  { type: 'play', game: 'price', goal: 1, reward: 4, text: 'خمن أسعار المنتجات في جولة' },
  { type: 'play', game: 'country', goal: 1, reward: 4, text: 'سافر في جولة خمن الدولة' },
  { type: 'play', game: 'connect4', goal: 1, reward: 4, text: 'العب توصيل' },
  { type: 'play', game: 'chairs', goal: 1, reward: 4, text: 'العب كراسي' },
  { type: 'win', game: 'flag', goal: 3, reward: 5, text: 'اعرف 3 أعلام قبل غيرك' },
  { type: 'win', game: 'fast', goal: 3, reward: 5, text: 'فز 3 مرات في أسرع' },
  { type: 'win', game: 'capital', goal: 2, reward: 4, text: 'اعرف عاصمتين قبل غيرك' },
  { type: 'win', game: 'math', goal: 2, reward: 4, text: 'حل مسألتين حساب قبل غيرك' },
  { type: 'win', game: 'xo', goal: 1, reward: 5, text: 'فز في إكس أو' },
  { type: 'chat', goal: 40, reward: 6, text: 'سولف مع الأعضاء (40 رسالة)' },
]);
export const CHALLENGES = scoped('CHALLENGES', [
  { type: 'play', goal: 15, reward: 20, text: 'شارك في 15 لعبة جماعية' },
  { type: 'win', goal: 8, reward: 25, text: 'فز 8 مرات' },
  { type: 'points', goal: 40, reward: 20, text: 'اجمع 40 نقطة' },
  { type: 'chat', goal: 150, reward: 15, text: 'تفاعل في الشات (150 رسالة)' },
  { type: 'play', game: 'mafia', goal: 4, reward: 18, text: 'العب مافيا 4 مرات' },
  { type: 'win', game: 'flag', goal: 10, reward: 18, text: 'اعرف 10 أعلام قبل غيرك' },
  { type: 'win', game: 'roulette', goal: 2, reward: 22, text: 'فز بالروليت مرتين' },
]);
// أعلى عدد مهام يخلصها العضو (عشان ما تنفتح النقاط بلا حد)
const LIMITS = { daily: 5, weekly: 3 };

export function missionState(db, guild, user, now = new Date()) {
  const state = (((db.missions ??= {})[guild] ??= {})[user] ??= {});
  if (state.day !== today(now)) Object.assign(state, { day: today(now), daily: {} });
  if (state.week !== week(now)) Object.assign(state, { week: week(now), weekly: {} });
  return state;
}
// مهمة عشوائية غير اللي قبلها، ومن الألعاب المشغلة
function pick(list, off, previous) {
  const all = list.map((_, n) => n).filter(n => !off.includes(list[n].game));
  const fresh = all.filter(n => n !== previous);
  const from = fresh.length ? fresh : all;
  return from[Math.floor(Math.random() * from.length)];
}
function slot(state, key, list, off) {
  const bucket = state[key].done === undefined ? (state[key] = { done: 0, n: 0 }) : state[key];
  if (!list[bucket.at] || off.includes(list[bucket.at].game)) Object.assign(bucket, { at: pick(list, off, bucket.at), n: 0 });
  return bucket;
}
// المهمة الحالية لليوم وللأسبوع
export function missions(db, guild, user, { off = [], now } = {}) {
  const state = missionState(db, guild, user, now);
  return Object.fromEntries([['daily', TASKS], ['weekly', CHALLENGES]].map(([key, list]) => {
    const b = slot(state, key, list, off), limit = LIMITS[key], task = b.done < limit ? list[b.at] : null;
    return [key, { task, n: b.n, done: b.done, limit }];
  }));
}
// ترجع المهام والتحديات اللي اكتملت الحين
export function advance(db, guild, user, type, amount = 1, { game, off = [], now } = {}) {
  const state = missionState(db, guild, user, now), finished = [];
  for (const [key, list] of [['daily', TASKS], ['weekly', CHALLENGES]]) {
    const b = slot(state, key, list, off), task = list[b.at];
    if (b.done >= LIMITS[key] || !task || task.type !== type || (task.game && task.game !== game)) continue;
    b.n = Math.min(task.goal, b.n + amount);
    if (b.n < task.goal) continue;
    b.done++;
    finished.push({ ...task, weekly: key === 'weekly', more: b.done < LIMITS[key] });
    Object.assign(b, { at: pick(list, off, b.at), n: 0 });
  }
  return finished;
}

export const month = (now = new Date()) => now.toISOString().slice(0, 7);
// الموسم شهري. أول ما يتغير الشهر يتسجل بطل الموسم اللي قبله
export function season(db, guild, now = new Date()) {
  const all = (db.season ??= {}), current = all[guild];
  if (current?.month !== month(now)) {
    const best = Object.entries(current?.scores ?? {}).sort((a, b) => b[1] - a[1])[0];
    if (best?.[1] > 0) (db.champions ??= {})[guild] = { month: current.month, user: best[0], points: best[1], announce: true };
    all[guild] = { month: month(now), scores: {} };
  }
  return all[guild].scores;
}

export function weekly(db, guild, now) {
  const key = week(now), all = (db.weekly ??= {});
  if (all[guild]?.week !== key) all[guild] = { week: key, scores: {} };
  return all[guild].scores;
}
