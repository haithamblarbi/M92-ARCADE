// أمر المساعدة وأمر الشرح. النصوص الافتراضية هنا وتتعدل من البانل
import { ContainerBuilder, MessageFlags, SeparatorBuilder, TextDisplayBuilder } from 'discord.js';
import { C } from './art.js';
import { e } from './emojis.js';

export const HELP = {
  title: 'الألعاب',
  intro: 'اكتب البريفكس واسم اللعبة. الاسم بالعربي أو بالإنجليزي يمشي.',
  footer: 'للشرح: {prefix}شرح اسم اللعبة',
};
const lobby = lines => `اضغط "دخول" وانتظر اكتمال العدد.\n${lines}`;
const quiz = line => `${line}\nأول واحد يكتب الإجابة الصحيحة في الشات يفوز.`;
export const GUIDES = {
  cup: 'خمس جولات من ألعاب السرعة. أكثر لاعب يجيب صح يفوز، والتعادل يعطي لقب البطولة لكل المتصدرين.',
  roulette: lobby('العجلة تختار لاعب، وهو يختار مين يطلع.\nآخر لاعب يبقى هو الفائز.'),
  rroulette: lobby('عكس الروليت: اللي تختاره العجلة ينطرد.\nآخر لاعب يبقى هو الفائز.'),
  chairs: lobby('إذا وقفت الموسيقى اضغط زر أزرق بسرعة، والأحمر يطلعك.\nآخر لاعب يبقى هو الفائز.'),
  xo: lobby('مواجهات إكس أو بين اللاعبين، والخاسر يطلع.\nآخر لاعب يبقى هو الفائز.'),
  hide: lobby('اختر مخبأ، وكل جولة واحد يدور على الباقين.\nآخر لاعب يبقى هو الفائز.'),
  mafia: lobby('المافيا تتخلص من المواطنين بالسر، والكل يناقش ويصوت.\nالمواطنين يفوزون إذا طلعوا كل المافيا.'),
  spy: lobby('الكل يعرف الكلمة إلا واحد.\nاسألوا وجاوبوا ثم صوتوا على اللي برا السالفة.'),
  mines: lobby('كل لاعب بدوره يفتح خانة، واللغم يطلعك.\nآخر لاعب يبقى هو الفائز.'),
  race: lobby('جاوب على الأسئلة عشان تطلع البرج، والأسرع يتقدم خطوتين.\nأول من يوصل القمة يفوز.'),
  rps: lobby('مواجهات ثنائية، واختيارك سري لين يختار خصمك.\nالتعادل يطرد واحد بالقرعة. آخر لاعب يفوز.'),
  fast: quiz('تطلع لك كلمة، اكتبها.'),
  split: quiz('اكتب حروف الكلمة وبينها مسافات.'),
  join: quiz('اجمع الحروف في كلمة.'),
  reverse: quiz('اكتب الكلمة بالمقلوب.'),
  order: quiz('رتب الحروف عشان تطلع الكلمة.'),
  fix: quiz('صحح الخطأ الإملائي.'),
  math: quiz('احسب الناتج.'),
  capital: quiz('اكتب عاصمة الدولة.'),
  flag: quiz('اعرف الدولة من علمها.'),
  plural: quiz('اكتب جمع الكلمة.'),
  singular: quiz('اكتب مفرد الكلمة.'),
  company: quiz('اعرف الشركة من وصفها.'),
  translate: quiz('ترجم الكلمة الإنجليزية للعربي.'),
  teams: lobby('تنقسمون فريقين، وأول إجابة صحيحة تعطي فريقها نقطة.\nأول فريق يوصل 10 يفوز.'),
  troulette: lobby('فريقين، والعجلة تختار لاعب يطرد واحد من الفريق الثاني.\nاللي ما يختار يطلع هو.'),
  price: lobby('خمن سعر إطلاق المنتج بالدولار.\nالأقرب 3 نقاط، ثم 2، ثم 1، والمتساوين نفس النقاط.'),
  country: lobby('اعرف دولة المعلم اللي في الصورة.\nصح 5 نقاط، أقل من 1000 كم 3، أقل من 2500 كم 2، أقل من 5000 كم 1.'),
  replica: lobby('كل جولة لها حرف، وكل لاعب بدوره يجيه تصنيف (إنسان، حيوان، نبات، جماد، بلاد).\nالصح نقطتين وبدون تكرار.\nالكلمة اللي مو بالقوائم يصوت عليها اللاعبين.'),
  bomb: lobby('بدورك جاوب في الشات قبل ما تنفجر القنبلة.\nالكلمة اللي مو بالقوائم يصوت عليها اللاعبين.\n3 جولات: 20 ثم 14 ثم 9 ثواني، والباقين هم الفائزين.'),
  chain: lobby('بدورك اكتب كلمة من التصنيف تبدأ بآخر حرف قبلك، بدون تكرار. الكلمة اللي مو بالقوائم يصوت عليها اللاعبين.\nآخر لاعب يبقى هو الفائز.'),
  cipher: lobby('فك الشفرة واكتب الكلمة في الشات قبل غيرك. 5 جولات.'),
  bluff: lobby('اكتب إجابة غلط تخدع غيرك، ثم اختر الصحيحة.\nصح +1، وكل من اختار إجابتك +1.'),
  connect4: lobby('تنقسمون فريقين، وكل دور للاعب يختار عمود.\nأول فريق يوصل 3 على خط يفوز.'),
  cut: 'سؤال سوالف للجميع، بدون فائز ولا نقاط.',
  wyr: 'سؤال "لو خيروك" للسوالف، بدون فائز ولا نقاط.',
  wordle: 'خمن كلمة من 5 حروف بكتابتها في الشات.\nالمربع الأزرق: مكانه صح، الرمادي الفاتح: موجود بمكان ثاني، الرمادي الغامق: مو موجود.\n8 محاولات للجميع و3 لكل شخص.',
  auction: lobby('كل لاعب معه 100 ويزايد بالسر على السؤال.\nالأعلى يجاوب: صح يكسب مبلغه وغلط يخسره.'),
  facts: lobby('اختر حقيقة أو كذبة خلال 10 ثواني.\nالغلط أو التأخير يطلعك.'),
  year: lobby('خمن سنة الحدث.\nالأقرب 3 نقاط ثم 2 ثم 1.'),
};

const text = content => new TextDisplayBuilder().setContent(content.slice(0, 1800));
function box(parts) {
  const c = new ContainerBuilder().setAccentColor(parseInt(C.accent.slice(1), 16));
  parts.forEach((part, n) => {
    if (n) c.addSeparatorComponents(new SeparatorBuilder());
    c.addTextDisplayComponents(text(part));
  });
  return { components: [c], flags: MessageFlags.IsComponentsV2, allowedMentions: { parse: [] } };
}

// games: [{ command, duel, quiz }] الشغالة فقط
export function helpView(texts, prefix, games) {
  const t = { ...HELP, ...texts };
  const fill = s => s.replaceAll('{prefix}', prefix);
  const extra = {تكريم:'honors',مظهري:'style',عشيرة:'clan',فعالية:'event',يومي:'daily',شارات:'badges',إطارات:'frames',
    شرح:'guide',تصويت:'vote',نقاطي:'points',مهام:'tasks',احصائيات:'stats',اعداد:'setup',تحويل:'transfer',
    اضافة:'addpoints',كت:'cut',خيروك:'wyr',ملف:'profile',توب:'top',متجر:'shop',حقيبة:'bag',ايقاف:'stop'};
  const icons = new Map([...Object.entries(extra),...games.map(g=>[g.command,g.key])]);
  const chips = list => list.map(word => e(icons.get(word))+' '+String.fromCharCode(96)+prefix+word+String.fromCharCode(96)).join('  ') || 'ما فيه';
  return box([
    `## ${e('home')} ${fill(t.title)}\n${fill(t.intro)}`,
    `### ${e('games')} ألعاب جماعية\n${chips(games.filter(g => !g.quiz).map(g => g.command))}`,
    `### ${e('bolt')} ألعاب السرعة\n${chips(games.filter(g => g.quiz).map(g => g.command))}`,
    `### ${e('gear')} أوامر ثانية\n${chips(['مظهري','تكريم','عشيرة', 'فعالية', 'يومي', 'شارات', 'إطارات', 'شرح', 'تصويت', 'نقاطي', 'مهام', 'احصائيات', 'اعداد', 'تحويل', 'اضافة', 'كت', 'خيروك', 'ملف', 'توب', 'متجر', 'حقيبة', 'ايقاف'])}`,
    `-# ${fill(t.footer)}`,
  ]);
}
export const guideView = (name, command, guide, prefix,key) =>
  box([`## ${e(key??'guide')} شرح ${name}`, guide, `-# ابدأها بـ \`${prefix}${command}\``]);
