import { wardrobe } from './wardrobe.js';
import { available,look,rankOfMember,slots,parts } from './honors.js';
import { flourish } from './art.js';
import { cup, schedule, takeDue } from './events.js';
import { clan } from './clans.js';
import { clanButton, listRequests, sendRequest } from './clanui.js';
import { claim, equip, frames, passport } from './player.js';
import { settle } from './settlement.js';
import {
  ActionRowBuilder, AttachmentBuilder, ButtonBuilder, ButtonStyle, Client, ContainerBuilder,
  Events, GatewayIntentBits, MediaGalleryBuilder, MediaGalleryItemBuilder, MessageFlags, ModalBuilder,
  TextInputBuilder, TextInputStyle,
  PermissionFlagsBits, SeparatorBuilder, SlashCommandBuilder, StringSelectMenuBuilder, TextDisplayBuilder, UserSelectMenuBuilder,
} from 'discord.js';
import { copyFileSync, existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { advance, levelOf, missions, need, rankOf, season, weekly } from './progress.js';
import { makeDeck } from './deck.js';
import { setup } from './setup.js';
import { WYR } from './partydata.js';
import { createRequire } from 'node:module';
import { e, emojiData, mark, loadEmojis } from './emojis.js';
import { CAPITALS, COMPANIES, CUT, FLAGS, PLURALS, QUESTIONS, SPY, TRANSLATIONS, TYPOS, WORDS } from './data.js';
import { ITEMS, balance, buy, earn, itemsOf, migrate, owned, reward, take, transfer } from './shop.js';
import { setTimeout as sleep } from 'node:timers/promises';
import { RACE_MS, SPIN_MS, itemCards, loadAvatar, lobbyCard, profileCard, raceAnim, raceBoard, scene, scoreboard, statsCard, rpsCard, bracketCard, wheel, wheelSpin, winnerCard, xoBoard } from './art.js';
import { loadImage } from '@napi-rs/canvas';
import { C } from './art.js';
import { bare, party } from './party.js';
import { box, choiceCard, questionCard } from './cards.js';
import { LISTS, apply, loadImages, migrateGuilds } from './config.js';
import { at, tags } from './mentions.js';
import { guildId, inGuild } from './scope.js';
import { isController, panel } from './panel.js';
import { GUIDES, guideView, helpView } from './help.js';
import { dashboard } from './dashboard.js';
import { played, ran, report, overview, wentIdle, won } from './stats.js';

export const cfg = { pace: 1 }; // للاختبار فقط
const MAX = 40;
const require = createRequire(import.meta.url);
const wait = ms => sleep(ms * cfg.pace);
// انتظار داخل اللعبة ينقطع مع /stop
const pause = (game, ms) => sleep(ms * cfg.pace, undefined, { signal: game.abort?.signal })
  .catch(e => { if (e.name !== 'AbortError') throw e; });
const shuffle = list => list.map(v => [Math.random(), v]).sort((a, b) => a[0] - b[0]).map(x => x[1]);

const client = new Client({
  intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages, GatewayIntentBits.MessageContent],
  allowedMentions: { parse: ['users'] },
});
// كل حدث (وكل المجمعات المبنية عليه) يشتغل بإعدادات سيرفره
const emit = client.emit.bind(client);
client.emit = (event, ...args) => (args[0]?.guildId ? inGuild(args[0].guildId, () => emit(event, ...args)) : emit(event, ...args));

// ---------- النقاط والإعدادات ----------
const testing = process.env.M92_TEST === '1' || Boolean(process.env.NODE_TEST_CONTEXT);
let db = { scores: {}, settings: {} };
try { if (!testing) db = JSON.parse(readFileSync('data.json', 'utf8')); }
catch (e) { if (e.code !== 'ENOENT') throw e; }
migrate(db);
const save = () => { if (testing) return; writeFileSync('data.tmp', JSON.stringify(db)); renameSync('data.tmp', 'data.json'); };
if (migrateGuilds(db)) { // نسخة احتياطية قبل أول حفظ بالشكل الجديد
  if (existsSync('data.json') && !existsSync('data.v1.backup.json')) copyFileSync('data.json', 'data.v1.backup.json');
  save();
}
const draw = makeDeck(db, save);
const configOf = id => ((db.configs ??= {})[id] ??= {});
for (const [id, cfg] of Object.entries(db.configs ?? {})) apply(id, cfg);
// يضيف للمجموع والأسبوع والرصيد
function credit(guild, user, game, points) {
  const total = (db.scores[guild] ??= {}), week = weekly(db, guild);
  total[user] = (total[user] ?? 0) + points;
  week[user] = (week[user] ?? 0) + points;
  const month = season(db, guild);
  month[user] = (month[user] ?? 0) + points;
  earn(db, guild, [user], game, points);
}
// جائزة المهمة تروح للرصيد المشترك
function progress(guild, user, type, amount, news, game) {
  for (const task of advance(db, guild, user, type, amount, { game, off: db.settings[guild]?.off })) {
    credit(guild, user, 'daily', task.reward);
    news.push(`${e('check')} ${at(user)} خلص ${task.weekly ? 'تحدي الأسبوع' : 'المهمة'}: ${task.text} (+${task.reward})${task.more ? ' — اكتب مهام تشوف الجديدة' : ''}`);
  }
}
// إعلان بطل الموسم مرة وحدة
function seasonNews(guild, news) {
  season(db, guild);
  const champion = db.champions?.[guild];
  if (!champion?.announce) return;
  champion.announce = false;
  news.push(`${e('cup')} بطل موسم ${champion.month}: ${at(champion.user)} بـ ${champion.points} نقطة`);
}
// حفظ مرة وحدة حتى لو الفائزين كثير. ترجع نقاط كل فائز
function addPoints(game, userIds) {
  if (game.stopped) return 0;
  const points = reward(game.size), news = [];
  won(db, game.guildId, game.key, userIds);
  seasonNews(game.guildId, news);
  for (const id of userIds) {
    const before = levelOf(db.scores[game.guildId]?.[id] ?? 0);
    credit(game.guildId, id, game.key, points);
    progress(game.guildId, id, 'win', 1, news, game.key);
    progress(game.guildId, id, 'points', points, news);
    const after = levelOf(db.scores[game.guildId][id]);
    if (after > before) news.push(`${e('up')} ${at(id)} وصل المستوى ${after} (${rankOf(after)})`);
  }
  save();
  if (news.length) game.channel.send(news.join('\n').slice(0, 2000))?.catch(console.error);
  return points;
}
// خاصية وحدة لكل لاعب في المباراة
function use(game, userId, key) {
  if (ITEMS[key].off) return false;
  game.used ??= new Set();
  if (game.used.has(userId) || !take(db, game.guildId, userId, key)) return false;
  game.used.add(userId);
  save();
  return true;
}
const itemButton = key => button(key, ITEMS[key].name, ButtonStyle.Success, ITEMS[key].icon);
// ما يطلع للاعب إلا اللي يملكه ومفعل من البانل
const has = (game, userId, key) => !ITEMS[key].off && !game.used?.has(userId) && owned(db, game.guildId, userId, key) > 0;
const myItems = (game, userId, keys) => keys.filter(k => has(game, userId, k)).map(itemButton);
// تعطيل الأزرار بدل حذفها عشان تبقى النتيجة. paint: { customId: لون }
const off = (rows = [], paint = {}) => rows.map(r => {
  const row = r.toJSON?.() ?? r;
  return { ...row, components: row.components.map(c => ({ ...c, disabled: true, style: paint[c.custom_id] ?? c.style })) };
});
const denied = i => note(i, 'ما عندك هالخاصية، أو استخدمت خاصية في هالمباراة.');
function settingsOf(guildId) {
  const set = (db.settings[guildId] ??= { channel: null, off: [] });
  set.manage ??= set.role ? [set.role] : []; // الإعداد القديم كان رتبة وحدة
  set.play ??= [];
  set.points ??= [];
  delete set.role;
  return set;
}
const isAdmin = member => Boolean(member?.permissions?.has(PermissionFlagsBits.Administrator));
const hasRole = (member, ids) => ids.some(id => member?.roles.cache.has(id));
function canPlay(guildId, member) {
  const { play } = settingsOf(guildId);
  return isAdmin(member) || hasRole(member, play);
}
const sec = (game, s) => Math.round(s * (game.scale ?? 1));

// ---------- الواجهة (Components V2) ----------
// التصميم هو الواجهة: صورة + نص + أزرار بدون كونتينر
function view(image, body, rows = []) {
  const name = image.subarray(0, 3).toString() === 'GIF' ? 'm92.gif' : 'm92.png';
  return { content: body.slice(0, 2000), components: rows, files: [new AttachmentBuilder(image, { name })], attachments: [] };
}
// كونتينر للأوامر النصية (نقاط، مهام، إعدادات...)
function card(title, ...parts) {
  const box = new ContainerBuilder().setAccentColor(parseInt(C.accent.slice(1), 16));
  [`## ${title}`, ...parts].forEach((part, n) => {
    if (n > 1) box.addSeparatorComponents(new SeparatorBuilder());
    box.addTextDisplayComponents(new TextDisplayBuilder().setContent(part.slice(0, 1800)));
  });
  return { components: [box], flags: MessageFlags.IsComponentsV2, allowedMentions: { parse: [] } };
}
const hidden = (i, payload) => i.reply({ ...payload, flags: payload.flags | MessageFlags.Ephemeral });
// icon: إيموجي البوت. fallback يظهر إذا ما انرفع وكان الزر بدون نص
function button(id, label, style = ButtonStyle.Secondary, icon, fallback) {
  const b = new ButtonBuilder().setCustomId(id).setStyle(style), emoji = emojiData(icon ?? (id==='join'?'joinGame':id));
  if (emoji) b.setEmoji(emoji);
  const text = label || (emoji ? '' : fallback);
  return text ? b.setLabel(text) : b;
}
// كل أزرار الرسالة بنفس العرض تقريباً (مسافة برايل لأن ديسكورد يقص المسافات العادية)
function rowsOf(buttons) {
  const size = b => [...(b.data.label ?? '')].length, max = Math.max(0, ...buttons.map(size));
  for (const b of buttons) {
    const gap = max > 3 ? max - size(b) : 0; // الأرقام القصيرة متساوية أصلاً
    if (b.data.label && gap > 0) b.setLabel(`${'\u2800'.repeat(Math.floor(gap / 2))}${b.data.label}${'\u2800'.repeat(Math.ceil(gap / 2))}`.slice(0, 80));
  }
  // 4 خيارات نصية = 2×2 ، و 6 = 3×2
  const per = buttons.length === 4 && max > 6 ? 2 : buttons.length === 6 ? 3 : 5;
  return Array.from({ length: Math.ceil(buttons.length / per) },
    (_, i) => new ActionRowBuilder().addComponents(buttons.slice(i * per, i * per + per)));
}
// خطأ رد واحد (انتهت مهلته مثلا) ما يوقف اللعبة
const note = (i, content, icon = 'warn') => i.reply({
  content: mark(icon, content), flags: MessageFlags.Ephemeral
}).catch(console.error);

// ---------- محرك الجلسة ----------
// يجمع التفاعلات على رسالة حتى تنتهي المدة أو يقرر onClick الإنهاء
function listen(game, message, ms, onClick) {
  return new Promise(resolve => {
    if (game.stopped) return resolve();
    const col = message.createMessageComponentCollector({ time: ms * (game.scale ?? 1) });
    game.collectors.add(col);
    col.on('collect', i => Promise.resolve(onClick(i, col)).catch(console.error));
    col.on('end', () => { game.collectors.delete(col); resolve(); });
  });
}
const halt = game => [...game.collectors].forEach(c => c.stop());


function gameStyle(game,id,member){
  const guild=game.channel?.guild;
  const actual=member??guild?.members?.cache?.get(id)??game.participants?.get(id);
  return look(db,game.guildId,id,rankOfMember(guild,id,actual));
}
// الدخولية رسالة خاصة ما يشوفها إلا صاحبها
async function sendEntrance(i,pack){
  try{
    await i.followUp?.({files:[new AttachmentBuilder(flourish([{name:i.member.displayName,pack}]),{name:'entry.gif'})],flags:MessageFlags.Ephemeral});
  }catch(err){console.error(err)}
}
async function groupEffects(game,ids){
  if(game.stopped)return;
  const entries=ids.map(id=>({name:game.channel?.guild?.members?.cache?.get(id)?.displayName??game.participants?.get(id)?.displayName??'الفائز',pack:gameStyle(game,id).win})).filter(x=>x.pack);
  if(!entries.length)return;
  try{
    const files=[];
    for(let i=0;i<entries.length;i+=4)files.push(new AttachmentBuilder(flourish(entries.slice(i,i+4),'win'),{name:'win-'+i+'.gif'}));
    if(!game.stopped)await game.channel.send({files});
  }catch(err){console.error(err)}
}

async function lobby(game, key, title, steps, max = MAX) {
  const o = configOf(game.guildId).games?.[key] ?? {}, min = o.min ?? GAMES[key].min ?? 4, seconds = o.lobby ?? 30;
  title = GAMES[key].name;
  steps = o.steps ?? steps;
  max = o.max ?? max;
  const players = new Map(), images = new Map();
  const seen=new Set();
  game.participants=new Map();
  const startsAt = Math.ceil(Date.now() / 1000 + seconds);
  const screen = (open = true) => ({
    // توقيت ديسكورد النسبي يتحدث لحاله عند كل لاعب
    content: open ? `**${title}** ${e('clock')} تبدأ <t:${startsAt}:R>\n${e('users')} المسجلين: **${players.size}** من ${max} | أقل عدد: ${min}`
      : players.size >= min ? `${e('check')} انتهى التسجيل، **${title}** تبدأ الحين بـ ${players.size} لاعب` : `${e('cross')} انتهى التسجيل`,
    files: [new AttachmentBuilder(lobbyCard({ key, title, steps, max, open, min, seconds,
      players: [...players].map(([id, name]) => ({ name, avatar: images.get(id),style:gameStyle(game,id) })) }), { name: 'm92.png' })],
    attachments: [],
    components: open ? rowsOf([button('join', 'دخول', ButtonStyle.Success), button('leave', 'خروج')]) : [],
  });
  const msg = await game.send(screen());
  let pending = null, closed = false; // نجمع الضغطات المتقاربة في تحديث واحد للصورة
  const refresh = () => (pending ??= wait(1500).then(() => { pending = null; return msg.edit(screen()); }).catch(console.error));
  await listen(game, msg, seconds * 1000 / (game.scale ?? 1), async i => {
    if (i.customId === 'join' && !canPlay(game.guildId, i.member)) return note(i, `${e('warn')} ما عندك رتبة اللعب.`);
    await i.deferUpdate(); if (closed || game.stopped) return; // قبل تحميل الصورة عشان ما تنتهي مهلة التفاعل
    if (i.customId === 'join') {
      if (players.size >= max && !players.has(i.user.id)) return i.followUp({ content: e('warn')+' اللعبة ممتلئة.', flags: MessageFlags.Ephemeral }).catch(console.error);
      game.participants.set(i.user.id,i.member);
      if(!seen.has(i.user.id)){
        const pack=gameStyle(game,i.user.id,i.member).entry;
        if(pack)sendEntrance(i,pack); // بدون انتظار عشان ما يتأخر التسجيل
        seen.add(i.user.id);
      }
      players.set(i.user.id, i.member.displayName);
      const url = i.member.displayAvatarURL?.({ extension: 'png', size: 64 });
      game.avatars?.set(i.user.id, url);
      if (!images.has(i.user.id)) images.set(i.user.id, await Promise.race([loadAvatar(url), wait(800).then(() => null)]));
    } else {
      players.delete(i.user.id);
    }
    if (!closed) refresh();
  });
  closed = true;

  await pending;
  await msg.edit(screen(false));
  if (!game.stopped && players.size < min) await game.channel.send(`${e('warn')} ما اكتمل العدد، نحتاج ${min} على الأقل.`);
  game.size = players.size;
  if (!game.stopped && players.size >= min) {
    game.started = true;
    played(db, game.guildId, key, [...players.keys()]);
    const news = [];
    for (const id of players.keys()) progress(game.guildId, id, 'play', 1, news, key);
    save();
    if (news.length) await game.channel.send(news.join('\n').slice(0, 2000));
  }
  return !game.stopped && players.size >= min ? players : null;
}

// ---------- أدوات الألعاب ----------
// عدم اللعب = طرد، بدون دروع ولا فرص ثانية، والمطرود ما ياخذ جائزة الجولة
async function kickIdle(game, players, ids) {
  const gone = ids.filter(id => players.delete(id));
  if (!gone.length) return gone;
  game.afk ??= new Set();
  for (const id of gone) game.afk.add(id);
  wentIdle(db, game.guildId, game.key, gone); save();
  await game.channel.send(`${e('sleep')} طلع لعدم اللعب: ${tags(gone)}`.slice(0, 2000));
  return gone;
}
// رسالة نصية بأزرار بدون صورة: أسرع بكثير وقت الزحمة
const plain = (game, content, components = [], ping = true) =>
  game.send({ content, components, allowedMentions: { parse: ping ? ['users'] : [] } });

// يجمع التعديلات المتقاربة في تعديل واحد عشان ما نتعدى حدود ديسكورد
function batched(edit, ms = 700) {
  let pending = null;
  return () => (pending ??= wait(ms).then(() => { pending = null; return edit(); }).catch(console.error));
}

const grid = (count, make) => rowsOf(Array.from({ length: count }, (_, n) => make(n)));

// ---------- الألعاب ----------
export const ROULETTE_MAX = 30;
const serverIcon = game => loadAvatar(game.channel.guild?.iconURL?.({ extension: 'png', size: 256 }));
// عكس الروليت: اللي تختاره العجلة هو اللي يطلع
async function rroulette(game) {
  const players = await lobby(game, 'rroulette', 'عكسي', ['شارك من الزر تحت الصورة',
    'العجلة تختار لاعب وينطرد', 'درع الروليت يحميك مرة', 'آخر لاعب يبقى هو الفائز'], ROULETTE_MAX);
  if (!players) return;
  const icon = await serverIcon(game);
  while (players.size > 1 && !game.stopped) {
    const ids = [...players.keys()], names = [...players.values()], pick = Math.floor(Math.random() * ids.length), id = ids[pick];
    const spin = await game.send(view(wheelSpin(names, pick, icon), 'العجلة تدور...'));
    await pause(game, SPIN_MS + 600);
    if (game.stopped) return;
    const saved = use(game, id, 'r_shield');
    if (!saved) players.delete(id);
    await spin.edit(view(wheel(names, pick, icon), saved ? `${e('r_shield')} الدرع حمى ${at(id)}` : `${e('cross')} جا عليك الدور وطلعت ${at(id)}`));
    await pause(game, 2500);
  }
  if (!game.stopped) await win(game, [...players.keys()][0], 'بطل العكسي');
}
async function roulette(game) {
  const players = await lobby(game, 'roulette', 'روليت', ['شارك من الزر تحت الصورة',
    'العجلة تختار لاعب يطرد لاعب ثاني', 'خصائص اللعبة تنشرى من المتجر', 'آخر لاعب يبقى هو الفائز'], ROULETTE_MAX);
  if (!players) return;
  const icon = await serverIcon(game);
  while (players.size > 1 && !game.stopped) {
    const ids = [...players.keys()];
    const pick = Math.floor(Math.random() * ids.length);
    const chooser = ids[pick];
    const others = ids.filter(id => id !== chooser);
    const names = [...players.values()];
    const spin = await game.send(view(wheelSpin(names, pick, icon), 'العجلة تدور...'));
    await pause(game, SPIN_MS + 600);
    if (game.stopped) return;
    const image = wheel(names, pick, icon);
    let double = false, passed = false, out;
    const rows = () => {
      const menus = pickMenus('out', others, players, double ? 'اختر اثنين' : 'اختر من يطلع');
      if (double) for (const row of menus) {
        const menu = row.components[0];
        if (menu.options.length >= 2) menu.setMinValues(2).setMaxValues(2);
      }
      const items = myItems(game, chooser, ['r_pass', 'r_double']);
      return items.length ? [...menus, new ActionRowBuilder().addComponents(items)] : menus;
    };
    const screen = () => view(image, `${double ? `${e('bolt')} ضربة مزدوجة! ` : ''}العجلة اختارت ${at(chooser)}، عندك ${sec(game, 20)} ثانية`, rows());
    const msg = await spin.edit(screen());
    await listen(game, msg, 20_000, async (i, col) => {
      if (i.user.id !== chooser) return note(i, `${e('clock')} انتظر دورك.`);
      if (i.customId === 'r_pass') {
        if (!use(game, chooser, 'r_pass')) return denied(i);
        passed = true;
        col.stop();
        return note(i, `${e('check')} مررت الدور`);
      }
      if (i.customId === 'r_double') {
        if (players.size < 4 || !use(game, chooser, 'r_double')) return denied(i);
        double = true;
        return i.update(screen());
      }
      out = i.values;
      col.stop();
      await i.deferUpdate();
    });
    if (game.stopped) return;
    if (passed) { await msg.edit(view(image, `${e('r_pass')} ${at(chooser)} مرر الدور، نعيد التدوير`, off(msg.components))); continue; }
    if (!out) { // اللي ما يختار يطلع، والدرع ما يحميه
      await msg.edit(view(image, `${e('sleep')} ${at(chooser)} ما لعب دوره`, off(msg.components)));
      await kickIdle(game, players, [chooser]);
      await pause(game, 2500);
      continue;
    }
    const shielded = out.filter(id => use(game, id, 'r_shield'));
    out = out.filter(id => !shielded.includes(id));
    if (shielded.length) await game.channel.send(`${e('r_shield')} الدرع حمى ${tags(shielded)}`);
    out.forEach(id => players.delete(id));
    await msg.edit(view(image, out.length ? `${e('cross')} طلع ${tags(out)}` : `${e('r_shield')} ما طلع أحد`, off(msg.components)));
    await pause(game, 2500);
  }
  if (!game.stopped) await win(game, [...players.keys()][0], 'بطل الروليت');
}

// الأزرق دايما أقل من اللاعبين بواحد، والأحمر أقل بكثير من الأزرق
export const ALL_RED = 0.08; // جولة الخدعة: كل الكراسي حمراء
export function chairDeck(count, trap = false) {
  if (trap) return Array(Math.max(1, Math.min(25, count))).fill('red');
  const blue = count - 1;
  const red = blue >= 4 ? Math.floor(blue / 4) : Number(blue > 1 && Math.random() < 0.25);
  return shuffle([...Array(blue).fill('blue'), ...Array(red).fill('red')]);
}

async function chairs(game) {
  const players = await lobby(game, 'chairs', 'كراسي', ['شارك من الزر تحت الصورة',
    'إذا وقفت الموسيقى اضغط زر أزرق بسرعة', 'انتبه! الزر الأحمر يطلعك', 'آخر لاعب يبقى هو الفائز']);
  if (!players) return;
  let empty = 0;
  while (players.size > 1 && !game.stopped) {
    const trap = players.size > 2 && Math.random() < ALL_RED;
    const deck = chairDeck(players.size, trap);
    const blue = trap ? 0 : players.size - 1;
    await game.send(view(scene('chairs', 'كراسي', `الكراسي: ${players.size - 1} | اللاعبين: ${players.size}`),
      'الموسيقى شغالة... لا تضغط الأحمر'));
    await pause(game, 2000 + Math.random() * 4000);
    if (game.stopped) return;
    const used = Array(deck.length).fill(null), seated = new Set(), burned = new Set();
    const rows = from => grid(Math.min(25, deck.length - from), k => {
      const n = from + k, id = used[n];
      const red = deck[n] === 'red';
      // الزر المحجوز يتعطل بس، بدون أسماء
      return button(`${n}`, '', red ? ButtonStyle.Danger : ButtonStyle.Primary, red ? 'cross' : 'chairs', red ? 'أحمر' : 'كرسي')
        .setDisabled(Boolean(id));
    });
    const parts = [];
    for (let from = 0; from < deck.length; from += 25) parts.push(from);
    const messages = await Promise.all(parts.map(from => plain(game, `${e('stop')} وقفت الموسيقى! اجلسوا`, rows(from))));
    const redraw = messages.map((msg, m) => batched(() => msg.edit({ components: rows(parts[m]) })));
    await Promise.all(messages.map((msg, m) => listen(game, msg, 12_000, async i => {
      const n = Number(i.customId), id = i.user.id;
      if (!players.has(id)) return note(i, `${e('cross')} أنت خارج اللعبة.`);
      if (seated.has(id) || burned.has(id)) return note(i, 'سبق وضغطت.');
      if (used[n]) return note(i, 'سبقك غيرك! جرب زر ثاني.');
      if (deck[n] === 'red' && use(game, id, 'c_shield')) return note(i, `${e('c_shield')} درعك حماك من الأحمر${trap ? '، لا تضغط شي' : '، اضغط أزرق'}`);
      used[n] = id;
      (deck[n] === 'red' ? burned : seated).add(id);
      redraw[m]();
      if ((!trap && seated.size === blue) || seated.size + burned.size === players.size) halt(game);
      await note(i, deck[n] === 'red' ? `${e('cross')} ضغطت الأحمر! طلعت` : `${e('check')} جلست`);
    })));
    if (game.stopped) return;
    await Promise.all(redraw.map(r => r()));
    await Promise.all(messages.map((msg, m) => msg.edit({ components: off(rows(parts[m])) })));
    // إذا انمتلت الكراسي قبل الوقت فاللي ما لحق مو متأخر
    const timedOut = !trap && seated.size < blue && seated.size + burned.size < players.size;
    await kickIdle(game, players, timedOut ? [...players.keys()].filter(id => !seated.has(id) && !burned.has(id)) : []);
    let out = [...players.keys()].filter(id => !seated.has(id));
    if (trap) { // ما فيه أزرق: يطلع بس اللي ضغط، وإذا الكل ضغط تنعاد
      out = burned.size === players.size ? [] : [...burned];
      await game.channel.send(`${e('warn')} خدعة! كل الكراسي كانت حمراء${out.length ? '' : burned.size ? '، الكل انخدع فتنعاد الجولة' : '، والكل انتبه'}`);
    } else if (!seated.size) { // ما أحد جلس: تنعاد الجولة، ويطلع بس اللي ضغط أحمر
      if (++empty === 3) return game.channel.send(mark('stop','ثلاث جولات ما أحد جلس، انتهت اللعبة.'));
      out = [];
      if (players.size > 1) await game.channel.send(mark('pass','ما أحد جلس، تنعاد الجولة.'));
    } else empty = 0;
    const saved = out.filter(id => use(game, id, 'c_life'));
    if (saved.length) await game.channel.send(`${e('c_life')} فرصة ثانية: ${tags(saved)}`);
    out = out.filter(id => !saved.includes(id));
    out.forEach(id => players.delete(id));
    if (out.length) await game.channel.send(`${e('cross')} طلع من اللعبة: ${tags(out)}`);
    await pause(game, 1500);
  }
  if (!game.stopped) await win(game, [...players.keys()][0], 'آخر واحد على الكرسي');
}

// مواجهة واحدة، ترجع رقم الفائز
async function duel(game, a, b) {
  const faces = await Promise.all([a, b].map(async p => ({ name: p.name, avatar: await loadAvatar(game.avatars?.get(p.id)) })));
  const lines = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
    const cells = Array(9).fill('');
    let turn = a, winner = null, over = false;
    const screen = () => view(xoBoard(cells, winner ? `فاز ${winner.name}` : over ? 'انتهت' : `دور ${turn.name}`,
      faces, over ? (winner ? Number(winner === b) : -1) : Number(turn === b),
      winner && lines.find(l => l.every(k => cells[k] === (winner === a ? 'X' : 'O')))),
      `${at(a.id)} (X) ضد ${at(b.id)} (O)، لكل دور 20 ثانية`,
      [0, 3, 6].map(r => new ActionRowBuilder().addComponents([0, 1, 2].map(c =>
        button(`${r + c}`, cells[r + c] || `${r + c + 1}`,ButtonStyle.Secondary,cells[r+c]?'xo':'box').setDisabled(over || Boolean(cells[r + c]))))));
    const msg = await game.send(screen());
    let moved = true; // كل دور له 20 ثانية كاملة
    while (moved && !over && !game.stopped) {
      moved = false;
      await listen(game, msg, 20_000, async (i, col) => {
        const n = Number(i.customId);
        if (i.user.id !== turn.id) return note(i, `${e('clock')} انتظر دورك.`);
        if (moved || over || cells[n]) return note(i, 'الخانة محجوزة.');
        moved = true;
        const mark = turn === a ? 'X' : 'O';
        cells[n] = mark;
        if (lines.some(l => l.every(k => cells[k] === mark))) winner = turn;
        // التعادل ينحسم فوراً أول ما يصير ما فيه خط ممكن، بدون انتظار امتلاء اللوحة
        over = Boolean(winner) || lines.every(l => l.some(k => cells[k] === 'X') && l.some(k => cells[k] === 'O'));
        turn = turn === a ? b : a;
        await i.update(screen());
        col.stop();
      });
    }
    if (game.stopped) return null;
    if (winner) return { winner: winner.id };
    if (!over) return { winner: (turn === a ? b : a).id, idle: true }; // اللي تأخر يخسر
    const out = rand([a, b]); // تعادل: يطلع واحد عشوائي
    await game.channel.send(`${e('dice')} تعادل! القرعة طردت ${at(out.id)} مباشرة`);
    return { winner: (out === a ? b : a).id };
}

async function xo(game) {
  const players = await lobby(game, 'xo', 'إكس أو', ['شارك من الزر تحت الصورة',
    'مواجهات عشوائية، لكل دور 20 ثانية', 'الفائز يكمل والخاسر يخرج', 'آخر لاعب يبقى هو الفائز']);
  if (!players) return;
  const queue = shuffle([...players.keys()]);
  const match = async pair => {
    const [a, b] = pair.map(id => ({ id, name: players.get(id) }));
    let result = await duel(game, a, b);
    if (game.stopped) return null;
    let loser = result.winner === a.id ? b.id : a.id;
    if (!result.idle && use(game, loser, 'x_life')) {
      await game.channel.send(`${e('x_life')} ${at(loser)} استخدم إعادة المباراة`);
      result = await duel(game, a, b);
      if (game.stopped) return null;
      loser = result.winner === a.id ? b.id : a.id;
    }
    if (result.idle) await kickIdle(game, players, [loser]);
    return result.winner;
  };
  while (queue.length > 1 && !game.stopped) {
    const pairs = [];
    while (pairs.length < 4 && queue.length > 1) pairs.push(queue.splice(0, 2));
    const winners = await Promise.all(pairs.map(match));
    if (game.stopped) return;
    queue.push(...winners);
  }
  if (!game.stopped) await win(game, queue[0], 'بطل الإكس');
}

const SPOTS = 25;
// الكل يختار مكانه خلال 30 ثانية، مع تذكير قبل النهاية بخمس ثواني
async function hidingPhase(game, players) {
  const ids = [...players.keys()], picks = new Map();
  const msg = await game.send(view(scene('hide', 'هايد', 'اختاروا مخابئكم'),
    `عندكم 30 ثانية\n${tags(ids)}`, grid(SPOTS, n => button(`${n}`, `${n + 1}`, ButtonStyle.Primary,'hide'))));
  let open = true;
  pause(game, 25_000).then(async () => {
    const late = ids.filter(id => !picks.has(id));
    if (open && !game.stopped && late.length) await plain(game, `${e('clock')} باقي 5 ثواني! ${tags(late)}`);
  }).catch(console.error);
  await listen(game, msg, 30_000, async (i, col) => {
    if (!ids.includes(i.user.id)) return note(i, `${e('cross')} أنت خارج اللعبة.`);
    picks.set(i.user.id, Number(i.customId));
    if (picks.size === ids.length) col.stop();
    await note(i, `${e('hide')} تخبيت في ${Number(i.customId) + 1}`);
  });
  open = false;
  if (!game.stopped) await kickIdle(game, players, ids.filter(id => !picks.has(id)));
  return picks;
}

async function hide(game) {
  const players = await lobby(game, 'hide', 'هايد', ['شارك من الزر تحت الصورة',
    'اختر مكانك من 25 مربع', 'بدورك افتح مربع واطرد اللي فيه', 'آخر لاعب يبقى هو الفائز']);
  if (!players) return;
  let picks = await hidingPhase(game, players);
  const queue = shuffle([...players.keys()]), opened = new Set();
  while (players.size > 1 && !game.stopped) {
    const turn = queue.shift();
    if (!players.has(turn)) continue;
    let mine = picks.get(turn);
    if ([...players.keys()].every(id => picks.get(id) === mine)) {
      await game.channel.send(mark('hide','الباقين كلهم في نفس المكان! تخبوا من جديد.'));
      picks = await hidingPhase(game, players);
      opened.clear();
      queue.unshift(turn);
      continue;
    }
    const msg = await plain(game, `دور ${at(turn)}، افتح مربع خلال 15 ثانية (باقي ${players.size})`,
      grid(SPOTS, n => button(`${n}`, `${n + 1}`,ButtonStyle.Secondary,opened.has(n)?'preview':'hide').setDisabled(opened.has(n))));
    const extra = has(game, turn, 'h_move') ? await plain(game, 'خاصيتك:', rowsOf([itemButton('h_move')]), false) : null;
    if (extra) listen(game, extra, 15_000, async (i, col) => {
      if (i.user.id !== turn) return note(i, `${e('clock')} انتظر دورك.`);
      const free = [...Array(SPOTS).keys()].filter(n => n !== mine && !opened.has(n));
      if (!free.length || !use(game, turn, 'h_move')) return denied(i);
      mine = rand(free);
      picks.set(turn, mine);
      col.stop();
      await note(i, `${e('h_move')} مخبأك الجديد ${mine + 1}`);
    });
    let spot;
    await listen(game, msg, 15_000, async (i, col) => {
      if (i.user.id !== turn) return note(i, `${e('clock')} انتظر دورك.`);
      if (Number(i.customId) === mine) return note(i, 'هذا مكانك! اختر غيره.');
      spot = Number(i.customId);
      col.stop();
      await i.deferUpdate();
    });
    if (game.stopped) return;
    await extra?.edit({ components: off(extra.components) });
    if (spot === undefined) {
      await msg.edit({ content: `${e('sleep')} ${at(turn)} ما فتح ولا مربع`, components: off(msg.components) });
      await kickIdle(game, players, [turn]);
      continue;
    }
    const found = [...players.keys()].filter(id => picks.get(id) === spot);
    const shielded = found.filter(id => use(game, id, 'h_shield'));
    const out = found.filter(id => !shielded.includes(id));
    out.forEach(id => players.delete(id));
    if (!shielded.length) opened.add(spot);
    queue.push(turn);
    await msg.edit({ content: (out.length ? `${e('target')} مربع ${spot + 1}: طلع ${tags(out)}` : `مربع ${spot + 1} ما طلع فيه أحد`)
      + (shielded.length ? `\n${e('h_shield')} الدرع حمى ${tags(shielded)}` : ''), components: off(msg.components, { [spot]: out.length ? ButtonStyle.Danger : ButtonStyle.Success }) });
    await pause(game, 1500);
  }
  if (!game.stopped) await win(game, [...players.keys()][0], 'ملك التخفي');
}

const rand = list => list[Math.floor(Math.random() * list.length)];

// قوائم اختيار لاعب (25 لكل قائمة)
function pickMenus(prefix, ids, players, placeholder) {
  return [0, 25].filter(from => from < ids.length).map(from => new ActionRowBuilder().addComponents(
    new StringSelectMenuBuilder().setCustomId(`${prefix}${from}`).setPlaceholder(placeholder)
      .addOptions(ids.slice(from, from + 25).map(id => ({ label: players.get(id).slice(0, 100), value: id, emoji:emojiData('profile') })))));
}

// أزرار وقوائم خاصة (رسائل مخفية) تصل عن طريق القناة
function listenChannel(game, prefix, ms, onClick) {
  return new Promise(resolve => {
    if (game.stopped) return resolve();
    const col = game.channel.createMessageComponentCollector({ time: ms, filter: i => i.customId.startsWith(prefix) });
    game.collectors.add(col);
    col.on('collect', i => Promise.resolve(onClick(i, col)).catch(console.error));
    col.on('end', () => { game.collectors.delete(col); resolve(); });
  });
}

// تصويت علني، يرجع صاحب أعلى الأصوات أو null عند التعادل أو التخطي
async function vote(game, image, players, title, canSkip = false) {
  const ids = [...players.keys()], votes = new Map();
  const rows = pickMenus('vote', ids, players, 'صوت على لاعب');
  if (canSkip) rows.push(new ActionRowBuilder().addComponents(button('voteskip', 'تخطي الجولة', ButtonStyle.Secondary, 'skip')));
  const msg = await game.send(view(image, `${title}\n${tags(ids)}`, rows));
  await listen(game, msg, 30_000, async (i, col) => {
    if (!players.has(i.user.id)) return note(i, `${e('cross')} أنت خارج اللعبة.`);
    const choice = i.customId === 'voteskip' ? 'skip' : i.values[0];
    votes.set(i.user.id, choice);
    if (votes.size === players.size) col.stop();
    await note(i, choice === 'skip' ? 'صوتك: تخطي' : `صوتك على ${players.get(choice)}`,'vote');
  });
  if (game.stopped) return null;
  await msg.edit(view(image, e('vote')+' انتهى التصويت.', off(msg.components)));
  await kickIdle(game, players, ids.filter(id => !votes.has(id)));
  const tally = {};
  for (const id of votes.values()) if (id === 'skip' || players.has(id)) tally[id] = (tally[id] ?? 0) + 1;
  const best = Math.max(0, ...Object.values(tally));
  const tied = Object.keys(tally).filter(id => tally[id] === best);
  return tied.length === 1 && tied[0] !== 'skip' ? tied[0] : null; // التعادل ما يطرد أحد
}

const MINE_CELLS = 9;
async function mines(game) {
  const players = await lobby(game, 'mines', 'لغم', ['شارك من الزر تحت الصورة',
    'كل لاعب بدوره يختار خانة', 'اللي يفتح لغم يطلع', 'آخر لاعب يبقى هو الفائز']);
  if (!players) return;
  const queue = shuffle([...players.keys()]);
  while (queue.length > 1 && !game.stopped) {
    await game.send(view(scene('mines', 'لغم', `${queue.length} لاعبين و لغمين`), 'لوحة جديدة'));
    const cells = shuffle([...Array(MINE_CELLS).keys()]);
    const bombs = new Set(cells.slice(0, 2)), open = new Set();
    let boom = false, board, last = '';
    // لوحة وحدة تتعدل، وعند الانفجار تنكشف الألغام والأزرار تبقى
    const rows = (turn, over, hit) => {
      const squares = Array.from({ length: MINE_CELLS }, (_, n) => {
        const bomb = over && (bombs.has(n) || n === hit), safe = open.has(n);
        return button(`${n}`, bomb || safe ? '' : `${n + 1}`, bomb ? ButtonStyle.Danger : safe ? ButtonStyle.Success : ButtonStyle.Secondary,
          bomb ? 'mines' : safe ? 'check' : 'box', bomb ? 'لغم' : 'آمن').setDisabled(over || safe);
      });
      const items = over ? [] : myItems(game, turn, ['m_radar']);
      return [0, 3, 6].map(from => new ActionRowBuilder().addComponents(squares.slice(from, from + 3)))
        .concat(items.length ? [new ActionRowBuilder().addComponents(items)] : []);
    };
    while (!boom && queue.length > 1 && !game.stopped) {
      const turn = queue[0];
      const content = `${last}${e('clock')} دور ${at(turn)}، عندك ${sec(game, 15)} ثانية`;
      if (!board) board = await plain(game, content, rows(turn));
      else await board.edit({ content, components: rows(turn), allowedMentions: { parse: [] } });
      let n;
      await listen(game, board, 15_000, async (i, col) => {
        if (i.user.id !== turn) return note(i, `${e('clock')} انتظر دورك.`);
        if (i.customId === 'm_radar') {
          if (!use(game, turn, 'm_radar')) return denied(i);
          return note(i, `${e('m_radar')} فيه لغم في الخانة ${rand([...bombs]) + 1}`);
        }
        if (open.has(Number(i.customId))) return note(i, 'الخانة مفتوحة.');
        n = Number(i.customId);
        col.stop();
        await i.deferUpdate();
      });
      if (game.stopped) return;
      queue.shift();
      if (n === undefined) {
        last = `${e('sleep')} ${at(turn)} ما لعب دوره\n`;
        await kickIdle(game, players, [turn]);
      } else {
        const hit = bombs.has(n), saved = hit && use(game, turn, 'm_shield');
        boom = hit && !saved;
        if (saved) bombs.delete(n);
        if (boom) await board.edit({ content: `انفجر اللغم في الخانة ${n + 1}! طلع ${at(turn)}`, components: rows(turn, true, n) });
        else {
          open.add(n);
          queue.push(turn);
          last = saved ? `${e('m_shield')} الدرع حمى ${at(turn)} من لغم!\n` : `${e('check')} ${at(turn)} نجا\n`;
        }
      }
      // ما بقى خانة آمنة
      if (!boom && (!bombs.size || [...Array(MINE_CELLS).keys()].every(k => open.has(k) || bombs.has(k)))) break;
    }
    if (board && !boom) await board.edit({ content: `${last}انتهت اللوحة`, components: rows(queue[0], true), allowedMentions: { parse: [] } });
    await pause(game, 2500);
  }
  if (!game.stopped) await win(game, queue[0], 'نجا من الألغام');
}

async function mafia(game) {
  const players = await lobby(game, 'mafia', 'مافيا', ['شارك من الزر تحت الصورة',
    'المافيا تقتل والطبيب يعالج كل ليلة', 'ناقشوا وصوتوا أو تخطوا الجولة', 'يفوز المواطنين أو المافيا']);
  if (!players) return;
  const order = shuffle([...players.keys()]);
  const mafiaCount = Math.max(1, Math.floor(order.length / 4));
  const roles = new Map(order.map((id, n) => [id,
    n < mafiaCount ? 'مافيا' : n === mafiaCount ? 'طبيب' : n === mafiaCount + 1 && order.length >= 5 ? 'محقق' : 'مواطن']));
  const team = order.slice(0, mafiaCount);
  const count = () => {
    const bad = [...players.keys()].filter(id => roles.get(id) === 'مافيا').length;
    return { bad, good: players.size - bad };
  };
  let idle = 0, selfHealed = false;
  for (let round = 1; !game.stopped && count().bad && count().bad < count().good; round++) {
    const before = players.size, kills = new Map(), acted = new Set(), tag = `n${game.id}-${round}:`;
    let saved;
    const image = scene('mafia', 'مافيا', `الليلة ${round}`);
    const msg = await game.send(view(image, `الكل يضغط الزر خلال 30 ثانية\n${tags([...players.keys()])}`,
      rowsOf([button(`${tag}open`, 'دوري السري', ButtonStyle.Primary,'mafia')])));
    await listenChannel(game, tag, 30_000, async i => {
      const id = i.user.id, role = roles.get(id);
      if (!players.has(id)) return note(i, `${e('cross')} أنت خارج اللعبة.`);
      if (i.customId === `${tag}open`) {
        const targets = [...players.keys()].filter(t =>
          role === 'مافيا' ? roles.get(t) !== 'مافيا' : t !== id || (role === 'طبيب' && !selfHealed));
        const mates = role === 'مافيا' && team.length > 1 ? ` | فريقك: ${tags(team)}` : '';
        const hint = role === 'طبيب' ? (selfHealed ? ' | استخدمت علاج نفسك' : ' | تعالج نفسك مرة وحدة بس') : '';
        return i.reply({ content: `${e({'مافيا':'mafia','طبيب':'heart','محقق':'spy','مواطن':'profile'}[role])} دورك: **${role}**${mates}${hint}`, flags: MessageFlags.Ephemeral,
          components: role === 'مواطن' || acted.has(id) ? [] : pickMenus(`${tag}act`, targets, players, 'اختر لاعب') });
      }
      if (role === 'مواطن' || acted.has(id)) return note(i, 'سبق واخترت.');
      const target = i.values[0];
      acted.add(id);
      if (role === 'مافيا') kills.set(id, target);
      if (role === 'طبيب') { saved = target; if (target === id) selfHealed = true; }
      await note(i, role === 'محقق' ? `${players.get(target)}: ${roles.get(target) === 'مافيا' ? 'من المافيا' : 'بريء'}` : 'تم اختيارك.',role==='محقق'?'spy':'check');
    });
    if (game.stopped) return;
    const victim = kills.size ? rand([...kills.values()]) : null;
    if (victim && victim !== saved) players.delete(victim);
    await msg.edit(view(image, victim && victim !== saved ? `${e('cross')} انقتل ${at(victim)} الليلة` : e('shield')+' ما مات أحد الليلة'));
    await kickIdle(game, players, [...players.keys()].filter(id => roles.get(id) !== 'مواطن' && !acted.has(id)));
    if (!count().bad || count().bad >= count().good) break;
    await game.send(view(scene('mafia', 'مافيا', 'وقت التحقيق'), 'عندكم 45 ثانية للنقاش'));
    await pause(game, 45_000);
    if (game.stopped) return;
    const out = await vote(game, scene('mafia', 'مافيا', 'التصويت'), players, 'مين المافيا؟', true);
    if (game.stopped) return;
    if (out && use(game, out, 'f_shield')) await game.channel.send(`${e('f_shield')} ${at(out)} عنده حصانة وما طلع`);
    else if (out) { players.delete(out); await game.channel.send(`${e('cross')} طلع ${at(out)} وكان **${roles.get(out)}**`); }
    else await game.channel.send(mark('shield','ما طلع أحد هالجولة.'));
    idle = players.size === before ? idle + 1 : 0;
    if (idle >= 3) return game.channel.send(mark('stop','ثلاث جولات بدون تغيير، انتهت اللعبة.'));
  }
  if (game.stopped) return;
  if (!players.size) return game.channel.send(mark('stop','ما بقى أحد يلعب، انتهت اللعبة بدون فائز.'));
  const mafiaWon = count().bad > 0;
  const winners = order.filter(id => (roles.get(id) === 'مافيا') === mafiaWon && !game.afk?.has(id));
  const points = addPoints(game, winners);
  await plain(game, `${e('cup')} فاز ${mafiaWon ? 'المافيا' : 'المواطنين'} (+${points})\n${tags(winners)}\nالمافيا كانوا: ${tags(team)}`);
  await groupEffects(game,winners);
}

// نافذة كتابة، ترجع النص والتفاعل أو null إذا انتهى الوقت
async function prompt(i, id, title, label) {
  await i.showModal(new ModalBuilder().setCustomId(id).setTitle(title).addComponents(
    new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('t').setLabel(label)
      .setStyle(TextInputStyle.Short).setMaxLength(150).setRequired(true))));
  const sent = await i.awaitModalSubmit({ time: 45_000, filter: m => m.customId === id }).catch(() => null);
  return sent && { sent, text: sent.fields.getTextInputValue('t') };
}

// دور سؤال وجواب واحد
async function question(game, players, asker, tag, secret) {
  let target, asked, tried = false;
  const word = button(`${tag}word`, 'كلمتي',ButtonStyle.Secondary,'spy');
  const msg = await plain(game, `دور ${at(asker)} يسأل`, rowsOf([button(`${tag}ask`, 'اسأل', ButtonStyle.Primary, 'quiz'), word]));
  await listenChannel(game, tag, 60_000, async (i, col) => {
    if (!players.has(i.user.id)) return note(i, `${e('cross')} أنت خارج اللعبة.`);
    if (i.customId === `${tag}word`) return note(i, secret(i.user.id),'spy');
    if (i.user.id !== asker) return note(i, `${e('clock')} انتظر دورك.`);
    tried = true;
    if (i.customId === `${tag}ask`) return i.reply({ content: e('quiz')+' مين تسأل؟', flags: MessageFlags.Ephemeral,
      components: pickMenus(`${tag}to`, [...players.keys()].filter(id => id !== asker), players, 'اختر لاعب') });
    target = i.values[0];
    const got = await prompt(i, `${tag}q`, 'سؤالك', 'اكتب السؤال بدون ما تحرق السالفة');
    if (!got) return;
    asked = got.text;
    await note(got.sent, 'انرسل سؤالك.','check');
    col.stop();
  });
  if (game.stopped) return;
  await msg.edit({ components: off(msg.components) });
  if (!asked) return tried ? game.channel.send(mark('skip','ما انسأل سؤال، ننتقل للي بعده.')) : kickIdle(game, players, [asker]);
  let answered = false, opened = false;
  const reply = await plain(game, `${at(asker)} يسأل ${at(target)}:\n> ${asked.replace(/[<@]/g, '')}`,
    rowsOf([button(`${tag}ans`, 'جاوب', ButtonStyle.Success, 'pen'), word]));
  await listenChannel(game, tag, 60_000, async (i, col) => {
    if (i.customId === `${tag}word`) return note(i, players.has(i.user.id) ? secret(i.user.id) : `${e('cross')} أنت خارج اللعبة.`,'spy');
    if (i.user.id !== target) return note(i, 'السؤال مو لك.');
    opened = true;
    const got = await prompt(i, `${tag}a`, 'جوابك', 'اكتب الجواب');
    if (!got || answered) return;
    answered = true;
    await got.sent.reply({ content: `${e('cut')} ${at(target)}: ${got.text.replace(/[<@]/g, '')}`, allowedMentions: { parse: [] } });
    col.stop();
  });
  if (game.stopped) return;
  await reply.edit({ components: off(reply.components) });
  if (!opened) await kickIdle(game, players, [target]);
}

async function spy(game) {
  const players = await lobby(game, 'spy', 'برا السالفة', ['صوتوا على موضوع السالفة',
    'الكل يعرف الكلمة إلا واحد', 'كل واحد بدوره يسأل ويجاوب', 'صوتوا على اللي برا السالفة']);
  if (!players) return;
  const names = Object.keys(SPY), votes = new Map();
  const poll = await game.send(view(scene('spy', GAMES.spy.name, 'وش الموضوع؟'), `صوتوا خلال ${sec(game, 15)} ثانية`,
    rowsOf(names.map(n => button(n, n, ButtonStyle.Primary,'spy')))));
  await listen(game, poll, 15_000, async (i, col) => {
    if (!players.has(i.user.id)) return note(i, `${e('cross')} أنت خارج اللعبة.`);
    votes.set(i.user.id, i.customId);
    if (votes.size === players.size) col.stop();
    await note(i, `${e('vote')} صوتك: ${i.customId}`);
  });
  if (game.stopped) return;
  const score = n => [...votes.values()].filter(v => v === n).length;
  const best = Math.max(...names.map(score));
  const category = rand(names.filter(n => score(n) === best));
  const list = SPY[category], word = draw(`spy:${category}`, list), out = rand([...players.keys()]);
  const secret = id => id === out ? 'أنت **برا السالفة**! حاول ما تنكشف.' : `السالفة: **${word}**`;
  const image = scene('spy', GAMES.spy.name, `الموضوع: ${category}`);
  await poll.edit(view(image, 'اضغط "كلمتي" في دور الأسئلة عشان تشوف كلمتك.', off(poll.components)));
  // كل لاعب يسأل مرة، وبحد أعلى 12 سؤال عشان ما تطول
  for (const [n, asker] of shuffle([...players.keys()]).slice(0, 12).entries()) {
    if (game.stopped) return;
    if (!players.has(out) || players.size < 2) break;
    if (players.has(asker)) await question(game, players, asker, `s${game.id}-${n}:`, secret);
  }
  if (game.stopped) return;
  const insidersWin = async () => {
    const others = [...players.keys()].filter(id => id !== out);
    if (!others.length) return game.channel.send(mark('stop','ما بقى أحد يلعب، انتهت اللعبة بدون فائز.'));
    const points = addPoints(game, others);
    await plain(game, `${e('cup')} فازوا اللي داخل السالفة (+${points})\n${tags(others)}`);
    await groupEffects(game,others);
  };
  if (!players.has(out)) return insidersWin();
  const voted = players.size > 1 ? await vote(game, image, players, 'مين برا السالفة؟') : null;
  if (game.stopped) return;
  if (!players.has(out)) return insidersWin();
  if (voted !== out) return win(game, out, 'كان برا السالفة وما انكشف');
  const hinted=use(game,out,'s_hint');
  const options = shuffle([word, ...shuffle(list.filter(w => w !== word)).slice(0, hinted ? 2 : 5)]);
  const guess = await game.send(view(image, `انكشف ${at(out)}! خمن السالفة خلال ${sec(game, 20)} ثانية`,
    rowsOf(options.map(w => button(w, w,ButtonStyle.Secondary,hinted?'s_hint':'spy')))));
  let pick;
  await listen(game, guess, 20_000, async (i, col) => {
    if (i.user.id !== out) return note(i, `${e('clock')} انتظر دورك.`);
    pick = i.customId;
    col.stop();
    await i.deferUpdate();
  });
  if (game.stopped) return;
  await guess.edit(view(image, `السالفة كانت: ${word}`, off(guess.components, { [word]: ButtonStyle.Success })));
  if (pick === word) return win(game, out, 'خمن السالفة');
  await insidersWin();
}

const GOAL = 10;
async function race(game) {
  const players = await lobby(game, 'race', 'سابق', ['شارك من الزر تحت الصورة',
    'كل سؤال له 4 أجوبة وواحد صحيح', 'الصح يقدمك خطوة، والأسرع خطوتين', 'أول من يوصل قمة البرج (10) يفوز']);
  if (!players) return;
  let ids = [...players.keys()];
  const avatars = new Map(await Promise.all(ids.map(async id => [id, await loadAvatar(game.avatars.get(id))])));
  const pos = new Map(ids.map(id => [id, 0])), time = new Map(ids.map(id => [id, 0]));
  const racers = from => ids.map(id => ({ name: players.get(id), avatar: avatars.get(id), from: from.get(id), pos: pos.get(id) }));
  await game.send(view(raceBoard(racers(pos), GOAL, 'خط البداية'), 'استعدوا للسباق!'));
  for (let n = 0; n < 20 && !game.stopped && players.size > 1 && Math.max(...pos.values()) < GOAL; n++) {
    await pause(game, 3000);
    if (game.stopped) return;
    const [ask, right, ...wrong] = draw('questions', QUESTIONS);
    const options = shuffle([right, ...wrong]), correct = options.indexOf(right), answers = new Map(), boosted = new Set();
    const msg = await plain(game, `**سؤال ${n + 1}:** ${ask}\n-# عندكم ${sec(game, 12)} ثانية`,
      rowsOf(options.map((o, k) => button(`${k}`, o, ButtonStyle.Primary,'n'+(k+1))))
        .concat(ids.some(id => ['q_half', 'q_boost'].some(k => has(game, id, k))) ? [new ActionRowBuilder().addComponents(button('mine', 'خصائصي', ButtonStyle.Secondary, 'bag'))] : []));
    const start = Date.now(), tag = `r${game.id}-${n}:`;
    // خصائص اللاعب تطلع له لحاله
    const tools = listenChannel(game, tag, 12_000 * (game.scale ?? 1), async i => {
      const key = i.customId.slice(tag.length), id = i.user.id;
      if (!players.has(id) || answers.has(id)) return note(i, 'ما تقدر تستخدمها الحين.');
      if (!use(game, id, key)) return denied(i);
      if (key === 'q_half') return note(i, `${e('q_half')} إجابتين غلط: ${options.filter(o => o !== right).slice(0, 2).join('، ')}`);
      boosted.add(id);
      return note(i, 'الدفعة جاهزة، جاوب الحين','q_boost');
    });
    await listen(game, msg, 12_000, async (i, col) => {
      if (!players.has(i.user.id)) return note(i, `${e('cross')} أنت خارج السباق.`);
      if (answers.has(i.user.id)) return note(i, `${e('check')} إجابتك وصلت من قبل.`);
      if (i.customId === 'mine') {
        const mine = ['q_half', 'q_boost'].filter(k => has(game, i.user.id, k));
        if (!mine.length) return note(i, 'ما عندك خصائص لهالسؤال.');
        return i.reply({ content: e('bag')+' خصائصك:', flags: MessageFlags.Ephemeral,
          components: rowsOf(mine.map(k => button(`${tag}${k}`, ITEMS[k].name, ButtonStyle.Success, ITEMS[k].icon))) });
      }
      answers.set(i.user.id, { choice: Number(i.customId), ms: Date.now() - start });
      if (answers.size === players.size) col.stop();
      await note(i, `${e('check')} وصلت إجابتك`);
    });
    halt(game);
    await tools;
    if (game.stopped) return;
    const gone = await kickIdle(game, players, ids.filter(id => !answers.has(id)));
    for (const id of gone) pos.delete(id);
    ids = ids.filter(id => players.has(id));
    const good = [...answers].filter(([, a]) => a.choice === correct).map(([id]) => id); // بترتيب الوصول
    const from = new Map(pos);
    good.forEach((id, k) => pos.set(id, Math.min(GOAL, pos.get(id) + (k ? 1 : 2) + (boosted.has(id) ? 1 : 0))));
    for (const id of ids) time.set(id, time.get(id) + (good.includes(id) ? answers.get(id).ms : 12_000));
    await msg.edit({ content: `**سؤال ${n + 1}:** ${ask}\nالجواب: **${right}**`, components: off(msg.components, { [correct]: ButtonStyle.Success }) });
    const text = good.length ? `${e('bolt')} الأسرع ${at(good[0])} (+2)، وأجاب صح ${good.length}` : 'ما أحد جاوب صح';
    const title = `بعد السؤال ${n + 1}`;
    if (!good.length) { await game.send(view(raceBoard(racers(from), GOAL, title), text)); continue; }
    const moving = await game.send(view(raceAnim(racers(from), GOAL, title), text));
    await pause(game, RACE_MS + 800);
    await moving.edit(view(raceBoard(racers(from), GOAL, title), text));
  }
  if (game.stopped) return;
  const [first] = [...ids].sort((a, b) => pos.get(b) - pos.get(a) || time.get(a) - time.get(b));
  await win(game, first, 'بطل السباق');
}

// بطولة حجرة ورقة مقص: مواجهات ثنائية، والاختيار سري لين يختار الاثنين
const HANDS = { rock: 'حجرة', paper: 'ورقة', scissors: 'مقص' };
const BEATS = { rock: 'scissors', paper: 'rock', scissors: 'paper' };
export const rpsWinner = (a, b) => (a === b ? -1 : BEATS[a] === b ? 0 : 1);

async function rpsMatch(game, players, [a, b], title) {
  const sides = [a, b].map(p => ({ ...p })), picks = new Map();
  let result = null; // { winner: 0 أو 1 }
  const screen = (status, open) => {
    const image = rpsCard(sides.map((p, k) => ({ ...p, hand: result && picks.get(p.id), ready: picks.has(p.id), winner: result?.winner === k })), Boolean(result));
    const buttons = Object.entries(HANDS).map(([id, label]) => button(id, label, ButtonStyle.Primary).setDisabled(!open));
    const box = new ContainerBuilder().setAccentColor(parseInt(C.accent.slice(1), 16))
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(`## ${e('swords')} ${title}`))
      .addSeparatorComponents(new SeparatorBuilder())
      .addMediaGalleryComponents(new MediaGalleryBuilder().addItems(new MediaGalleryItemBuilder().setURL('attachment://m.png')))
      .addSeparatorComponents(new SeparatorBuilder())
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(status))
      .addActionRowComponents(...rowsOf(buttons));
    return { components: [box], files: [new AttachmentBuilder(image, { name: 'm.png' })], attachments: [], flags: MessageFlags.IsComponentsV2 };
  };
  const versus = `${at(a.id)} ضد ${at(b.id)}`;
  const msg = await game.send(screen(`${versus}\nاختاروا خلال ${sec(game, 20)} ثانية`, true));
  await listen(game, msg, 20_000, async (i, col) => {
    if (i.user.id !== a.id && i.user.id !== b.id) return note(i, `${e('cross')} هذي مو مباراتك.`);
    if (picks.has(i.user.id)) return note(i, `${e('check')} اختيارك: ${e(picks.get(i.user.id))} ${HANDS[picks.get(i.user.id)]}`);
    picks.set(i.user.id, i.customId);
    if (picks.size === 2) { col.stop(); return i.deferUpdate(); }
    const other = i.user.id === a.id ? b.id : a.id;
    await i.update(screen(`${versus}\n${e('check')} ${at(i.user.id)} اختار، باقي ${at(other)}`, true));
    await note({ reply: p => i.followUp(p) }, `اخترت ${HANDS[i.customId]}، ما يشوفه خصمك لين يختار.`,i.customId);
  });
  if (game.stopped) return null;
  const idle = [a.id, b.id].filter(id => !picks.has(id));
  let text, winner;
  if (idle.length) {
    winner = idle.length === 1 ? (idle[0] === a.id ? b.id : a.id) : null;
    if (winner) result = { winner: winner === a.id ? 0 : 1 };
    text = winner ? `${e('cup')} فاز ${at(winner)} لأن خصمه ما اختار` : 'ما أحد اختار، طلعوا الاثنين';
  } else {
    const [x, y] = [a, b].map(p => picks.get(p.id));
    let k = rpsWinner(x, y);
    const tie = k < 0;
    if (tie) k = rand([0, 1]);
    result = { winner: k };
    winner = [a, b][k].id;
    text = tie ? `${e('dice')} تعادل! القرعة طردت ${at([a, b][1 - k].id)} مباشرة`
      : `**${HANDS[k ? y : x]}** تغلب على **${HANDS[k ? x : y]}**\n${e('cup')} فاز ${at(winner)}`;
  }
  await msg.edit(screen(text, false));
  if (idle.length) await kickIdle(game, players, idle);
  else players.delete(winner === a.id ? b.id : a.id);
  return winner;
}

async function rps(game) {
  const players = await lobby(game, 'rps', '', ['مواجهات ثنائية عشوائية', 'اختيارك سري لين يختار خصمك',
    'الفائز يكمل والخاسر يطلع', 'آخر لاعب يبقى هو الفائز']);
  if (!players) return;
  const person = new Map(await Promise.all([...players].map(async ([id, name]) => [id, { id, name, avatar: await loadAvatar(game.avatars.get(id)) }])));
  let queue = shuffle([...players.keys()]);
  for (let round = 1; queue.length > 1 && !game.stopped; round++) {
    const pairs = [];
    while (queue.length > 1) pairs.push(queue.splice(0, 2).map(id => person.get(id)));
    const bye = queue.splice(0);
    await game.send(view(bracketCard(round, pairs, bye.map(id => person.get(id))), `${e('swords')} الجولة ${round}: ${pairs.length} مباراة`));
    await pause(game, 3000);
    for (let from = 0; from < pairs.length && !game.stopped; from += 4)
      queue.push(...await Promise.all(pairs.slice(from, from + 4).map((pair, k) => rpsMatch(game, players, pair, `المباراة رقم [${from + k + 1}] · الجولة ${round}`))));
    queue = shuffle([...queue.filter(Boolean), ...bye]);
    await pause(game, 2500);
  }
  if (!game.stopped) await win(game, queue[0], 'بطل حجرة ورقة مقص');
}

const mix = w => { let out = w; for (let k = 0; k < 10 && out === w; k++) out = shuffle([...w]).join(''); return out; };
export const QUIZ = {
  fast: () => { const w = draw('words', WORDS); return ['أسرع', w, 'اكتب الكلمة', w]; },
  split: () => { const w = draw('words', WORDS); return ['فكك', w, 'اكتب حروفها وبينها مسافات', [...w].join(' ')]; },
  join: () => { const w = draw('words', WORDS); return ['ادمج', [...w].join(' '), 'اجمع الحروف في كلمة', w]; },
  reverse: () => { const w = draw('words', WORDS); return ['اعكس', w, 'اكتبها بالمقلوب', [...w].reverse().join('')]; },
  order: () => { const w = draw('words', WORDS); return ['ترتيب', [...mix(w)].join(' '), 'رتب الحروف', w]; },
  fix: () => { const [bad, good] = draw('typos', TYPOS); return ['صحح', bad, 'اكتبها صح', good]; },
  math: () => { const a = 2 + Math.floor(Math.random() * 30), b = 2 + Math.floor(Math.random() * 12);
    return ['حساب', `\u2066${a} × ${b}\u2069`, 'اكتب الناتج', String(a * b)]; },
  capital: () => { const [c, city] = draw('capitals', CAPITALS); return ['عواصم', c, 'اكتب العاصمة', city]; },
  flag: () => { const [code, c] = draw('flags', FLAGS); return ['أعلام', 'وش الدولة؟', 'وش دولة هالعلم؟', c, code]; },
  plural: () => { const [one, many] = draw('plurals', PLURALS); return ['جمع', one, 'اكتب الجمع', many]; },
  singular: () => { const [one, many] = draw('plurals', PLURALS); return ['مفرد', many, 'اكتب المفرد', one]; },
  company: () => { const [hint, name] = draw('companies', COMPANIES); return ['شركات', hint, 'اكتب اسم الشركة', name]; },
  translate: () => { const [en, ar] = draw('translations', TRANSLATIONS); return ['ترجمة', en, 'ترجمها للعربي', ar]; },
};

// نتجاهل التشكيل والتطويل والمسافات الزائدة ونقبل الأرقام العربية
export function normalize(text, loose = false) {
  const s = text.normalize('NFKC')
    .replace(/[\u064B-\u065F\u0670\u0640\u200B-\u200F\u061C]/g, '')
    .replace(/[٠-٩۰-۹]/g, d => String(d.charCodeAt(0) & 15))
    .trim().replace(/\s+/g, ' ');
  // في العواصم والأعلام نتساهل بالهمزة والتاء المربوطة
  return loose ? s.replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي') : s;
}

const quiz = key => async game => {
  const [, shown, hint, answer, code] = QUIZ[key](), title = GAMES[key].name;
  const picture = code && await loadImage(Buffer.from(readFileSync(require.resolve(`flag-icons/flags/4x3/${code}.svg`), 'utf8')
    .replace('<svg ', '<svg width="640" height="480" ')));
  const question = await game.send(view(scene(key, title, shown, picture), `${hint} (${sec(game, 20)} ثانية)`));
  const asked = question?.createdTimestamp ?? Date.now();
  if (game.stopped) return;
  const loose = ['capital', 'flag', 'company', 'translate', 'plural', 'singular'].includes(key);
  const found = await new Promise(resolve => {
    const col = game.channel.createMessageCollector({
      filter: m => !m.author.bot && canPlay(game.guildId, m.member) && normalize(m.content, loose) === normalize(answer, loose), max: 1, time: 20_000 * (game.scale ?? 1) });
    game.collectors.add(col);
    col.on('end', all => { game.collectors.delete(col); resolve(all.first()); });
  });
  if (game.stopped) return;
  if (!found) { await game.channel.send(`${e('clock')} انتهى الوقت، الإجابة: **${answer}**`); return; }
  // الوقت من توقيت ديسكورد للرسالتين، مو من سرعة جهاز البوت
  const seconds = Math.max(0, ((found.createdTimestamp ?? Date.now()) - asked) / 1000).toFixed(2);
  const style=gameStyle(game,found.author.id,found.member);
  const image=style.win||style.frame||style.badge ? winnerCard(found.member?.displayName??found.author.username,'أسرع إجابة',reward(game.size),await loadAvatar(found.author.displayAvatarURL?.({extension:'png',size:128})),style):undefined;
  if(game.stopped)return;
  await game.channel.send(box({ image,thumb: image?undefined:found.author.displayAvatarURL?.({ extension: 'png', size: 128 }),
    text: `## ${e('cup')} مبروك ${at(found.author.id)}\nالإجابة: **${answer}**\n${e('clock')} الوقت: **${seconds}** ثانية | **+${reward(game.size)}** نقطة` }));
  addPoints(game, [found.author.id]);
  return found.author.id;
};

// السؤال داخل التصميم نفسه، بدون نص ولا كونتينر
async function cut(game) {
  await game.send(view(questionCard('كت تويت', draw('cut', CUT)), ''));
}

async function wyr(game) {
  await game.send(view(choiceCard(draw('wyr', WYR)), ''));
}

const SHOP_GAMES = () => [...new Set(Object.values(ITEMS).map(x => x.game))];
const menu = (id, placeholder, options) => new ActionRowBuilder().addComponents(
  new StringSelectMenuBuilder().setCustomId(id).setPlaceholder(placeholder).addOptions(options.map(o=>({
    ...o, emoji:emojiData(id==='period'?'clock':ITEMS[o.value]?.icon??o.value)
  }))));

const wallets = i => [
  { label: 'نقاط الروليت', points: balance(db, i.guildId, i.user.id, 'roulette') },
  { label: 'نقاط الألعاب', points: balance(db, i.guildId, i.user.id, 'general') },
];
const ownerOnly = user => c => {
  if (c.user.id === user) return true;
  note(c, 'هذي القائمة لصاحبها. اكتب الأمر بنفسك.');
  return false;
};
// بعد دقيقتين نشيل الأزرار بدل ما تعطي "فشل التفاعل"
const expire = (col, i, last, command) => col.on('end', () =>
  i.editReply(view(last(), `${e('clock')} انتهت المهلة، اكتب /${command} من جديد`)).catch(console.error));

async function shop(i, start = 'roulette') {
  await i.deferReply({ flags: MessageFlags.Ephemeral });
  const user = i.user.id, games = SHOP_GAMES();
  if (!games.length) return i.editReply({ content: `${e('stop')} الخصائص مطفية حالياً.` });
  let key = games.includes(start) ? start : games[0], image;
  const screen = text => {
    const items = itemsOf(key);
    image = itemCards({ mode: 'shop', title: `متجر ${GAMES[key].name}`, wallets: wallets(i),
      points: balance(db, i.guildId, user, key),
      items: items.map(([k, x]) => ({ ...x, owned: owned(db, i.guildId, user, k) })) });
    return view(image, mark('shop',text), [
      menu('buy', 'اختر الخاصية للشراء', items.map(([k, x]) => ({ label: x.name, description: `${x.price} نقطة`, value: k }))),
      menu('tab', 'متجر لعبة ثانية', games.map(g => ({ label: GAMES[g].name, value: g }))),
    ]);
  };
  await i.editReply(screen('اختر من القائمة'));
  const col = (await i.fetchReply()).createMessageComponentCollector({ time: 120_000, filter: ownerOnly(user) });
  col.on('collect', async c => {
    let text = 'اختر من القائمة';
    if (c.customId === 'tab') key = c.values[0];
    else {
      const ok = buy(db, i.guildId, user, c.values[0]);
      if (ok) save();
      text = ok ? `اشتريت ${ITEMS[c.values[0]].name} ${e('check')}` : 'رصيدك ما يكفي.';
    }
    await c.update(screen(text)).catch(console.error);
  });
  expire(col, i, () => image, 'shop');
}

async function bag(i, start) {
  await i.deferReply({ flags: MessageFlags.Ephemeral });
  const user = i.user.id, games = SHOP_GAMES();
  let key = start ?? 'all', page = 0, image;
  const screen = () => {
    const mine = itemsOf(key === 'all' ? null : key).filter(([k]) => owned(db, i.guildId, user, k));
    const pages = Math.max(1, Math.ceil(mine.length / 5));
    page = Math.min(page, pages - 1);
    image = itemCards({ mode: 'bag', title: key === 'all' ? 'حقيبتي' : `حقيبة ${GAMES[key].name}`, page, pages,
      wallets: wallets(i),
      items: mine.slice(page * 5, page * 5 + 5).map(([k, x]) =>
        ({ ...x, label: GAMES[x.game].name, count: owned(db, i.guildId, user, k) })) });
    const rows = [menu('tab', 'اختر اللعبة',
      [{ label: 'الكل', value: 'all' }, ...games.map(g => ({ label: GAMES[g].name, value: g }))])];
    if (pages > 1) rows.push(new ActionRowBuilder().addComponents(
      button('prev', 'السابق').setDisabled(page === 0), button('next', 'التالي').setDisabled(page === pages - 1)));
    return view(image, `${e('bag')} عندك ${mine.length} خاصية`, rows);
  };
  await i.editReply(screen());
  const col = (await i.fetchReply()).createMessageComponentCollector({ time: 120_000, filter: ownerOnly(user) });
  col.on('collect', async c => {
    if (c.customId === 'tab') { key = c.values[0]; page = 0; }
    else page += c.customId === 'next' ? 1 : -1;
    await c.update(screen()).catch(console.error);
  });
  expire(col, i, () => image, 'bag');
}

async function frameShop(i) {
  const g = i.guildId, u = i.user.id;
  const screen = status => {
    const p = passport(db,g,u);
    const style=look(db,g,u,rankOfMember(i.guild,u,i.member));
    const buttons = frames.map(([key,name,,cost]) => {
      const price = p.owned.includes(key) ? 0 : cost;
      return button(key, name + (price ? ' • شراء بـ '+price : ' • تفعيل'), price ? ButtonStyle.Primary : ButtonStyle.Secondary)
        .setDisabled((!style.frame && key === p.frame[0]) || price > balance(db,g,u,'general'));
    });
    const special=available(db,g,u,rankOfMember(i.guild,u,i.member)).frame;
    return box({text:['## '+e('frames')+' إطارات الملف  •  '+(style.frame?.title??p.frame[1]),'الإطارات الخاصة من /style  •  '+(special.map(x=>e(x.id)+' '+x.title).join('  ')||'ما عندك إطار خاص بعد'), 'رصيد الألعاب **'+balance(db,g,u,'general')+'** — الشراء دائم ويُفعّل الإطار فورًا.\n'+status],
      rows:rowsOf(buttons)});
  };
  const sent = await i.reply(screen('اختر إطارك'));
  const msg = i.prefix ? sent : await i.fetchReply();
  const col = msg.createMessageComponentCollector({time:90000,filter:ownerOnly(u)});
  col.on('collect', async c => {
    if (!canPlay(g,c.member)) return note(c,'تحتاج رتبة اللعب.');
    const result = equip(db,g,u,c.customId);
    if (result) save();
    await c.update(screen(result ? e('check')+' تم تفعيل '+result.name : e('warn')+' رصيدك ما يكفي')).catch(console.error);
  });
  col.on('end',()=>msg.edit(box({text:e('clock')+' انتهت المهلة. إطارك الحالي **'+(look(db,g,u,rankOfMember(i.guild,u,i.member)).frame?.title??passport(db,g,u).frame[1])+'**'})).catch(console.error));
}

async function profile(i) {
  await i.deferReply();
  const member = i.options.getMember('member') ?? i.member, user = member.id ?? i.user.id;
  const xp = db.scores[i.guildId]?.[user] ?? 0, level = levelOf(xp), { daily } = missions(db, i.guildId, user, { off: settingsOf(i.guildId).off });
  season(db, i.guildId);
  save();
  const champion = db.champions?.[i.guildId];
  const image = profileCard({ player:{...passport(db,i.guildId,user),style:look(db,i.guildId,user,rankOfMember(i.guild,user,member))}, name: member.displayName,
    avatar: await loadAvatar(member.displayAvatarURL?.({ extension: 'png', size: 256 })),
    level, rank: rankOf(level), xp, floor: need(level), next: need(level + 1),
    roulette: balance(db, i.guildId, user, 'roulette'), general: balance(db, i.guildId, user, 'general'),
    task: daily.task ? { ...daily.task, progress: daily.n, done: false } : { text: 'خلصت مهام اليوم', goal: 1, reward: 0, progress: 1, done: true } });
  await i.editReply(view(image, `${e('profile')} ${at(user)}${champion?.user === user ? `\n${e('cup')} بطل موسم ${champion.month}` : ''}`));
}

// إحصائيات تفاعلية: المدة + نوع (أو أكثر) + عضو
async function stats(i) {
  await i.deferReply();
  const owner = i.user.id, nameOf = key => GAMES[key]?.name ?? key;
  let days = 7, offset = 0, details = false, member = i.options.getMember('member')?.id ?? null, image;
  if (!member && !i.options.getBoolean('server')) member = owner;
  let types = member ? ['mine'] : ['games', 'winners'];
  const people=new Map();
  const fetchMember = id => {
    if (!people.has(id)) people.set(id, i.guild.members.fetch(id).catch(()=>null));
    return people.get(id);
  };
  const screen = async () => {
    const d=overview(db,i.guildId,{days,member,offset,nameOf,members:i.guild.memberCount});
    const period = offset ? 'فترة سابقة' : !days ? 'كل المدة' : days===1 ? 'اليوم' : 'آخر '+days+' يوم';
    const focus=member??d.champion?.[0];
    const person=focus ? await fetchMember(focus) : null;
    const leader=person?.displayName??(focus?'عضو سابق':'');
    const title=member?'إحصائيات '+leader:'إحصائيات '+i.guild.name;
    if(details) {
      const data=report(db,i.guildId,{days,member,types,nameOf,offset});
      await Promise.all(data.sections.flatMap(section=>section.rows).map(async row=>{
        if(row.user) row.label=(await fetchMember(row.user))?.displayName??'عضو سابق';
      }));
      image=statsCard({title,period:days?d.from+'  –  '+d.to:period,...data});
    } else {
      const avatar=await loadAvatar(person?.displayAvatarURL?.({extension:'png',size:128}));
      image=dashboard(d,{name:title,leader,avatar,period});
    }
    const notes=[e('chart')+' **'+period+'**  •  توقيت UTC'];
    if(member){
      notes.push(e('profile')+' النشاط يشمل المشاركات الجماعية والفوز في الألعاب المفتوحة. نسبة الفوز للجماعي فقط  •  طرد للخمول '+d.mine.idle);
    } else {
      notes.push(e('users')+' المشاركات الجماعية '+d.played+'  •  بطولات السرعة '+d.cups+'  •  طرد للخمول '+d.idle);
      if(d.topWins) {
        const first=await fetchMember(d.topWins[0]);
        const title=d.ties>1?'تعادل '+d.ties+' لاعبين على الصدارة':'الأكثر فوزًا';
        notes.push(e('cup')+' '+title+'  •  '+(first?.displayName??'عضو سابق')+'  •  '+d.topWins[1]+' فوز');
      }
      if(d.detailSince && d.detailSince>d.from) notes.push('بدأ رصد القنوات وساعة الذروة يوم '+d.detailSince);
      if(!d.detailSince) notes.push('يبدأ تسجيل القنوات والذروة مع أول جولة بعد التحديث.');
    }
    if(!member && d.retention!=null)notes.push(e('pass')+' عاد '+d.returning+' من '+d.priorActive+' لاعب من الفترة السابقة ('+d.retention+'%).');
    if(!member && d.championTies>1 && !details)notes.push('يتشارك '+d.championTies+' لاعبين صدارة النقاط العامة.');
    if(!member && !details)notes.push('النشط شارك في لعبة جماعية أو فاز في لعبة مفتوحة. النسبة من عدد الأعضاء الحالي.');
    if(d.previous!==null)notes.push(e('clock')+' الفترة السابقة  '+d.previous+'  •  الفرق  '+(d.count-d.previous));
    if(d.partial)notes.push('السجل اليومي متوفر من '+d.first+' فقط.');
    if(!days)notes.push('الرسم وأيام النشاط لآخر '+d.points.length+' يوم متاح. باقي الأرقام لكل المدة.');
    const kinds = member ? [['mine', 'ألعابه'], ['mywins', 'فوزه بكل لعبة'], ['myidle', 'طرده لعدم اللعب']]
      : [['games', 'أكثر الألعاب'], ['players', 'الأكثر لعباً'], ['winners', 'الأكثر فوزاً'], ['idle', 'الأكثر طرداً']];
    return { ...view(image,notes.join('\n'), [
      menu('period', `المدة: ${period}`, [[0, 'كل المدة'], [1, 'اليوم'], [7, 'آخر أسبوع'], [30, 'آخر شهر'], [90, 'آخر 3 شهور'], [-1, 'مدة مخصصة (أيام)']]
        .map(([value, label]) => ({ value: `${value}`, label }))),
      new ActionRowBuilder().addComponents(new StringSelectMenuBuilder().setCustomId('types').setPlaceholder('نوع الإحصائيات (تقدر تختار أكثر من واحد)')
        .setMinValues(1).setMaxValues(Math.min(3, kinds.length)).addOptions(kinds.map(([value, label]) => ({ value, label, emoji:emojiData(value==='mine'?'games':value), default: types.includes(value) })))),
      new ActionRowBuilder().addComponents(new UserSelectMenuBuilder().setCustomId('member').setPlaceholder('إحصائيات عضو معين')),
      new ActionRowBuilder().addComponents(
        button('older','أقدم').setDisabled(!d.hasOlder),button('newer','أحدث').setDisabled(!offset),
        button('details',details?'الملخص':'الترتيب',ButtonStyle.Primary,'chart'),
        button('server','السيرفر').setDisabled(!member),button('mine','إحصائياتي').setDisabled(member===owner)),
    ]),allowedMentions:{parse:[]} };

  };
  await i.editReply(await screen());
  const col = (await i.fetchReply()).createMessageComponentCollector({ time: 180_000, filter: ownerOnly(owner) });
  let updating=false;
  col.on('collect', async c => {
    if(updating) return c.deferUpdate().catch(console.error);
    updating=true;
    try {
      if (c.customId === 'period' && c.values[0] === '-1') {
        const got = await prompt(c, `days${i.id}`, 'مدة مخصصة', 'كم يوم؟ (1 - 365)');
        if (!got) return;
        const n = Number(normalize(got.text));
        if (!Number.isInteger(n) || n < 1 || n > 365) return await note(got.sent, 'اكتب رقم من 1 إلى 365.');
        days = n; offset=0;
        await got.sent.deferUpdate();
        return await i.editReply(await screen());
      }
      await c.deferUpdate();
      if (c.customId === 'period') { days = Number(c.values[0]); offset=0; }
      if (c.customId === 'details') details=!details;
      if (c.customId === 'older' && overview(db,i.guildId,{days,offset}).hasOlder) offset+=days;
      if (c.customId === 'newer') offset=Math.max(0,offset-days);
      if (c.customId === 'mine') { member=owner; types=['mine']; details=false; }
      if (c.customId === 'types') {types = c.values; details=true;}
      if (c.customId === 'member') { member = c.values[0]; types = ['mine']; details=false; }
      if (c.customId === 'server') { member = null; types = ['games', 'winners']; details=false; }
      await i.editReply(await screen());
    } catch (error) { console.error(error); } finally { updating=false; }
  });
  col.on('end', () => i.editReply(view(image, `${e('clock')} انتهت المهلة، اكتب الأمر من جديد`)).catch(console.error));
}

async function win(game, userId, why) {
  if (!userId) return game.channel.send(mark('stop','ما بقى أحد يلعب، انتهت اللعبة بدون فائز.'));
  const points = addPoints(game, [userId]);
  const member = await game.channel.guild?.members.fetch(userId).catch(() => null);
  const avatar = await loadAvatar(member?.displayAvatarURL?.({ extension: 'png', size: 256 }));
  await game.send(box({ image: winnerCard(member?.displayName ?? 'الفائز', why, points, avatar,gameStyle(game,userId,member)),
    text: `## ${e('cup')} مبروك الفوز ${at(userId)}\n${e('bolt')} ${why} | **+${points}** نقطة` }));
}

// ---------- الأوامر ----------
const group = (name, run) => ({ name, run, staff: true });
const GAMES = {
  roulette: group('روليت', roulette), rroulette: group('عكسي', rroulette), chairs: group('كراسي', chairs), xo: group('إكس أو', xo), hide: group('هايد', hide),
  mafia: group('مافيا', mafia), spy: group('برا السالفة', spy), mines: group('لغم', mines), race: group('سابق', race),
  rps: { ...group('حجرة ورقة مقص', rps), min: 2 },
  ...Object.fromEntries(Object.entries({ fast: 'أسرع', split: 'فكك', join: 'ادمج', reverse: 'اعكس', order: 'ترتيب',
    fix: 'صحح', math: 'حساب', capital: 'عواصم', flag: 'أعلام',
    plural: 'جمع', singular: 'مفرد', company: 'شركات', translate: 'ترجمة' }).map(([key, name]) => [key, group(name, quiz(key))])),
  cut: { ...group('كت', cut), chat: true },
  wyr: { ...group('لو خيروك', wyr), chat: true },
};
// نقاط متفاوتة لكل لاعب (ألعاب الجولات)
async function award(game, points) {
  if (game.stopped) return;
  const news = [];
  seasonNews(game.guildId, news);
  settle(db, game, points, credit, progress, news);
  save();
  const best=Math.max(0,...points.values());
  if(best>0)await groupEffects(game,[...points].filter(([id,n])=>n===best && id!==game.shownWinner).map(([id])=>id));
  if (news.length) return game.channel.send(news.join('\n').slice(0, 2000));
}
// نتيجة تصويت اللاعبين على كلمة: تنضاف للقائمة أو تنحفظ مرفوضة
function learn(list, word, ok) {
  const cfg = configOf(guildId());
  if (ok) (cfg.lists ??= {})[list] = [...LISTS[list], word];
  else ((cfg.rejected ??= {})[list] ??= []).push(bare(word));
  apply(guildId(), cfg);
  save();
}
const isRejected = (list, word) => Boolean(configOf(guildId()).rejected?.[list]?.includes(bare(word)));
const extra = party({ gameStyle,off, serverIcon, kickIdle, learn, isRejected, lobby, listen, view, plain, note, button, rowsOf, pause, sec, award, canPlay, pickMenus, rand, shuffle, e, tags, reward, draw });
for (const [key, name, min] of [['teams', 'معركة الأسئلة'], ['troulette', 'فرق'], ['price', 'منتجات', 2], ['country', 'خمن الدولة', 2],
  ['replica', 'ريبلكا', 2], ['bomb', 'بومب', 2], ['chain', 'سلسلة', 2], ['cipher', 'شفرة', 2], ['bluff', 'خداع', 3],
  ['auction', 'المزاد', 2], ['facts', 'حقيقة أو كذبة', 2], ['year', 'خمن السنة', 2], ['connect4', 'توصيل', 2]]) GAMES[key] = { ...group(name, extra[key]), min };
GAMES.cup = group('بطولة السرعة', game => cup(game,{
  celebrate:ids=>groupEffects(game,ids),
  available: () => Object.keys(QUIZ).filter(k=>!settingsOf(game.guildId).off.includes(k)),
  pause,
  play: async (key,round) => {
    const sub = Object.create(game);
    sub.key = key;
    sub.send = payload => game.send({ ...payload, content:e('cup')+' **بطولة السرعة  •  '+round+' / 5**\n'+(payload.content??'') });
    const id = await quiz(key)(sub);
    if (!game.stopped) { ran(db,game.guildId,key,game.channel.id); save(); }
    return typeof id === 'string' ? id : null;
  },
}));
GAMES.cup.open=true;
GAMES.wordle = { ...group('وردل', extra.wordle), open: true };
const choices = Object.entries(GAMES).map(([value, g]) => ({ name: g.name, value }));
const commands = [
  new SlashCommandBuilder().setName('style').setDescription('تخصيص الشارة والإطار والدخولية وتأثير الفوز'),
  new SlashCommandBuilder().setName('honors').setDescription('منح وسحب تكريمات السيرفر')
    .addUserOption(o=>o.setName('member').setDescription('العضو'))
    .addStringOption(o=>o.setName('id').setDescription('معرّف حساب ديسكورد بدل المنشن')),
  new SlashCommandBuilder().setName('clan').setDescription('العشائر وترتيبها')
    .addStringOption(o=>o.setName('action').setDescription('الإجراء').addChoices(
      {name:'إنشاء',value:'create'},{name:'طلب انضمام',value:'join'},{name:'خروج',value:'leave'},{name:'الترتيب',value:'list'},
      {name:'طلبات (للقائد)',value:'requests'},{name:'طرد (للقائد)',value:'kick'},{name:'نقل القيادة',value:'transfer'},{name:'حذف عشيرة (للإدارة)',value:'delete'}))
    .addUserOption(o=>o.setName('member').setDescription('العضو (للطرد ونقل القيادة)'))
    .addStringOption(o=>o.setName('name').setDescription('اسم العشيرة').setMaxLength(16)),
  new SlashCommandBuilder().setName('event').setDescription('عرض موعد الفعالية أو جدولتها في هذه القناة')
    .addStringOption(o=>o.setName('game').setDescription('اللعبة').setAutocomplete(true))
    .addIntegerOption(o=>o.setName('amount').setDescription('بعد كم دقيقة؟').setMinValue(1).setMaxValue(10080))
    .addBooleanOption(o=>o.setName('cancel').setDescription('إلغاء الموعد')),
  new SlashCommandBuilder().setName('daily').setDescription('استلم مكافأة اليوم'),
  new SlashCommandBuilder().setName('badges').setDescription('شاراتك وتقدمك'),
  new SlashCommandBuilder().setName('frames').setDescription('إطارات الملف الشخصي'),
  new SlashCommandBuilder().setName('play').setDescription('ابدأ لعبة')
    .addStringOption(o => o.setName('game').setDescription('اللعبة').setRequired(true).setAutocomplete(true)),
  new SlashCommandBuilder().setName('top').setDescription('قائمة المتصدرين')
    .addStringOption(o => o.setName('game').setDescription('متصدرين لعبة معينة').setAutocomplete(true))
    .addBooleanOption(o => o.setName('week').setDescription('متصدرين هذا الأسبوع'))
    .addBooleanOption(o => o.setName('season').setDescription('متصدرين موسم هذا الشهر')),
  new SlashCommandBuilder().setName('stats').setDescription('الإحصائيات')
    .addUserOption(o => o.setName('member').setDescription('عضو ثاني'))
    .addBooleanOption(o => o.setName('server').setDescription('إحصائيات السيرفر')),
  new SlashCommandBuilder().setName('tasks').setDescription('مهامك وتحدياتك'),
  new SlashCommandBuilder().setName('setup').setDescription('إعداد البوت خطوة خطوة'),
  new SlashCommandBuilder().setName('profile').setDescription('مستواك ومهمة اليوم')
    .addUserOption(o => o.setName('member').setDescription('عضو ثاني')),
  new SlashCommandBuilder().setName('help').setDescription('قائمة الألعاب'),
  new SlashCommandBuilder().setName('guide').setDescription('شرح لعبة')
    .addStringOption(o => o.setName('game').setDescription('اللعبة').setRequired(true).setAutocomplete(true)),
  new SlashCommandBuilder().setName('stop').setDescription('إيقاف اللعبة'),
  new SlashCommandBuilder().setName('settings').setDescription('إعدادات البوت')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
    .addRoleOption(o => o.setName('role').setDescription('رتبة مسؤولي الألعاب'))
    .addChannelOption(o => o.setName('channel').setDescription('قصر الألعاب على قناة'))
    .addStringOption(o => o.setName('toggle').setDescription('تشغيل أو إيقاف لعبة').setAutocomplete(true))
    .addStringOption(o => o.setName('prefix').setDescription('رمز الأوامر الكتابية').setMaxLength(3))
    .addBooleanOption(o => o.setName('reset').setDescription('مسح الإعدادات')),
  new SlashCommandBuilder().setName('panel').setDescription('لوحة التحكم'),
  new SlashCommandBuilder().setName('vote').setDescription('تصويت على اللعبة الجاية'),
  new SlashCommandBuilder().setName('points').setDescription('نقاطك'),
  new SlashCommandBuilder().setName('addpoints').setDescription('أضف نقاط لعضو')
    .addUserOption(o => o.setName('member').setDescription('العضو').setRequired(true))
    .addIntegerOption(o => o.setName('amount').setDescription('العدد').setMinValue(1).setMaxValue(100000).setRequired(true))
    .addStringOption(o => o.setName('wallet').setDescription('الرصيد').addChoices({ name: 'الألعاب', value: 'general' }, { name: 'الروليت', value: 'roulette' })),
  new SlashCommandBuilder().setName('transfer').setDescription('حول نقاط لعضو')
    .addUserOption(o => o.setName('member').setDescription('العضو').setRequired(true))
    .addIntegerOption(o => o.setName('amount').setDescription('العدد').setMinValue(1).setRequired(true))
    .addStringOption(o => o.setName('wallet').setDescription('الرصيد').addChoices({ name: 'الألعاب', value: 'general' }, { name: 'الروليت', value: 'roulette' })),
].map(c => c.setContexts(0).toJSON());

const shopChoices = choices.filter(c => itemsOf(c.value).length);
commands.push(
  new SlashCommandBuilder().setName('shop').setDescription('متجر الخصائص').setContexts(0)
    .addStringOption(o => o.setName('game').setDescription('اللعبة').addChoices(...shopChoices)).toJSON(),
  new SlashCommandBuilder().setName('bag').setDescription('حقيبتك').setContexts(0)
    .addStringOption(o => o.setName('game').setDescription('اللعبة').addChoices(...shopChoices)).toJSON());

const running = new Map();

for (const [key, g] of Object.entries(GAMES)) if (g.staff && !g.chat && !g.open && !QUIZ[key]) g.players = ['roulette', 'rroulette', 'troulette'].includes(key) ? ROULETTE_MAX : key === 'bluff' ? 20 : MAX;
// اسم كل لعبة حسب السيرفر. خيارات السلاش العامة تبقى بالأسماء الأصلية
for (const [key, g] of Object.entries(GAMES)) {
  const original = g.name;
  Object.defineProperty(g, 'name', { enumerable: true, get: () => db.configs?.[guildId()]?.games?.[key]?.name ?? original });
}
function stopGame(game) {
  game.stopped = true;
  game.abort.abort();
  halt(game);
}
const status = () => client.user?.setPresence({ activities: db.status ? [{ name: db.status, state: db.status, type: 4 }] : [] });
const context = { db, save, GAMES, settingsOf, configOf, running, stop: stopGame, status };

// ---------- أوامر البرفكس ----------
export const PREFIX = '_';
const ALIASES = {
  honors:['تكريم','اوسمة'], style:['مظهري','تأثيراتي'], cup:['بطولة'], event:['فعالية'], clan:['عشيرة','عشائر'],
  daily: ['يومي','يومية'], badges: ['شارات','انجازات'], frames: ['إطارات','اطار','مظاهر'],
  roulette: ['روليت'], rroulette: ['عكسي'], chairs: ['كراسي'], xo: ['اكس', 'إكس'], hide: ['هايد'], mafia: ['مافيا'], spy: ['سالفة', 'برا'],
  mines: ['لغم'], race: ['سابق', 'سباق'], rps: ['حجرة'], fast: ['أسرع'], split: ['فكك'], join: ['ادمج'], reverse: ['اعكس'],
  order: ['ترتيب'], fix: ['صحح'], math: ['حساب'], capital: ['عواصم'], flag: ['أعلام'],
  plural: ['جمع'], singular: ['مفرد'], company: ['شركات'], translate: ['ترجمة'], cut: ['كت'], vote: ['تصويت'],
  teams: ['فريقين', 'معركة'], troulette: ['روليت-الفرق', 'فرق'], price: ['منتجات'], country: ['دولة', 'خمن'], replica: ['ريبلكا'],
  bomb: ['بومب'], chain: ['سلسلة'], cipher: ['شفرة'], bluff: ['خداع'], connect4: ['توصيل'], points: ['نقاطي'], transfer: ['تحويل'], addpoints: ['اضافة', 'أضف'],
  shop: ['متجر'], bag: ['حقيبة', 'حقيبتي'], top: ['توب', 'متصدرين'], profile: ['ملف', 'ملفي'], help: ['مساعدة', 'اوامر', 'هيلب'], guide: ['شرح'], stop: ['ايقاف', 'وقف'],
  wordle: ['وردل'], auction: ['مزاد', 'المزاد'], facts: ['حقيقة', 'كذبة'], year: ['سنة', 'السنة'], wyr: ['خيروك'],
  tasks: ['مهام', 'مهامي', 'تحديات'], setup: ['اعداد'], stats: ['احصائيات', 'احصاءات'],
};
const WORD = new Map(Object.entries(ALIASES).flatMap(([key, names]) => [key, ...names].map(n => [normalize(n, true), key])));
// ترجع { name, args } أو null إذا ما كانت أمر
export function parsePrefix(content, prefix) {
  if (!content.startsWith(prefix)) return null;
  const [word = '', ...args] = content.slice(prefix.length).trim().split(/\s+/);
  let name = WORD.get(normalize(word.toLowerCase(), true));
  if (word === 'لو' && args[0] === 'خيروك') { name = 'wyr'; args.shift(); }
  if (name === 'roulette' && args[0] && normalize(args[0], true) === 'الفرق') { name = 'troulette'; args.shift(); }
  return name ? { name, args } : null;
}
// يحول الرسالة لنفس شكل أمر السلاش
function fromMessage(m, { name, args }) {
  const isGame = Boolean(GAMES[name]);
  const rest = args.filter(a => !a.startsWith('<@')).map(a => WORD.get(normalize(a.toLowerCase(), true)));
  const options = {
    id: name==='honors'?args.find(x=>/^\d{17,20}$/.test(x)):null,
    action: new Map([['انشاء','create'],['دخول','join'],['انضمام','join'],['خروج','leave'],['طلبات','requests'],['طرد','kick'],['قياده','transfer'],['قيادة','transfer'],['حذف','delete']]).get(normalize(args[0]??'',true))??'list',
    name:args[1]??'', cancel:normalize(args[0]??'',true)==='الغاء',
    game: isGame ? name : rest.find(k => GAMES[k]) ?? null,
    week: args.some(a => normalize(a, true) === 'اسبوع'),
    season: args.some(a => normalize(a, true) === 'موسم'),
    server: args.some(a => normalize(a, true) === 'سيرفر' || normalize(a, true) === 'السيرفر'),
    member: m.mentions.members?.find(x => x.id !== client.user?.id) ?? null,
    amount: Number(args.map(a => normalize(a)).find(a => /^\d{1,9}$/.test(a)) ?? 0),
    wallet: args.some(a => normalize(a, true) === 'روليت') ? 'roulette' : 'general',
  };
  let sent;
  const send = async data => {
    const payload = typeof data === 'string' ? { content: data } : data; // الرد النصي كان يطلع فاضي
    const temporary = Boolean(payload.flags & MessageFlags.Ephemeral); // الرسائل الخاصة تنمسح بعد شوي
    const message = await m.reply({ ...payload, flags: payload.flags & ~MessageFlags.Ephemeral || undefined,
      allowedMentions: { parse: [], repliedUser: false } });
    if (temporary && !payload.components) setTimeout(() => message.delete().catch(() => {}), 8000).unref();
    return message;
  };
  return {
    client:m.client, prefix: true, id: m.id, commandName: isGame ? 'play' : name, guildId: m.guildId, channelId: m.channelId,
    channel: m.channel, guild: m.guild, member: m.member, user: m.author, memberPermissions: m.member.permissions,
    options: { getUser:k=>options[k]?.user??null,getString: k => options[k] ?? null, getBoolean: k => options[k] ?? false, getMember: k => options[k] ?? null, getInteger: k => options[k] ?? null,
      getRole: () => null, getChannel: () => null },
    reply: send,
    deferReply: async () => {},
    editReply: async payload => (sent = sent ? await sent.edit({ ...payload, flags: payload.flags & ~MessageFlags.Ephemeral || undefined }) : await send({ ...payload, flags: payload.flags & ~MessageFlags.Ephemeral })),
    fetchReply: async () => sent,
  };
}

client.once(Events.ClientReady, async c => {
  const syncing = loadEmojis(c.application).catch(console.error);
  await c.application.commands.set(commands);
  for (const id of Object.keys(db.configs ?? {})) {
    await loadImages(id, ['bg', ...Object.keys(GAMES)]);
    apply(id, db.configs[id]);
  }
  status();
  const tick = () => {
    const due = takeDue(db);
    if (!due.length) return;
    save();
    for (const [g,ev] of due) inGuild(g,async()=>{
      const ch = await c.channels.fetch(ev.channel);
      if (!ch?.isTextBased() || ch.guildId!==g) return;
      const set = settingsOf(g);
      if (set.channel && set.channel!==ch.id) return;
      if (Date.now()-ev.at>300000 || running.has(ch.id) || !Object.hasOwn(GAMES,ev.key) || set.off.includes(ev.key))
        return ch.send(e('warn')+' تعذر بدء الفعالية بسبب التأخير أو انشغال القناة أو تعطيل اللعبة.');
      await runGame(ch,g,String(ev.at),ev.key);
    }).catch(console.error);
  };
  tick();
  setInterval(tick,10000).unref();
  await syncing;
  console.log(`M92 Arcade جاهز: ${c.user.tag}`);
});

// يفتح تصويت 30 ثانية وترجع اللعبة الأكثر أصوات
async function vote4game(i, set) {
  const keys = Object.keys(GAMES).filter(k => GAMES[k].players && !set.off.includes(k)).slice(0, 50);
  if (!keys.length) { await note(i,'ما فيه ألعاب جماعية مفعّلة للتصويت.'); return; }
  const poll = { stopped: false, collectors: new Set(), abort: new AbortController() };
  running.set(i.channelId, Object.assign(poll, { guildId: i.guildId }));
  try {
    await i.reply({ content: mark('vote','بدأ التصويت'), flags: i.prefix ? undefined : MessageFlags.Ephemeral });
    const votes = new Map(), count = k => [...votes.values()].filter(v => v === k).length;
    const thumb = i.guild?.iconURL?.({ extension: 'png', size: 256 }), ends = Math.ceil(Date.now() / 1000 + 30);
    const menus = () => [0, 25].filter(from => keys[from]).map(from =>
      menu(`game${from}`, from ? 'ألعاب أكثر' : 'اختر لعبة', keys.slice(from, from + 25).map(k => ({ label: GAMES[k].name, value: k }))));
    const screen = (footer, open) => ({ ...box({ thumb, rows: open ? menus() : [],
      // العنوان لحاله جنب شعار السيرفر، والقائمة تحته بعرض كامل عشان تصطف كل الأسطر
      text: [`## ${e('vote')} تصويت الألعاب\nاختر لعبتك من القائمة تحت`,
        keys.map((k, n) => `\`${String(n + 1).padStart(2, '0')}\` ${e(k)} ${GAMES[k].name} : \`${count(k)}\``).join('\n'), footer] }), allowedMentions: { parse: [] } });
    const msg = await i.channel.send(screen(`${e('clock')} ينتهي <t:${ends}:R>`, true));
    const refresh = batched(() => msg.edit(screen(`${e('clock')} ينتهي <t:${ends}:R>`, true)), 1200);
    let last;
    await listen(poll, msg, 30_000, async c => {
      if (!canPlay(i.guildId, c.member)) return note(c, `${e('warn')} ما عندك رتبة اللعب.`);
      votes.set(c.user.id, c.values[0]);
      last = refresh();
      await note(c, `${e('vote')} صوتك: ${GAMES[c.values[0]].name}`);
    });
    await last;
    if (poll.stopped) return;
    const best = Math.max(0, ...keys.map(count));
    const winner = best ? rand(keys.filter(k => count(k) === best)) : null;
    await msg.edit(screen(winner ? `${e('cup')} فازت **${GAMES[winner].name}** (${best})` : e('vote')+' ما أحد صوت.', false));
    return winner;
  } finally {
    running.delete(i.channelId);
  }
}

async function runGame(channel, guild, id, key) {
  const game = { key, channel, guildId: guild, stopped: false, collectors: new Set(), abort: new AbortController(),
    id, avatars: new Map(), scale: (configOf(guild).games?.[key]?.time ?? 100) / 100 };
  game.send = payload => game.channel.send(typeof payload==='string'?mark(game.key,payload)
    :payload);
  running.set(channel.id, game);
  try {
    await GAMES[key].run(game);
    // ألعاب الدخول ما تنحسب إلا إذا اكتمل العدد
    if (!game.stopped && (game.started || !GAMES[key].players)) { ran(db, guild, key, channel.id); save(); }
  } finally {
    running.delete(channel.id);
  }
  if (!game.stopped && !GAMES[key].chat) rematch(channel, guild, key).catch(console.error);
}

// زر "جولة ثانية": يضغطه اللي يقدر يلعب
async function rematch(channel, guild, key) {
  const message = await channel.send({ components: rowsOf([button('again', `جولة ثانية: ${GAMES[key].name}`, ButtonStyle.Primary,key)]) });
  if (!message?.createMessageComponentCollector) return;
  const col = message.createMessageComponentCollector({ time: 60_000 });
  let used = false;
  col.on('collect', async c => {
    const set = settingsOf(guild);
    if (!canPlay(guild, c.member)) return note(c, `${e('warn')} ما عندك رتبة اللعب.`);
    if (used || running.has(channel.id)) return note(c, 'فيه لعبة شغالة في هذي القناة.');
    if (set.off.includes(key) || (set.channel && set.channel !== channel.id)) return note(c, 'اللعبة غير متاحة هنا.');
    used = true;
    col.stop();
    const next = runGame(channel, guild, c.id, key);
    await c.update({ components: rowsOf([button('again', 'بدأت جولة ثانية').setDisabled(true)]) }).catch(console.error);
    await next.catch(async error => { console.error(error); await channel.send('صار خطأ في الجولة.').catch(() => {}); });
  });
  col.on('end', () => { if (!used) message.edit({ components: off(message.components) }).catch(() => {}); });
}

async function confirmTransfer(i, to, wallet, amount) {
  const from = i.user.id, name = wallet === 'roulette' ? 'الروليت' : 'الألعاب';
  const screen = (status, rows = []) => ({ ...box({ text: [`## ${e('transfer')} تحويل نقاط`,
    `من: ${at(from)}\nإلى: ${at(to)}\nالمبلغ: **${amount}** من رصيد ${name}`, status], rows }), allowedMentions: { parse: [] } });
  const sent = await i.reply(screen('متأكد؟ عندك 30 ثانية', [new ActionRowBuilder().addComponents(
    button('yes', 'تأكيد', ButtonStyle.Success, 'check'), button('no', 'إلغاء', ButtonStyle.Danger, 'cross'))]));
  const message = i.prefix ? sent : await i.fetchReply();
  const col = message.createMessageComponentCollector({ time: 30_000 });
  let done = false;
  col.on('collect', async c => {
    if (c.user.id !== from) return note(c, 'هذا التحويل مو لك.');
    if (done) return;
    done = true;
    col.stop();
    let status = `${e('cross')} انلغى التحويل`;
    if (c.customId === 'yes') { // الرصيد ممكن يتغير وقت الانتظار
      const ok = transfer(db, i.guildId, from, to, wallet, amount);
      if (ok) save();
      status = ok ? `${e('check')} تم التحويل` : `${e('cross')} رصيدك ما يكفي`;
    }
    await c.update(screen(status)).catch(console.error);
  });
  col.on('end', () => { if (!done) message.edit(screen(`${e('clock')} انتهت المهلة، ما انحول شي`)).catch(console.error); });
}

async function handle(i) {
  try {
    const set = settingsOf(i.guildId);
    const admin = i.memberPermissions.has(PermissionFlagsBits.Administrator) || isController(db, i.guildId, i.user.id);
    const staff = admin || hasRole(i.member, set.manage);
    if(['honors','style'].includes(i.commandName))return await wardrobe(context,i);
    if (i.commandName==='clan') {
      const action = i.options.getString('action')??'list';
      if (!['leave','delete'].includes(action) && !canPlay(i.guildId,i.member)) return await note(i,'تحتاج رتبة اللعب.');
      let result;
      if (action==='requests') result = await listRequests(i, db);
      else result = clan(db,i.guildId,i.user.id,action,i.options.getString('name')??'',
        { target: i.options.getUser?.('member')?.id ?? i.options.getMember?.('member')?.id, admin });
      if (action!=='list') save();
      if (result.request) result = await sendRequest(i.client, i.guild, result.request, i.member);
      return await i.reply({content:mark('clan',result),allowedMentions:{parse:[]}});
    }
    if (i.commandName==='event') {
      if (!staff) return await note(i,'للمسؤولين فقط.');
      const g=i.guildId, key=i.options.getString('game'), minutes=i.options.getInteger('amount');
      if (i.options.getBoolean('cancel')) {
        if (!db.events?.[g]) return await note(i,'ما فيه فعالية مجدولة.');
        delete db.events[g]; save();
        return await i.reply({content:mark('stop','تم إلغاء الفعالية.')});
      }
      if (key || minutes) {
        if (!Object.hasOwn(GAMES,key) || set.off.includes(key) || (set.channel && set.channel!==i.channelId))
          return await note(i,'اختر لعبة مفعّلة في روم الألعاب.');
        if (!schedule(db,g,i.channelId,key,minutes)) return await note(i,'تأكد أن ما عندك موعد سابق وحدد 1 إلى 10080 دقيقة.');
        save();
      }
      const ev=db.events?.[g];
      return await i.reply({content:ev?e('event')+' '+e(ev.key)+' **'+GAMES[ev.key].name+'** في <#'+ev.channel+'> <t:'+Math.floor(ev.at/1000)+':R>':e('event')+' ما فيه موعد. مثال: '+(set.prefix||PREFIX)+'فعالية بطولة 15',allowedMentions:{parse:[]}});
    }
    if (['daily','badges','frames'].includes(i.commandName)) {
      const g = i.guildId, u = i.user.id;
      if (i.commandName==='daily'&&!canPlay(g,i.member)) return await note(i,'تحتاج رتبة اللعب.');
      if (i.commandName === 'daily') {
        const {reward,streak} = claim(db,g,u);
        if (reward) save();
        const reset = Math.floor(new Date().setUTCHours(24,0,0,0)/1000);
        return await i.reply(box({text:[reward ? '## '+e('daily')+' مكافأة اليوم  •  +' + reward + ' نقاط ألعاب' : mark('daily','استلمت مكافأة اليوم بالفعل'),
          'الأيام المتتالية  **'+streak+'**  •  رصيد الألعاب  **'+balance(db,g,u,'general')+'**\nالمكافأة التالية <t:'+reset+':R>']}));
      }
      if (i.commandName === 'badges') {
        const p = passport(db,g,u);
        const owned=available(db,g,u,rankOfMember(i.guild,u,i.member));
        const sets=[...new Set(slots.flatMap(slot=>owned[slot]))];
        const achievementIcons=['bolt','swords','shield','games','daily','badges','compass','champ','cup','heart','bulb','points'];
        const honors=sets.map(pack=>e(pack.id)+' **'+pack.title+'**  •  '+slots.filter(k=>owned[k].includes(pack)).map(k=>parts[k]).join('، '));
        return await i.reply(box({text:['## '+e('badges')+' شاراتك  •  '+p.unlocked+' / '+p.badges.length,
          p.badges.map(([title,label,n,m],index) => (n>=m?e(achievementIcons[index]):e('box'))+' **'+title+'** — '+label+'  '+Math.min(n,m)+' / '+m).join('\n'), '### '+e('frames')+' مجموعاتك\n'+(honors.join('\n')||'ما عندك مجموعات بعد')+'\nاختر مظهرك من /style أو افتح الرحّالة عند 10 ألعاب مختلفة وبطل الساحة عند 100 فوز.']}));
      }
      return await frameShop(i);
    }
    if (i.commandName === 'help' || i.commandName === 'guide') {
      const prefix = set.prefix || PREFIX;
      let view;
      if (i.commandName === 'help') view = helpView(configOf(i.guildId).help, prefix, Object.keys(GAMES).filter(k => !set.off.includes(k) && !GAMES[k].chat)
        .map(k => ({ key:k, command: ALIASES[k][0], quiz: Boolean(QUIZ[k]) })));
      else {
        const key = i.options.getString('game');
        if (!key) return await note(i, `اكتب اسم اللعبة، مثل: ${prefix}شرح روليت`);
        view = guideView(GAMES[key].name, ALIASES[key][0], configOf(i.guildId).games?.[key]?.guide ?? GUIDES[key], prefix,key);
      }
      return await i.reply(i.prefix ? view : { ...view, flags: view.flags | MessageFlags.Ephemeral });
    }
    if (i.commandName === 'settings') {
      if (!admin) return await note(i, 'للإدارة فقط.');
      if (i.options.getBoolean('reset')) Object.assign(set, { manage: [], play: [], points: [], channel: null, off: [], prefix: PREFIX });
      const role = i.options.getRole('role')?.id;
      if (role && !set.manage.includes(role)) set.manage.push(role);
      set.channel = i.options.getChannel('channel')?.id ?? set.channel;
      set.prefix = i.options.getString('prefix')?.trim() || set.prefix;
      const key = i.options.getString('toggle');
      if (key) set.off = set.off.includes(key) ? set.off.filter(k => k !== key) : [...set.off, key];
      save();
      return await hidden(i, card(`${e('gear')} إعدادات البوت`,
        `${e('bolt')} البرفكس: \`${set.prefix || PREFIX}\`\n${e('swords')} رتب التشغيل: ${set.manage.map(id => `<@&${id}>`).join(' ') || 'الإدارة'}`,
        `${e('target')} القناة: ${set.channel ? `<#${set.channel}>` : 'كل القنوات'}\n${e('stop')} المتوقفة: ${set.off.map(k => GAMES[k]?.name).filter(Boolean).join('، ') || 'لا شيء'}`));
    }
    if (i.commandName === 'points') return await hidden(i, box({ thumb: i.user.displayAvatarURL?.({ extension: 'png', size: 128 }), text: [
      `## ${e('points')} نقاط ${at(i.user.id)}\nالمجموع: **${db.scores[i.guildId]?.[i.user.id] ?? 0}**`,
      `${e('roulette')} رصيد الروليت: **${balance(db, i.guildId, i.user.id, 'roulette')}**\n${e('games')} رصيد الألعاب: **${balance(db, i.guildId, i.user.id, 'general')}**`] }));
    if (i.commandName === 'stats') return await stats(i);
    if (i.commandName === 'tasks') {
      const { daily, weekly: challenge } = missions(db, i.guildId, i.user.id, { off: set.off });
      save();
      const part = (title, m) => {
        if (!m.task) return `### ${title}\n${e('check')} خلصت كل مهامك (${m.done}/${m.limit})، ارجع بعدين`;
        const filled = Math.floor(10 * m.n / m.task.goal);
        return `### ${title} — ${m.done + 1} من ${m.limit}\n**${m.task.text}**\n${'▰'.repeat(filled)}${'▱'.repeat(10 - filled)}  ${m.n}/${m.task.goal}\n${e('cup')} الجائزة: **${m.task.reward}** نقطة`;
      };
      return await hidden(i, box({ thumb: i.user.displayAvatarURL?.({ extension: 'png', size: 128 }),
        text: [`## ${e('tasks')} مهامك\n-# كل ما تخلص مهمة تطلع لك غيرها`, part(`${e('clock')} مهمة اليوم`, daily), part(`${e('swords')} تحدي الأسبوع`, challenge)] }));
    }
    if (i.commandName === 'setup') {
      if (!admin && i.guild?.ownerId !== i.user.id) return await note(i, 'للإدارة فقط.');
      return await setup(i, set, save, set.prefix || PREFIX);
    }
    if (i.commandName === 'addpoints') {
      if (!admin && !hasRole(i.member, set.points)) return await note(i, `${e('warn')} للمتحكمين والإدارة ورتبة النقاط فقط.`);
      const to = i.options.getMember('member'), amount = i.options.getInteger('amount');
      const wallet = i.options.getString('wallet') ?? 'general';
      if (!to || to.user.bot || !(amount > 0 && amount <= 100_000))
        return await note(i, `${e('text')} الطريقة: ${set.prefix || PREFIX}اضافة @عضو 10 (أضف "روليت" لرصيد الروليت)`);
      credit(i.guildId, to.id, wallet === 'roulette' ? 'roulette' : 'bonus', amount);
      save();
      const where = wallet === 'roulette' ? 'الروليت' : 'الألعاب';
      const channel = set.log && await i.guild?.channels.fetch(set.log).catch(() => null);
      await channel?.send({ content: `${e('points')} ${at(i.user.id)} أضاف ${amount} (${where}) لـ ${at(to.id)}`, allowedMentions: { parse: [] } }).catch(console.error);
      return await i.reply({ content: `${e('check')} انضافت **${amount}** نقطة (${where}) لـ ${at(to.id)}` });
    }
    if (i.commandName === 'transfer') {
      if (!canPlay(i.guildId, i.member)) return await note(i, `${e('warn')} ما عندك رتبة اللعب.`);
      const to = i.options.getMember('member'), amount = i.options.getInteger('amount');
      const wallet = i.options.getString('wallet') ?? 'general';
      if (!to || to.user.bot || to.id === i.user.id || !(amount > 0))
        return await note(i, `${e('text')} الطريقة: ${set.prefix || PREFIX}تحويل @عضو 10 (أضف "روليت" لرصيد الروليت)`);
      if (balance(db, i.guildId, i.user.id, wallet) < amount) return await note(i, 'رصيدك ما يكفي.');
      return await confirmTransfer(i, to.id, wallet, amount);
    }
    if (i.commandName === 'shop') return await shop(i, i.options.getString('game') ?? undefined);
    if (i.commandName === 'bag') return await bag(i, i.options.getString('game'));
    if (i.commandName === 'profile') return await profile(i);
    if (i.commandName === 'top') {
      await i.deferReply();
      const only = i.options.getString('game'), thisSeason = !only && i.options.getBoolean('season'), thisWeek = !only && !thisSeason && i.options.getBoolean('week');
      const scores = only ? Object.fromEntries(Object.entries(db.earned?.[i.guildId] ?? {})
        .filter(([, s]) => s[only]).map(([id, s]) => [id, s[only]])) : thisSeason ? season(db, i.guildId) : thisWeek ? weekly(db, i.guildId) : db.scores[i.guildId] ?? {};
      const top = Object.entries(scores).sort((x, y) => y[1] - x[1]).slice(0, 10);
      const rows = await Promise.all(top.map(async ([id, points]) => {
        const member = await i.guild.members.fetch(id).catch(() => null);
        return { name: member?.displayName ?? 'عضو سابق', points,
          avatar: await loadAvatar(member?.displayAvatarURL?.({ extension: 'png', size: 128 })) };
      }));
      return await i.editReply(view(scoreboard(rows), e(only||'cup')+' '+(only ? `أفضل 10 في ${GAMES[only].name}` : thisSeason ? 'أفضل 10 في موسم هذا الشهر' : thisWeek ? 'أفضل 10 هذا الأسبوع' : 'أفضل 10 في السيرفر')));
    }
    const current = running.get(i.channelId);
    let voted;
    if (i.commandName === 'vote') {
      if (!staff) return await note(i, 'للمسؤولين فقط.');
      if (current) return await note(i, 'فيه لعبة شغالة في هذي القناة.');
      if (set.channel && set.channel !== i.channelId) return await note(i, `${e('channel')} الألعاب في <#${set.channel}> فقط.`);
      voted = await vote4game(i, set);
      if (!voted || running.has(i.channelId)) return;
    }
    if (i.commandName === 'stop') {
      if (!staff) return await note(i, 'للمسؤولين فقط.');
      if (!current) return await note(i, 'ما فيه لعبة شغالة.');
      stopGame(current);
      return await i.reply({ content: `${e('stop')} تم إيقاف اللعبة` });
    }
    const key = voted ?? i.options.getString('game'), def = GAMES[key];
    if (!def) return await note(i, 'اختر لعبة من القائمة.');
    if (running.has(i.channelId)) return await note(i, 'فيه لعبة شغالة في هذي القناة.');
    if (set.channel && set.channel !== i.channelId) return await note(i, `${e('channel')} الألعاب في <#${set.channel}> فقط.`);
    if (set.off.includes(key)) return await note(i, 'هذي اللعبة متوقفة.');
    if (def.staff && !staff) return await note(i, 'هذي اللعبة يبدأها المسؤولين فقط.');
    if (!def.staff && !canPlay(i.guildId, i.member)) return await note(i, `${e('warn')} ما عندك رتبة اللعب.`);
    if (!i.prefix && !voted) { // السلاش لازم ينرد عليه، فنرد ونمسح
      await i.deferReply({ flags: MessageFlags.Ephemeral });
      await i.deleteReply().catch(console.error);
      if (running.has(i.channelId)) return;
    }
    await runGame(i.channel, i.guildId, i.id, key);
  } catch (error) {
    console.error(error);
    await i.channel?.send(e('warn')+' صار خطأ، تأكد من صلاحيات البوت في القناة.').catch(() => {});
  }
}

client.on(Events.InteractionCreate, i => {
  // أزرار طلبات العشيرة تجي من الخاص (بدون سيرفر)
  if (i.customId?.startsWith('clan:')) return clanButton(i, { client, db, save, canPlay, GAMES }).catch(console.error);
  if(/^(look:|hon:|pn:honors$)/.test(i.customId??''))return wardrobe(context,i).catch(console.error);
  if (i.isAutocomplete()) {
    const typed = i.options.getFocused();
    return i.respond(Object.entries(GAMES).filter(([, g]) => g.name.includes(typed)).slice(0, 25).map(([value, g]) => ({ name: g.name, value }))).catch(console.error);
  }
  if (i.commandName === 'panel' || i.customId?.startsWith('pn:')) return panel(context, i).catch(console.error);
  if (i.isChatInputCommand()) return handle(i);
});
client.on(Events.MessageCreate, m => {
  if (m.author.bot || !m.guildId || !m.member) return;
  const prefix = settingsOf(m.guildId).prefix || PREFIX;
  const mention = client.user && m.content.match(new RegExp(`^<@!?${client.user.id}>\\s*`));
  const command = parsePrefix(mention ? prefix + m.content.slice(mention[0].length) : m.content, prefix);
  if (command) return handle(fromMessage(m, command));
  trackChat(m);
});

// التفاعل: رسالة تنحسب كل 30 ثانية لكل عضو (ضد السبام)
const lastChat = new Map();
let pendingSave = null;
function trackChat(m) {
  const key = `${m.guildId}:${m.author.id}`, now = Date.now();
  if (m.content.trim().length < 3 || now - (lastChat.get(key) ?? 0) < 30_000 || !canPlay(m.guildId, m.member)) return;
  lastChat.set(key, now);
  const news = [];
  progress(m.guildId, m.author.id, 'chat', 1, news);
  if (news.length) { seasonNews(m.guildId, news); m.channel.send(news.join('\n').slice(0, 2000)).catch(console.error); }
  pendingSave ??= setTimeout(() => { pendingSave = null; save(); }, 10_000);
  pendingSave.unref?.();
}
for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => { if (!testing) save(); process.exit(0); });

client.on(Events.Error, console.error);
process.on('unhandledRejection', console.error);

if (!testing) client.login(process.env.DISCORD_TOKEN);
export { handle, context, roulette, chairs, xo, hide, mafia, spy, mines, race, rps, GAMES, commands };
