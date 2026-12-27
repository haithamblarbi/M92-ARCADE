// لوحة التحكم: كونتينر داخل ديسكورد. كل ضغطة تتحقق من الصلاحية من جديد
import {
  ActionRowBuilder, AttachmentBuilder, ButtonBuilder, ButtonStyle, ChannelSelectMenuBuilder, ChannelType, ContainerBuilder,
  MediaGalleryBuilder, MediaGalleryItemBuilder, MessageFlags, ModalBuilder, RoleSelectMenuBuilder, SeparatorBuilder,
  PermissionFlagsBits, StringSelectMenuBuilder, TextDisplayBuilder, TextInputBuilder, TextInputStyle, UserSelectMenuBuilder,
} from 'discord.js';
import { createRequire } from 'node:module';
import { C, lobbyCard, winnerCard } from './art.js';
import { e, emojiData, iconKey } from './emojis.js';
import { LISTS, OWNERS, apply, setImage } from './config.js';
import { SPY } from './data.js';
import { ITEMS, REWARD, balance } from './shop.js';
import { CHALLENGES, RANKS, TASKS, season, weekly } from './progress.js';

import { GUIDES, HELP, helpView } from './help.js';

const require = createRequire(import.meta.url);
const COLORS = { accent: 'شريط الكونتينر', blue: 'اللون الأساسي', ink: 'لون النص', paper: 'لون الورقة', silver: 'الفضي',
  gold: 'الذهبي', red: 'الأحمر', green: 'الأخضر', frame: 'إطار البطاقات', bgTop: 'الخلفية: أعلى', bgMid: 'الخلفية: وسط',
  bgBottom: 'الخلفية: أسفل', glow1: 'التوهج الأول', glow2: 'التوهج الثاني' };
const LIST_NAMES = { words: 'الكلمات', questions: 'أسئلة سابق', capitals: 'العواصم', flags: 'الأعلام', typos: 'صحح', spy: 'برا السالفة',
  plurals: 'جمع ومفرد', companies: 'شركات', translations: 'ترجمة', cut: 'كت',
  names: 'أسماء إنسان', animals: 'حيوانات', plants: 'نباتات', objects: 'جمادات', places: 'بلاد ومدن', products: 'منتجات', landmarks: 'صور الدول', bluff: 'أسئلة خداع',
  facts: 'حقيقة أو كذبة', years: 'خمن السنة', wyr: 'لو خيروك', wordle: 'وردل' };
const FORMATS = { words: 'كلمة في كل سطر', questions: 'سؤال | الصح | غلط | غلط | غلط', capitals: 'الدولة | العاصمة',
  flags: 'رمز الدولة (مثل sa) | اسمها', typos: 'الخطأ | الصح', spy: 'التصنيف | كلمة | كلمة | ...',
  plurals: 'المفرد | الجمع', companies: 'الوصف | الشركة', translations: 'الإنجليزي | العربي', cut: 'سؤال في كل سطر',
  names: 'اسم في كل سطر', animals: 'حيوان في كل سطر', plants: 'نبات في كل سطر', objects: 'جماد في كل سطر', places: 'مكان في كل سطر',
  products: 'المنتج | السعر | صفحة ويكيبيديا', landmarks: 'الدولة | صفحة ويكيبيديا', bluff: 'السؤال | الإجابة',
  facts: 'المعلومة | حقيقة أو كذبة', years: 'الحدث | السنة', wyr: 'سؤال في كل سطر', wordle: 'كلمة من 5 حروف' };

export const isController = (db, guildId, id) => OWNERS.includes(id) || Boolean(db.admins?.[guildId]?.includes(id));
// إضافة وحذف المتحكمين: ملاك البوت ومالك السيرفر
const isBoss = i => OWNERS.includes(i.user.id) || i.guild?.ownerId === i.user.id;
const canPanel = (db, i) => isController(db, i.guildId, i.user.id) || i.guild?.ownerId === i.user.id
  || Boolean(i.memberPermissions?.has(PermissionFlagsBits.Administrator));

const row = (...c) => new ActionRowBuilder().addComponents(...c);
const panelIcon = (id,label) => {
  const [kind,field] = id.split(':');
  if(kind==='toggle')return label==='تشغيل'?'check':'stop';
  if(kind==='reset')return 'pass';
  if(kind==='stopall')return 'stop';
  if(kind==='wipe')return 'trash';
  if(kind==='p')return NAV.find(v=>v[0]===field)?.[2]??'home';
  if(kind==='preview')return field==='win'?'cup':'preview';
  return ({game:'gear',steps:'text',image:'palette',guide:'guide',points:'points',brand:'text',del:'trash',
    add:'plus',reward:'points',tasks:'tasks',challenges:'target',ranks:'badges',help:'pen',
    prefix:'text',status:'bolt',nick:'profile'})[field]??'gear';
};
const btn = (id,label,style=ButtonStyle.Secondary,icon) => new ButtonBuilder()
  .setCustomId('pn:'+id).setLabel(label).setStyle(style).setEmoji(emojiData(icon??panelIcon(id,label)));
const pick = (id,placeholder,options) => row(new StringSelectMenuBuilder().setCustomId('pn:'+id).setPlaceholder(placeholder)
  .addOptions(options.slice(0,25).map(([value,label])=>({value,label:label.slice(0,100),
    emoji:emojiData(id==='color'?'palette':ITEMS[value]?.icon??iconKey(value)??(id==='deladmin'?'profile':'text'))}))));
const NAV = [['home', 'الرئيسية', 'home', 'ملخص البوت'], ['games', 'الألعاب', 'games', 'تشغيل، إيقاف، أعداد ووقت'], ['perms', 'رتب اللعب والتشغيل', 'swords', 'مين يلعب ومين يشغّل'],
  ['general', 'إعدادات عامة', 'gear', 'القناة والبرفكس والسجل'], ['points', 'نقاط الأعضاء', 'points', 'تعديل رصيد وخصائص'], ['admins', 'المتحكمين', 'users', 'مين يدخل البانل'],
  ['design', 'التصميم والألوان', 'palette', 'ألوان وصور وشعار'], ['content', 'الأسئلة والكلمات', 'quiz', 'إضافة وحذف'], ['shop', 'المتجر', 'shop', 'أسعار الخصائص'],
  ['rewards', 'الجوائز والرتب', 'badges', 'النقاط والمهام'], ['texts', 'نصوص المساعدة', 'pen', 'رسالة المساعدة']];
const navMenu = current => row(new StringSelectMenuBuilder().setCustomId('pn:nav').setPlaceholder('انتقل إلى قسم').addOptions(NAV.map(([value, label, icon, description]) => {
  const option = { value, label, description, default: value === current };
  return { ...option, emoji:emojiData(icon) };
})));
// الرئيسية: أزرار لكل الأقسام. باقي الصفحات: قائمة تنقل + زر رجوع
function box(title, text, rows = [], image, current) {
  const c = new ContainerBuilder().setAccentColor(parseInt(C.accent.slice(1), 16))
    .addTextDisplayComponents(new TextDisplayBuilder().setContent(`## ${title}\n${text}`.slice(0, 3800)));
  if (image) c.addMediaGalleryComponents(new MediaGalleryBuilder().addItems(new MediaGalleryItemBuilder().setURL('attachment://p.png')));
  c.addSeparatorComponents(new SeparatorBuilder());
  if (current === 'home') {
    const sections = NAV.slice(1).map(([key, label, icon], n) => btn(`p:${key}`, label, n < 3 ? ButtonStyle.Primary : ButtonStyle.Secondary, icon));
    c.addActionRowComponents(...[0, 5].map(from => row(...sections.slice(from, from + 5))));
  } else c.addActionRowComponents(...rows, navMenu(current), row(btn('p:home', 'الرئيسية', ButtonStyle.Success, 'home')));
  return { components: [c], files: image ? [new AttachmentBuilder(image, { name: 'p.png' })] : [], attachments: [],
    flags: MessageFlags.IsComponentsV2, allowedMentions: { parse: [] } };
}

const roles = (list, guildId) => list.map(id => (id === guildId ? 'الكل' : `<@&${id}>`)).join(' ') || 'ما فيه';

export function page(ctx, i, name, arg, notice = '') {
  const { db, GAMES, settingsOf, running } = ctx, conf = ctx.configOf(i.guildId), set = settingsOf(i.guildId);
  const tab = { game: 'games', preview: 'design' }[name] ?? name, icon = name==='game'?arg:NAV.find(n => n[0] === tab)?.[2] ?? 'home';
  const show = (title, text, rows, image) => box(`${e(icon)} ${title}`, (notice ? `> ${notice}\n\n` : '') + text, rows, image, tab);
  if (name === 'perms') return show('رتب اللعب والتشغيل',
    `${e('swords')} **رتب التشغيل** (يبدأون ويوقفون الألعاب): ${roles(set.manage, i.guildId)}\n${e('users')} **رتب اللعب** (يدخلون ويلعبون فقط): ${roles(set.play, i.guildId)}\n${e('cup')} **رتب إضافة النقاط** (مع المتحكمين والأدمن): ${roles(set.points, i.guildId)}\n-# الأدمنستريتر صلاحيته دائمة.${set.manage.length && set.play.length ? '' : `\n${e('warn')} القائمة الفاضية معناها ما أحد غير الأدمن.`}`,
    ['manage', 'play', 'points'].map(k => row(new RoleSelectMenuBuilder().setCustomId(`pn:roles:${k}`).setMinValues(0).setMaxValues(10)
      .setPlaceholder({ manage: 'رتب التشغيل والإيقاف', play: 'رتب اللعب', points: 'رتب إضافة النقاط' }[k]).setDefaultRoles(...set[k].filter(id => id !== i.guildId)))));
  if (name === 'admins') {
    const added = db.admins?.[i.guildId] ?? [], rows = [];
    if (isBoss(i)) {
      rows.push(row(new UserSelectMenuBuilder().setCustomId('pn:addadmin').setPlaceholder('أضف متحكم')));
      if (added.length) rows.push(pick('deladmin', 'احذف متحكم', added.map(id => [id, id])));
    }
    return show('المتحكمين', `**مالك السيرفر والأدمنستريتر:** دائماً\n**مضافين:** ${added.map(id => `<@${id}> (${id})`).join('\n') || 'ما فيه'}\n-# الإضافة والحذف لمالك السيرفر فقط.`, rows);
  }
  if (name === 'games') return show('الألعاب', Object.entries(GAMES).map(([k, g]) => `${set.off.includes(k) ? '⛔' : '✅'} ${e(k) || e('quiz')} ${g.name}`).join('\n'),
    [0, 25].filter(n => n < Object.keys(GAMES).length).map(n => pick(n ? 'game:2' : 'game', n ? 'ألعاب أكثر' : 'اختر لعبة', Object.entries(GAMES).slice(n, n + 25).map(([k, g]) => [k, g.name]))));
  if (name === 'game') {
    const g = GAMES[arg], o = conf.games?.[arg] ?? {}, lobby = g.players;
    const items = Object.entries(ITEMS).filter(([, x]) => x.game === arg);
    return show(g.name, `الحالة: ${set.off.includes(arg) ? 'متوقفة' : 'شغالة'}\nوقت الأدوار: ${o.time ?? 100}%${lobby ? `\nالتسجيل: ${o.lobby ?? 30} ثانية | اللاعبين: ${o.min ?? g.min ?? 4} إلى ${o.max ?? g.players}` : ''}`,
      [...(items.length ? [row(new StringSelectMenuBuilder().setCustomId(`pn:items:${arg}`).setPlaceholder('الخصائص المشغلة (شيل الصح = تطفي)')
        .setMinValues(0).setMaxValues(items.length).addOptions(items.map(([k, x]) => ({ value: k, label: x.name, emoji:emojiData(x.icon), default: !x.off }))))] : []),
      row(btn(`toggle:${arg}`, set.off.includes(arg) ? 'تشغيل' : 'إيقاف', ButtonStyle.Primary), btn(`m:game:${arg}`, 'الاسم والأرقام'),
        ...(lobby ? [btn(`m:steps:${arg}`, 'شرح اللعبة')] : []), btn(`m:image:${arg}`, 'صورة الشخصية'), btn(`m:guide:${arg}`, 'نص أمر شرح'))]);
  }
  if (name === 'design') return show('التصميم والألوان', Object.entries(COLORS).map(([k, l]) => `${l}: \`${C[k]}\``).join('\n') + `\nالشعار: ${C.brand} / ${C.brandFull}`,
    [pick('color', 'غير لون', Object.entries(COLORS)),
      row(btn('preview', 'معاينة', ButtonStyle.Primary), btn('m:brand', 'نص الشعار'), btn('m:image:bg', 'صورة الخلفية'), btn('reset:theme', 'رجع الأصلي', ButtonStyle.Danger))]);
  if (name === 'preview') {
    const players = ['سلمان', 'نورة', 'فهد', 'ريم'].map(n => ({ name: n }));
    const image = arg === 'win' ? winnerCard('سلمان', 'بطل الروليت', 5, null)
      : lobbyCard({ key: 'mafia', title: GAMES.mafia.name, steps: ['شارك من الزر', 'ناقشوا', 'صوتوا', 'اكشفوا المافيا'], players });
    return show('معاينة', 'هذا شكل التصميم الحالي.', [row(btn('p:design', 'رجوع'), btn(arg === 'win' ? 'preview' : 'preview:win', arg === 'win' ? 'بطاقة التسجيل' : 'بطاقة الفوز'))], image);
  }
  if (name === 'shop') return show('المتجر', Object.values(ITEMS).map(x => `${e(x.icon)} ${GAMES[x.game].name}: **${x.name}** ${x.price}`).join('\n'),
    [pick('item', 'عدل خاصية', Object.entries(ITEMS).map(([k, x]) => [k, `${GAMES[x.game].name} - ${x.name}`])), row(btn('reset:items', 'رجع الأصلي', ButtonStyle.Danger))]);
  if (name === 'points') {
    const rows = [row(new UserSelectMenuBuilder().setCustomId('pn:member').setPlaceholder('اختر عضو'))];
    if (!arg) return show('نقاط الأعضاء', 'اختر عضو عشان تعدل رصيده أو خصائصه.', rows);
    const bag = Object.entries(db.bag?.[i.guildId]?.[arg] ?? {}).filter(([, n]) => n).map(([k, n]) => `${ITEMS[k]?.name} ×${n}`).join('، ');
    rows.push(pick(`give:${arg}`, 'أعطه خاصية', Object.entries(ITEMS).map(([k, x]) => [k, `${GAMES[x.game].name} - ${x.name}`])),
      row(btn(`m:points:${arg}`, 'تعديل النقاط', ButtonStyle.Primary), btn(`wipe:${arg}`, 'تصفير العضو', ButtonStyle.Danger)));
    return show('نقاط عضو', `<@${arg}>\nالمجموع: ${db.scores[i.guildId]?.[arg] ?? 0}\nرصيد الروليت: ${balance(db, i.guildId, arg, 'roulette')}\nرصيد الألعاب: ${balance(db, i.guildId, arg, 'general')}\nالحقيبة: ${bag || 'فاضية'}`, rows);
  }
  if (name === 'content') {
    const rows = [pick('list', 'اختر قائمة', Object.entries(LIST_NAMES))];
    if (!arg) return show('الأسئلة والكلمات', 'اختر القائمة.', rows);
    const lines = arg === 'spy' ? Object.entries(SPY).map(([k, v]) => [k, ...v].join(' | '))
      : LISTS[arg].map(x => (Array.isArray(x) ? x.join(' | ') : x));
    rows.push(row(btn(`m:add:${arg}`, 'إضافة', ButtonStyle.Success), btn(`m:del:${arg}`, 'حذف'), btn(`reset:${arg}`, 'رجع الأصلي', ButtonStyle.Danger)));
    const shown = lines.slice(-20).map(l => l.slice(0, 150)).join('\n');
    const rejected = conf.rejected?.[arg] ?? [];
    return show(LIST_NAMES[arg], `العدد: ${lines.length} | الصيغة: ${FORMATS[arg]}\n-# آخر 20:\n${shown}${rejected.length ? `\n**مرفوضة بالتصويت** (الإضافة تلغي الرفض): ${rejected.slice(-20).join('، ')}` : ''}`, rows);
  }
  if (name === 'rewards') return show('الجوائز والرتب',
    `الفوز الجماعي: اللاعبين ÷ ${REWARD.per} (أقل شي ${REWARD.min})\nالفوز الفردي: ${REWARD.solo}\n**المهام:**\n${TASKS.map(t => `${t.text}: +${t.reward}`).join('\n')}\n**تحديات الأسبوع:**\n${CHALLENGES.map(t => `${t.text}: +${t.reward}`).join('\n')}\n**الرتب:**\n${RANKS.map(([l, n]) => `مستوى ${l}: ${n}`).join('\n')}`,
    [...(OWNERS.includes(i.user.id)||i.guild?.ownerId===i.user.id||i.memberPermissions?.has(PermissionFlagsBits.Administrator)?[row(btn('honors','تكريم عضو',ButtonStyle.Success,'badges'))]:[]),row(btn('m:reward', 'النقاط', ButtonStyle.Primary), btn('m:tasks', 'المهام'), btn('m:challenges', 'التحديات'), btn('m:ranks', 'الرتب'), btn('reset:rewards', 'رجع الأصلي', ButtonStyle.Danger))]);
  if (name === 'texts') {
    const t = { ...HELP, ...conf.help };
    return show('نصوص المساعدة', `**العنوان:** ${t.title}\n**المقدمة:** ${t.intro}\n**التذييل:** ${t.footer}\n-# {prefix} تتبدل بالبرفكس. شرح كل لعبة تعدله من قسم الألعاب.`,
      [row(btn('m:help', 'تعديل', ButtonStyle.Primary), btn('reset:help', 'رجع الأصلي', ButtonStyle.Danger))]);
  }
  if (name === 'general') return show('إعدادات عامة', `القناة: ${set.channel ? `<#${set.channel}>` : 'كل القنوات'}\nالبرفكس: \`${set.prefix || '_'}\`\nحالة البوت: ${db.status || 'بدون'}\nسجل البانل: ${set.log ? `<#${set.log}>` : 'متوقف'}\nألعاب شغالة: ${[...running.values()].filter(g => g.guildId === i.guildId).length}`,
    [row(new ChannelSelectMenuBuilder().setCustomId('pn:channel').setChannelTypes(ChannelType.GuildText).setMinValues(0).setPlaceholder('قصر الألعاب على قناة (فاضي = الكل)')),
      row(new ChannelSelectMenuBuilder().setCustomId('pn:log').setChannelTypes(ChannelType.GuildText).setMinValues(0).setPlaceholder('روم سجل البانل (فاضي = بدون)')),
      row(btn('m:prefix', 'البرفكس'), ...(OWNERS.includes(i.user.id) ? [btn('m:status', 'حالة البوت')] : []), btn('m:nick', 'اسم البوت'), btn('stopall', 'أوقف كل الألعاب', ButtonStyle.Danger))]);
  return show('لوحة تحكم M92', [
    `${e('games')} الألعاب الشغالة: **${Object.keys(GAMES).length - set.off.length}** من ${Object.keys(GAMES).length}`,
    `${e('swords')} رتب التشغيل: ${roles(set.manage, i.guildId)}`,
    `${e('users')} رتب اللعب: ${roles(set.play, i.guildId)}`,
    `${e('channel')} قناة الألعاب: ${set.channel ? `<#${set.channel}>` : 'كل القنوات'} | ${e('bolt')} البرفكس: \`${set.prefix || '_'}\``,
    ...(set.play.length ? [] : ['', `${e('warn')} ما فيه رتبة لعب، فما يلعب إلا الأدمنستريتر.`]),
  ].join('\n'));
}

// ---------- النوافذ: [العنوان، [المفتاح، الاسم، القيمة الحالية، طويل؟]...] ----------
function form(ctx, i, kind, arg) {
  const { db, GAMES, settingsOf } = ctx, conf = ctx.configOf(i.guildId), o = conf.games?.[arg] ?? {};
  switch (kind) {
    case 'game': return ['الاسم والأرقام', ['name', 'الاسم', GAMES[arg].name], ['time', 'وقت الأدوار % (50-300)', o.time ?? 100],
      ...(GAMES[arg].players ? [['lobby', 'ثواني التسجيل (10-120)', o.lobby ?? 30], ['min', 'أقل عدد', o.min ?? GAMES[arg].min ?? 4], ['max', 'أعلى عدد', o.max ?? GAMES[arg].players]] : [])];
    case 'steps': return ['شرح اللعبة', ['steps', '4 أسطر (فاضي = الأصلي)', (o.steps ?? []).join('\n'), true]];
    case 'guide': return ['شرح اللعبة', ['guide', 'النص (فاضي = الأصلي)', o.guide ?? GUIDES[arg], true]];
    case 'help': { const t = { ...HELP, ...conf.help }; return ['نصوص المساعدة', ['title', 'العنوان', t.title], ['intro', 'المقدمة', t.intro, true], ['footer', 'التذييل', t.footer]]; }
    case 'image': return ['صورة', ['url', 'رابط صورة من ديسكورد (فاضي = حذف)', '']];
    case 'color': return [COLORS[arg], ['hex', 'كود اللون مثل #1418C4', C[arg]]];
    case 'brand': return ['الشعار', ['brand', 'الشعار القصير', C.brand], ['brandFull', 'الشعار الطويل', C.brandFull]];
    case 'item': return ['تعديل خاصية', ['name', 'الاسم', ITEMS[arg].name], ['desc', 'الوصف', ITEMS[arg].desc], ['price', 'السعر', ITEMS[arg].price]];
    case 'points': return ['تعديل النقاط', ['roulette', 'رصيد الروليت (+ أو -)', '0'], ['general', 'رصيد الألعاب (+ أو -)', '0'], ['score', 'مجموع المتصدرين (+ أو -)', '0']];
    case 'add': return ['إضافة', ['lines', FORMATS[arg].slice(0, 45), '', true]];
    case 'del': return ['حذف', ['lines', arg === 'spy' ? 'اسم التصنيف' : 'أول خانة من كل سطر تبي تحذفه', '', true]];
    case 'reward': return ['النقاط', ['per', 'قسمة اللاعبين على', REWARD.per], ['min', 'أقل جائزة جماعية', REWARD.min], ['solo', 'الفوز الفردي', REWARD.solo]];
    case 'tasks': return ['المهام', ['lines', 'كل سطر: الهدف | الجائزة | النص', TASKS.map(t => `${t.goal} | ${t.reward} | ${t.text}`).join('\n'), true]];
    case 'challenges': return ['التحديات', ['lines', 'كل سطر: الهدف | الجائزة | النص', CHALLENGES.map(t => `${t.goal} | ${t.reward} | ${t.text}`).join('\n'), true]];
    case 'ranks': return ['الرتب', ...RANKS.map(([l, n], k) => [`r${k}`, `من مستوى ${l}`, n])];
    case 'prefix': return ['البرفكس', ['prefix', 'الرمز', settingsOf(i.guildId).prefix || '_']];
    case 'status': return ['حالة البوت', ['status', 'النص (فاضي = بدون)', db.status ?? '']];
    case 'nick': return ['اسم البوت في السيرفر', ['nick', 'الاسم (فاضي = الأصلي)', '']];
  }
}
function modal(ctx, i, kind, arg) {
  const [title, ...fields] = form(ctx, i, kind, arg);
  return new ModalBuilder().setCustomId(`pn:s:${kind}:${arg ?? ''}`).setTitle(title.slice(0, 45)).addComponents(fields.map(([id, label, value, long]) => {
    const input = new TextInputBuilder().setCustomId(id).setLabel(label).setRequired(false)
      .setStyle(long ? TextInputStyle.Paragraph : TextInputStyle.Short).setMaxLength(long ? 4000 : 200);
    if (value !== '') input.setValue(String(value));
    return row(input);
  }));
}

const int = (v, lo, hi) => {
  const n = Number(String(v).trim());
  if (!String(v).trim() || !Number.isInteger(n) || n < lo || n > hi) throw new Error(`اكتب رقم بين ${lo} و ${hi}`);
  return n;
};
const text = (v, max = 40) => { const s = v.trim().slice(0, max); if (!s) throw new Error('الخانة فاضية'); return s; };

function parseLine(list, line) {
  const p = line.split('|').map(s => s.trim()).filter(Boolean);
  const size = { words: 1, capitals: 2, flags: 2, typos: 2, questions: 5, plurals: 2, companies: 2, translations: 2, cut: 1, names: 1, animals: 1, plants: 1, objects: 1, places: 1, products: 3, landmarks: 2, bluff: 2, facts: 2, years: 2, wyr: 1, wordle: 1 }[list];
  if (list === 'spy' ? p.length < 7 || p.length > 26 : p.length !== size) throw new Error(`سطر غلط: ${line.slice(0, 60)}`);
  if (p.some(s => s.length > 80) || new Set(p).size !== p.length && (list === 'questions' || list === 'spy')) throw new Error(`خانة مكررة أو طويلة: ${line.slice(0, 60)}`);
  if (list === 'facts' && !['حقيقة', 'كذبة'].includes(p[1])) throw new Error('الخانة الثانية: حقيقة أو كذبة');
  if (list === 'years' && !/^\d{1,4}$/.test(p[1])) throw new Error('السنة لازم رقم');
  if (list === 'wordle' && !/^[\u0621-\u064A]{5}$/.test(p[0])) throw new Error('الكلمة لازم 5 حروف عربية');
  if (list === 'flags') require.resolve(`flag-icons/flags/4x3/${p[0]}.svg`);
  if (list === 'products') { p[1] = Number(p[1]); if (!(p[1] > 0)) throw new Error('السعر لازم رقم'); }
  return size === 1 ? p[0] : p;
}

async function submit(ctx, i, kind, arg) {
  const { db, GAMES, settingsOf } = ctx, cfg = ctx.configOf(i.guildId), f = id => i.fields.getTextInputValue(id);
  if (kind === 'game') {
    const o = { ...cfg.games?.[arg], name: text(f('name'), 25), time: int(f('time'), 50, 300) };
    if (GAMES[arg].players) {
      o.lobby = int(f('lobby'), 10, 120);
      o.max = int(f('max'), 4, GAMES[arg].players);
      o.min = int(f('min'), arg === 'mafia' ? 4 : 2, o.max);
    }
    (cfg.games ??= {})[arg] = o;
    return ['game', arg];
  }
  if (kind === 'steps') {
    const steps = f('steps').split('\n').map(s => s.trim()).filter(Boolean).slice(0, 4);
    ((cfg.games ??= {})[arg] ??= {}).steps = steps.length ? steps : undefined;
    return ['game', arg];
  }
  if (kind === 'guide') { ((cfg.games ??= {})[arg] ??= {}).guide = f('guide').trim().slice(0, 1500) || undefined; return ['game', arg]; }
  if (kind === 'help') { cfg.help = { title: text(f('title'), 60), intro: text(f('intro'), 500), footer: text(f('footer'), 200) }; return ['texts']; }
  if (kind === 'image') { await setImage(i.guildId, arg, f('url').trim()); return arg === 'bg' ? ['design'] : ['game', arg]; }
  if (kind === 'color') {
    const hex = f('hex').trim().toUpperCase().replace(/^#?/, '#');
    if (!/^#[0-9A-F]{6}$/.test(hex)) throw new Error('اللون لازم 6 خانات مثل #1418C4');
    (cfg.theme ??= {})[arg] = hex;
    return ['design'];
  }
  if (kind === 'brand') { Object.assign(cfg.theme ??= {}, { brand: text(f('brand'), 8), brandFull: text(f('brandFull'), 20) }); return ['design']; }
  if (kind === 'item') { (cfg.items ??= {})[arg] = { name: text(f('name'), 25), desc: text(f('desc'), 60), price: int(f('price'), 0, 100000) }; return ['shop']; }
  if (kind === 'points') {
    const [r, g, s] = ['roulette', 'general', 'score'].map(k => int(f(k) || '0', -1e6, 1e6));
    const wallet = (((db.wallet ??= {})[i.guildId] ??= {})[arg] ??= {});
    wallet.roulette = Math.max(0, (wallet.roulette ?? 0) + r);
    wallet.general = Math.max(0, (wallet.general ?? 0) + g);
    for (const table of [db.scores[i.guildId] ??= {}, weekly(db, i.guildId), season(db, i.guildId)]) table[arg] = Math.max(0, (table[arg] ?? 0) + s);
    return ['points', arg];
  }
  if (kind === 'add' || kind === 'del') {
    const lines = f('lines').split('\n').map(s => s.trim()).filter(Boolean);
    if (arg === 'spy') {
      const spy = JSON.parse(JSON.stringify(SPY));
      if (kind === 'add') for (const l of lines) { const [name, ...words] = parseLine('spy', l); spy[name] = words; }
      else for (const l of lines) delete spy[l];
      const n = Object.keys(spy).length;
      if (n < 2 || n > 10) throw new Error('التصنيفات لازم بين 2 و 10');
      cfg.spy = spy;
    } else {
      const key = x => (Array.isArray(x) ? x[0] : x);
      const next = kind === 'add' ? [...LISTS[arg], ...lines.map(l => parseLine(arg, l))]
        : LISTS[arg].filter(x => !lines.includes(key(x)));
      if (next.length < 4) throw new Error('لازم يبقى 4 على الأقل');
      (cfg.lists ??= {})[arg] = structuredClone(next);
    }
    return ['content', arg];
  }
  if (kind === 'reward') {
    cfg.reward = { per: int(f('per'), 1, 100), min: int(f('min'), 0, 1000), solo: int(f('solo'), 0, 1000) };
    return ['rewards'];
  }
  if (kind === 'tasks' || kind === 'challenges') {
    const list = kind === 'tasks' ? TASKS : CHALLENGES, rows = f('lines').split('\n').filter(l => l.trim());
    if (rows.length !== list.length) throw new Error(`لازم يبقى عدد الأسطر ${list.length}`);
    cfg[kind] = list.map((t, n) => { const [goal, reward, ...rest] = rows[n].split('|'); return { type: t.type, ...(t.game && { game: t.game }), goal: int(goal, 1, 1000), reward: int(reward ?? '', 0, 1000), text: text(rest.join('|'), 80) }; });
    return ['rewards'];
  }
  if (kind === 'ranks') { cfg.ranks = RANKS.map(([l], n) => [l, text(f(`r${n}`), 20)]); return ['rewards']; }
  if (kind === 'prefix') { settingsOf(i.guildId).prefix = text(f('prefix'), 3); return ['general']; }
  if (kind === 'status') {
    if (!OWNERS.includes(i.user.id)) throw new Error('حالة البوت عامة، تتغير من ملاك البوت فقط');
    db.status = f('status').trim().slice(0, 100); ctx.status(); return ['general']; }
  if (kind === 'nick') { await i.guild.members.me.setNickname(f('nick').trim().slice(0, 32) || null); return ['general']; }
  throw new Error('أمر غير معروف');
}

const ACTIONS = { roles: 'رتب اللعب والتشغيل', channel: 'قناة الألعاب', log: 'روم السجل', toggle: 'تشغيل/إيقاف لعبة', addadmin: 'أضاف متحكم',
  deladmin: 'حذف متحكم', give: 'أعطى خاصية', wipe: 'صفّر عضو', reset: 'رجع الأصلي', stopall: 'أوقف كل الألعاب', items: 'خصائص لعبة' };
// يكتب في روم السجل مين غيّر وش
async function log(ctx, i, action, a, b, value) {
  const id = ctx.settingsOf(i.guildId).log;
  if (!id) return;
  let what = ACTIONS[action] ?? action;
  if (action === 's' && a === 'points') what = `عدل نقاط <@${b}>: ${['roulette', 'general', 'score'].map((k, n) => `${['الروليت', 'الألعاب', 'المجموع'][n]} ${i.fields.getTextInputValue(k) || 0}`).join('، ')}`;
  else if (action === 's') what = `عدل: ${a} ${b}`;
  else if (action === 'give') what = `أعطى <@${a}> خاصية ${ITEMS[value].name}`;
  else if (action === 'wipe') what = `صفّر <@${a}>`;
  else if (action === 'addadmin' || action === 'deladmin') what += ` <@${value}>`;
  else if (a) what += `: ${a}`;
  const channel = await i.guild?.channels.fetch(id).catch(() => null);
  await channel?.send({ content: `${e('gear')} <@${i.user.id}> ${what}`.slice(0, 1900), allowedMentions: { parse: [] } }).catch(console.error);
}

// ctx: { db, save, GAMES, settingsOf, running, stop, renamed, status }
export async function panel(ctx, i) {
  const { db, save, settingsOf, running } = ctx;
  if (!i.guildId || !canPanel(db, i)) return i.reply({ content: e('warn')+' ما عندك صلاحية على البانل.', flags: MessageFlags.Ephemeral });
  if (i.isChatInputCommand()) {
    const view = page(ctx, i, 'home');
    return i.reply({ ...view, flags: view.flags | MessageFlags.Ephemeral });
  }
  const [, action, a, b] = i.customId.split(':'), set = settingsOf(i.guildId), value = i.values?.[0];
  try {
    if (action === 'm') return await i.showModal(modal(ctx, i, a, b));
    if (action === 'color' || action === 'item') return await i.showModal(modal(ctx, i, action, value));
    await i.deferUpdate(); // رسم الصور وتحميلها ياخذ وقت
    let to = ['home'], notice = '';
    if (action === 's') { to = await submit(ctx, i, a, b); notice = `انحفظ ${e('check')}`; }
    else if (action === 'nav') to = [value];
    else if (action === 'p') to = [a];
    else if (action === 'preview') to = ['preview', a];
    else if (action === 'game') to = ['game', value];
    else if (action === 'list') to = ['content', value];
    else if (action === 'member') to = ['points', value];
    else if (action === 'roles') { set[a] = [...i.values]; to = ['perms']; }
    else if (action === 'channel') { set.channel = value ?? null; to = ['general']; }
    else if (action === 'log') { set.log = value ?? null; to = ['general']; }
    else if (action === 'toggle') { set.off = set.off.includes(a) ? set.off.filter(k => k !== a) : [...set.off, a]; to = ['game', a]; }
    else if (action === 'items') {
      const cfg = ctx.configOf(i.guildId), mine = Object.keys(ITEMS).filter(k => ITEMS[k].game === a);
      cfg.itemsOff = [...(cfg.itemsOff ?? []).filter(k => !mine.includes(k)), ...mine.filter(k => !i.values.includes(k))];
      to = ['game', a];
    }
    else if (action === 'addadmin' || action === 'deladmin') {
      to = ['admins'];
      if (!isBoss(i)) notice = 'لمالك السيرفر فقط.';
      else {
        const list = ((db.admins ??= {})[i.guildId] ?? []).filter(id => id !== value);
        if (action === 'addadmin') list.push(value);
        db.admins[i.guildId] = list;
      }
    } else if (action === 'give') {
      const bag = (((db.bag ??= {})[i.guildId] ??= {})[a] ??= {});
      bag[value] = (bag[value] ?? 0) + 1;
      to = ['points', a]; notice = `انعطى ${ITEMS[value].name}`;
    } else if (action === 'wipe') {
      if (b !== 'yes') {
        await i.editReply(box(`${e('warn')} تأكيد`, `تصفير كل نقاط وخصائص <@${a}>؟ ما تقدر ترجعها.`, [row(btn(`wipe:${a}:yes`, 'نعم صفر', ButtonStyle.Danger), btn('p:points', 'إلغاء'))], undefined, 'points'));
        return;
      }
      for (const table of ['scores', 'wallet', 'bag', 'earned']) delete db[table]?.[i.guildId]?.[a];
      delete weekly(db, i.guildId)[a];
      delete season(db, i.guildId)[a];
      delete db.missions?.[i.guildId]?.[a];
      to = ['points', a]; notice = 'انصفر العضو';
    } else if (action === 'reset') {
      const cfg = ctx.configOf(i.guildId);
      if (a === 'theme') { delete cfg.theme; to = ['design']; }
      else if (a === 'help') { delete cfg.help; to = ['texts']; }
      else if (a === 'items') { delete cfg.items; to = ['shop']; }
      else if (a === 'rewards') { for (const k of ['reward', 'tasks', 'challenges', 'ranks']) delete cfg[k]; to = ['rewards']; }
      else if (a === 'spy') { delete cfg.spy; to = ['content', a]; }
      else { delete cfg.lists?.[a]; delete cfg.rejected?.[a]; to = ['content', a]; }
      notice = 'رجع الأصلي';
    } else if (action === 'stopall') {
      for (const game of running.values()) if (game.guildId === i.guildId) ctx.stop(game);
      to = ['general']; notice = 'وقفت الألعاب';
    }
    apply(i.guildId, ctx.configOf(i.guildId));
    save();
    if (!['nav', 'p', 'preview', 'game', 'list', 'member'].includes(action) && !notice.startsWith('لمالك')) await log(ctx, i, action, a, b, value);
    await i.editReply(page(ctx, i, to[0], to[1], notice));
  } catch (error) {
    console.error(error);
    const reply = { content: `${e('cross')} ما انحفظ: ${error.message}`.slice(0, 1900), flags: MessageFlags.Ephemeral };
    await (i.deferred || i.replied ? i.followUp(reply) : i.reply(reply)).catch(console.error);
  }
}
