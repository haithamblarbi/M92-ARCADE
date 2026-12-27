import { clanWin } from "./clans.js";
// الإحصائيات: لكل سيرفر عدد مرات تشغيل كل لعبة، ولكل عضو [لعب، فوز، طرد لعدم اللعب]
const guildStats = (db, guild) => ((db.stats ??= {})[guild] ??= { since: new Date().toISOString().slice(0, 10), games: {}, users: {} });
// سجل يومي (سنة) عشان الفلترة بالمدة
const day = (ago = 0, now=Date.now()) => new Date(+now - ago * 86_400_000).toISOString().slice(0, 10);
function today(db, guild) {
  const days = (guildStats(db, guild).days ??= {});
  for (const key of Object.keys(days)) if (key < day(364)) delete days[key];
  return (days[day()] ??= { games: {}, users: {} });
}
const PLAYED = 0, WIN = 1, IDLE = 2;
const bump = (slot, db, guild, game, ids) => {
  for (const { users } of [guildStats(db, guild), today(db, guild)])
    for (const id of ids) ((users[id] ??= {})[game] ??= [0, 0, 0])[slot]++;
};
export const played = (db, guild, game, ids) => bump(PLAYED, db, guild, game, ids);
export const won = (db, guild, game, ids) => { bump(WIN, db, guild, game, ids); clanWin(db,guild,ids); };
export const wentIdle = (db, guild, game, ids) => bump(IDLE, db, guild, game, ids);
// لا نضيف البطولة نفسها فوق أسئلتها، ولا نحسب أسئلة الدردشة مباريات.
export const isRound = key => !['cut','wyr','cup'].includes(key);
export function ran(db, guild, game, channel) {
  const s=guildStats(db,guild), d=today(db,guild);
  for (const row of [s,d]) {
    row.games[game]=(row.games[game]??0)+1;
    if (!isRound(game)) continue;
    if (channel) {
      const channels=row.channels??={};
      channels[channel]=(channels[channel]??0)+1;
    }
    const hour=new Date().getUTCHours();
    const hours=row.hours??=Array(24).fill(0);
    hours[hour]++;
  }
  if(isRound(game)) s.detailSince??=day();
}

// ألعاب السرعة ما فيها دخول، فلها فوز بدون "لعب" وما تدخل في نسبة الفوز
const openGames = new Set('fast split join reverse order fix math capital flag plural singular company translate wordle'.split(' '));
function totals(games) {
  const t = { played: 0, wins: 0, fast: 0, idle: 0 };
  for (const [key,[p,w,k]] of Object.entries(games)) {
    t.played += p; t.idle += k;
    if (openGames.has(key)) t.fast += w; else t.wins += w;
  }
  return t;
}
const percent = (part, all) => (all ? Math.round((part / all) * 100) : 0);

// يجمع أيام المدة المطلوبة. days = 0 يعني كل المدة
function range(s, days, offset=0, now=Date.now()) {
  if (!days) return s;
  const out = { games: {}, users: {} }, from = day(days - 1 + offset,now), to=day(offset,now);
  for (const [date, d] of Object.entries(s.days ?? {})) {
    if (date < from || date > to) continue;
    for (const [key, n] of Object.entries(d.games)) out.games[key] = (out.games[key] ?? 0) + n;
    for (const [id, games] of Object.entries(d.users)) for (const [key, values] of Object.entries(games)) {
      const sum = ((out.users[id] ??= {})[key] ??= [0, 0, 0]);
      values.forEach((v, k) => { sum[k] += v; });
    }
  }
  return out;
}

export function report(db, guild, { days = 0, member = null, types, nameOf, offset=0 }) {
  const s = guildStats(db, guild), data = range(s, days,offset);
  const top = rows => rows.filter(r => r.value > 0).sort((a, b) => b.value - a.value).slice(0, 5);
  const since = days ? [day(days-1+offset), Object.keys(s.days ?? {}).sort()[0]??day()].sort().at(-1) : s.since;
  if (member) {
    const games = data.users[member] ?? {}, t = totals(games);
    const by = value => top(Object.entries(games).map(([key, v]) => ({ label: nameOf(key), value: value(v) })));
    const all = { mine: ['أكثر ألعابه', by(v => v[0])], mywins: ['فوزه بكل لعبة', by(v => v[1])], myidle: ['طرده لعدم اللعب', by(v => v[2])] };
    return { since, tiles: [['ألعاب جماعية', t.played], ['فوز', t.wins + t.fast], ['نسبة الفوز',t.played && t.wins<=t.played ? `${percent(t.wins, t.played)}%` : '—'], ['طرد', t.idle]],
      sections: types.filter(k => all[k]).map(k => ({ title: all[k][0], rows: all[k][1] })) };
  }
  const users = Object.entries(data.users).map(([id, games]) => ({ id, ...totals(games) }));
  const people = value => top(users.map(u => ({ user: u.id, value: value(u) })));
  const all = {
    games: ['أكثر الألعاب', () => top(Object.entries(data.games).filter(([key])=>isRound(key)).map(([key, n]) => ({ label: nameOf(key), value: n })))],
    players: ['الأكثر لعباً', () => people(u => u.played)],
    winners: ['الأكثر فوزاً', () => people(u => u.wins + u.fast)],
    idle: ['الأكثر طرداً لعدم اللعب', () => people(u => u.idle)],
  };
  return { since, tiles: [['ألعاب انلعبت', rounds(data.games)], ['لاعبين', users.length], ['طرد', users.reduce((a, u) => a + u.idle, 0)]],
    sections: types.filter(k => all[k]).map(k => ({ title: all[k][0], rows: all[k][1]() })) };
}

export function userStats(db, guild, user, nameOf) {
  const s = guildStats(db, guild), games = s.users[user] ?? {}, t = totals(games);
  const top = Object.entries(games).sort((a, b) => b[1][0] - a[1][0] || b[1][1] - a[1][1]).slice(0, 5)
    .map(([key, [p, w]]) => `${nameOf(key)}: ${p ? `لعب ${p}، ` : ''}فوز ${w}`);
  return [`**إحصائيات <@${user}>**`,
    `ألعاب جماعية: ${t.played} | فوز: ${t.wins} (${percent(t.wins, t.played)}%)`,
    `فوز في ألعاب السرعة: ${t.fast}`,
    `طرد لعدم اللعب: ${t.idle}`,
    ...(top.length ? ['', '**أكثر ألعابه**', ...top] : []),
    `-# محسوبة من ${s.since}`].join('\n');
}

export function serverStats(db, guild, nameOf) {
  const s = guildStats(db, guild);
  const users = Object.entries(s.users).map(([id, games]) => ({ id, ...totals(games) }));
  const best = (title, value) => {
    const list = users.map(u => [u.id, value(u)]).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]).slice(0, 5);
    return list.length ? ['', `**${title}**`, ...list.map(([id, n], k) => `${k + 1}. <@${id}>: ${n}`)] : [];
  };
  const games = Object.entries(s.games).filter(([k])=>isRound(k)).sort((a, b) => b[1] - a[1]);
  return ['**إحصائيات السيرفر**',
    `الألعاب اللي انلعبت: ${games.reduce((sum, [, n]) => sum + n, 0)} | اللاعبين: ${users.length}`,
    ...(games.length ? ['', '**أكثر الألعاب**', ...games.slice(0, 5).map(([key, n]) => `${nameOf(key)}: ${n}`)] : []),
    ...best('الأكثر لعباً', u => u.played),
    ...best('الأكثر فوزاً', u => u.wins + u.fast),
    ...best('الأكثر طرداً لعدم اللعب', u => u.idle),
    `-# محسوبة من ${s.since}`].join('\n');
}

const entries = obj => Object.entries(obj??{}).filter(([,n])=>n>0).sort((a,b)=>b[1]-a[1]);
const rounds = games => Object.entries(games??{}).reduce((sum,[key,n])=>sum+(isRound(key)?n:0),0);
const shortDate = iso => iso.slice(5).replace('-','/');
const activity = games => Object.fromEntries(Object.entries(games??{}).map(([k,[p,w]])=>[k,openGames.has(k)?w:p]));
const amount = (data,member) => member?rounds(activity(data?.users?.[member])):rounds(data?.games);
const sumInto = (out,obj) => { for (const [key,n] of Object.entries(obj??{})) out[key]=(out[key]??0)+n; };
const ratio = (a,b) => b ? Math.round(a*1000/b)/10 : null;

export function overview(db,guild,{days=7,offset=0,member=null,members=0,nameOf=k=>k,now=Date.now()}={}) {
  const s=db.stats?.[guild]??{games:{},users:{}}, log=s.days??{};
  const first=Object.keys(log).sort()[0]??day(0,now);
  const limit=Math.max(1,Math.min(365,1+Math.floor((Date.parse(day(0,now))-Date.parse(first))/86400000)));
  if (!days) offset=0;
  const from=days?day(offset+days-1,now):s.since??first, to=day(offset,now);
  const data=range(s,days,offset,now), personal=data.users[member]??{};
  const count=amount(data,member);
  const byGame=member?activity(personal):data.games;
  const games=entries(byGame).filter(([key])=>isRound(key));
  const slices=games.slice(0,5).map(([k,n])=>({name:nameOf(k),n}));
  if(games.length>5) slices.push({name:'أخرى',n:games.slice(5).reduce((a,[,n])=>a+n,0)});
  const users=Object.entries(data.users).map(([id,values])=>({id,...totals(values)})).filter(x=>x.played+x.fast+x.wins>0);
  const active=users.length, mine=totals(personal);
  const ranking=users.map(x=>[x.id,x.wins+x.fast]).filter(x=>x[1]>0).sort((a,b)=>b[1]-a[1]);
  const leaders=entries(db.scores?.[guild]);
  const channels={},hours=Array(24).fill(0);
  const period=days||Math.min(limit,30);
  const points=[];
  let activeDays=0,high=null;
  for(let j=offset+period-1;j>=offset;j--){
    const date=day(j,now), row=log[date];
    const value=date<first?null:amount(row,member);
    if(value>0){activeDays++;if(!high||value>high.value)high={date,value}}
    if(days){sumInto(channels,row?.channels);sumInto(hours,row?.hours)}
    points.push({date,label:shortDate(date),value});
  }
  if(!days){sumInto(channels,s.channels);sumInto(hours,s.hours)}
  const peak=entries(hours)[0];
  const prior=days && offset+2*days<=limit ? range(s,days,offset+days,now) : null;
  const previous=prior?amount(prior,member):null;
  const priorActive=new Set(Object.entries(prior?.users??{}).filter(([,g])=>rounds(activity(g))>0).map(([id])=>id));
  const returning=users.filter(u=>priorActive.has(u.id)).length;
  const delta=previous?ratio(count-previous,previous):null;
  const rank=mine.wins+mine.fast>0?ranking.filter(([,n])=>n>mine.wins+mine.fast).length+1:null;
  const channelCount=Object.keys(channels).length;
  return {days,offset,from,to,first,limit,member,members,count,slices,active,
    share:active<=members&&from>=first&&days?ratio(active,members):null,
    previous,delta,returning,priorActive:priorActive.size,retention:ratio(returning,priorActive.size),peak,channelCount,detailSince:s.detailSince,points,activeDays,high,
    champion:leaders[0],championTies:leaders.filter(r=>r[1]===leaders[0]?.[1]).length,topWins:ranking[0],ties:ranking.filter(r=>r[1]===ranking[0]?.[1]).length,
    mine,winRate:mine.wins<=mine.played?ratio(mine.wins,mine.played):null,rank,
    gameCount:games.length,idle:users.reduce((a,u)=>a+u.idle,0),
    played:users.reduce((a,u)=>a+u.played,0),cups:data.games.cup??0,
    hasOlder:!!days && offset+days<limit && offset+2*days<=365,
    partial:!!days&&from<first, last:day(0,now)};
}
