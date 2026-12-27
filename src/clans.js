// عضوية واحدة لكل لاعب، ونقاط الفريق تبقى للفريق عند خروج اللاعب. الدخول بموافقة القائد
export const MAX_MEMBERS = 10;
const WEEK = 7 * 86_400_000, DAY = 86_400_000;
const groupsOf = (db, g) => ((db.clans ??= {})[g] ??= []);
// العشائر القديمة ما لها قائد: أول عضو فيها
export const leaderOf = c => (c.members.includes(c.leader) ? c.leader : c.members[0]);
const same = (a, b) => a.toLowerCase() === b.toLowerCase();
export const led = (db, g, u) => groupsOf(db, g).find(c => c.members.includes(u) && leaderOf(c) === u);
export function pending(team, now = Date.now()) {
  for (const [id, at] of Object.entries(team.requests ?? {})) if (now - at > WEEK) delete team.requests[id];
  return Object.keys(team.requests ?? {});
}
const forget = (db, g, u) => { for (const c of groupsOf(db, g)) delete c.requests?.[u]; };

export function clan(db, g, u, action, name = '', { target: other = null, admin = false, now = Date.now() } = {}) {
  const groups = groupsOf(db, g);
  const mine = groups.find(c => c.members.includes(u));
  const found = groups.find(c => same(c.name, name));
  if (action === 'list') {
    const top = [...groups].sort((a, b) => b.wins - a.wins).slice(0, 10);
    return '## ترتيب العشائر\n' + (mine ? `عشيرتك **${mine.name}** • ${mine.members.length} أعضاء • ${mine.wins} فوز\nالقائد: <@${leaderOf(mine)}>\nالأعضاء: ${mine.members.map(id => `<@${id}>`).join(' ')}\n` : '') +
      (top.map((c, i) => `${i + 1}. **${c.name}**  •  ${c.wins} فوز`).join('\n') || 'ابدأ بإنشاء عشيرة عبر /clan');
  }
  if (action === 'delete') {
    if (!admin) return 'حذف العشائر للإدارة فقط.';
    if (!found) return 'ما فيه عشيرة بهذا الاسم.';
    groups.splice(groups.indexOf(found), 1);
    return `انحذفت عشيرة ${found.name}`;
  }
  if (action === 'leave') {
    if (!mine) return 'ما انضمّيت لعشيرة.';
    const wasLeader = leaderOf(mine) === u;
    mine.members = mine.members.filter(id => id !== u);
    if (!mine.members.length) groups.splice(groups.indexOf(mine), 1);
    else if (wasLeader) mine.leader = mine.members[0];
    return 'غادرت ' + mine.name + (wasLeader && mine.members.length ? `\nالقائد الجديد: <@${mine.leader}>` : '');
  }
  if (action === 'kick' || action === 'transfer') {
    if (!mine || leaderOf(mine) !== u) return 'هذا للقائد فقط.';
    if (!other || other === u || !mine.members.includes(other)) return 'اختر عضو من عشيرتك.';
    mine.leader = u;
    if (action === 'transfer') { mine.leader = other; return `القائد الجديد: <@${other}>`; }
    mine.members = mine.members.filter(id => id !== other);
    return `انطرد <@${other}> من ${mine.name}`;
  }
  if (mine) return 'أنت بالفعل في ' + mine.name;
  if (action === 'create') {
    if (!/^[\p{L}\p{N}]{2,16}$/u.test(name)) return 'الاسم من حرفين إلى 16 حرفًا أو رقمًا بدون مسافات.';
    if (found) return 'الاسم مستخدم.';
    groups.push({ name, members: [u], leader: u, wins: 0 });
    forget(db, g, u);
    return 'تأسست عشيرة ' + name;
  }
  if (action !== 'join' || !found) return 'اختر عشيرة موجودة من /clan';
  if (found.members.length >= MAX_MEMBERS) return 'العشيرة مكتملة.';
  if (now - (found.rejected?.[u] ?? 0) < DAY) return 'انرفض طلبك قريب، جرب بعد يوم.';
  const waiting = groups.find(c => pending(c, now).includes(u));
  if (waiting) return `عندك طلب معلق في ${waiting.name}.`;
  (found.requests ??= {})[u] = now;
  return { request: found };
}

// رد القائد على طلب. ترجع { ok, text, team }
export function decide(db, g, leader, applicant, accept, now = Date.now()) {
  const team = led(db, g, leader);
  if (!team || !pending(team, now).includes(applicant)) return { ok: false, text: 'الطلب انتهى أو ما عاد موجود.' };
  delete team.requests[applicant];
  if (!accept) { (team.rejected ??= {})[applicant] = now; return { ok: true, team, text: 'انرفض الطلب.' }; }
  if (groupsOf(db, g).some(c => c.members.includes(applicant))) return { ok: false, text: 'اللاعب دخل عشيرة ثانية.' };
  if (team.members.length >= MAX_MEMBERS) return { ok: false, text: 'العشيرة مكتملة.' };
  team.leader = leader;
  team.members.push(applicant);
  forget(db, g, applicant);
  return { ok: true, team, text: 'انقبل الطلب.' };
}

export function clanWin(db, g, winners) {
  for (const team of db.clans?.[g] ?? []) {
    if (team.members.some(id => winners.includes(id))) team.wins++;
  }
}
