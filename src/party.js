import {emojiData,mark as withIcon} from './emojis.js';
// الألعاب الجماعية الجديدة
import { ActionRowBuilder, AttachmentBuilder, ButtonStyle, MessageFlags, ModalBuilder, StringSelectMenuBuilder, TextInputBuilder, TextInputStyle } from 'discord.js';
import { wheel, wheelSpin, SPIN_MS, scene, wordleBoard, winnerCard, loadAvatar } from './art.js';
import { box, mapCard, photoCard } from './cards.js';
import { photo } from './images.js';
import { QUESTIONS } from './data.js';
import { at } from './mentions.js';
import { ANIMALS, BLUFF, COUNTRIES, LANDMARKS, NAMES, OBJECTS, PLACES, PLANTS, PRODUCTS, FACTS, WORDLE, YEARS } from './partydata.js';

const CATS = { إنسان: NAMES, حيوان: ANIMALS, نبات: PLANTS, جماد: OBJECTS, بلاد: PLACES };
const LIST_OF = { إنسان: 'names', حيوان: 'animals', نبات: 'plants', جماد: 'objects', بلاد: 'places' };
const wordKey = (cat, word) => `${cat}:${bare(word)}`;
// كلمة عربية من 3 كلمات بالكثير، عشان السوالف ما تفتح تصويت
const isWord = s => /^(?=.{2,30}$)[\u0621-\u0652]+( [\u0621-\u0652]+){0,2}$/.test(s.trim());
const LETTERS = [...'ابتجحخدرزسشصطعغفقكلمنهوي'];

export const norm = s => s.replace(/[\u064B-\u065F\u0640]/g, '').trim().replace(/\s+/g, ' ')
  .replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/[ؤئء]/g, 'ا');
export const bare = s => norm(s).replace(/^ال(?=..)/, '');
export const known = (cat, word) => CATS[cat].some(x => bare(x) === bare(word));
export const startsWith = (word, letter) => !letter || bare(word).startsWith(letter) || norm(word).startsWith(letter);
// الحرف المطلوب من آخر الكلمة. التاء المربوطة تقبل ت أو ه
export const lastLetters = word => (word.trim().endsWith('ة') ? ['ت', 'ه'] : [norm(word).at(-1)]);

export function distance([, a1, o1], [, a2, o2]) {
  const r = d => d * Math.PI / 180;
  const h = Math.sin(r(a2 - a1) / 2) ** 2 + Math.cos(r(a1)) * Math.cos(r(a2)) * Math.sin(r(o2 - o1) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}
export const distancePoints = km => (km < 1 ? 5 : km < 1000 ? 3 : km < 2500 ? 2 : km < 5000 ? 1 : 0);
// الأقرب 3 ثم 2 ثم 1، والمتساوين في الفرق ياخذون نفس النقاط
export function closest(guesses, price) {
  const gaps = [...new Set([...guesses.values()].map(v => Math.abs(v - price)))].sort((a, b) => a - b).slice(0, 3);
  return new Map([...guesses].map(([id, v]) => [id, 3 - gaps.indexOf(Math.abs(v - price))]).filter(([id]) => gaps.includes(Math.abs(guesses.get(id) - price))));
}
const shift = word => [...word].map(c => { const n = LETTERS.indexOf(c); return n < 0 ? c : LETTERS[(n + 1) % LETTERS.length]; }).join('');
export function makeCipher(word) {
  const w = norm(word).replace(/ /g, '');
  const kinds = [['كل حرف متقدم خانة في الترتيب الأبجدي', () => [...shift(w)].join(' ')]];
  if ([...w].every(c => LETTERS.includes(c))) kinds.push(['كل رقم هو ترتيب الحرف في: ' + LETTERS.join(''), () => [...w].map(c => LETTERS.indexOf(c) + 1).join(' - ')]);
  const [hint, make] = kinds[Math.floor(Math.random() * kinds.length)];
  return { hint, code: make(), answer: w };
}

export const flagOf = code => (code ? String.fromCodePoint(...[...code.toUpperCase()].map(c => 127397 + c.charCodeAt(0))) : '✅');

export function party(t) {
  const { off, serverIcon, lobby, listen, view, plain, note, button, rowsOf, pause, sec, award, canPlay, pickMenus, rand, shuffle, e, tags, learn, isRejected, draw, kickIdle } = t;
  const join = extra => ['شارك من الزر تحت الصورة', ...extra];

  // زر يفتح نافذة سرية لكل لاعب. accept ترجع رسالة خطأ أو null
  async function collect(game, players, content, seconds, labels, accept, image) {
    const answers = new Map(), opened = new Set(), tag = `q${Math.random().toString(36).slice(2, 8)}`;
    const rows = rowsOf([button(tag, 'اكتب إجابتك', ButtonStyle.Primary,'pen')]);
    const body = `${content}\n-# عندكم ${sec(game, seconds)} ثانية`;
    const msg = image ? await game.send(view(image, body, rows)) : await plain(game, body, rows);
    await listen(game, msg, seconds * 1000, async (i, col) => {
      if (!players.has(i.user.id)) return note(i, `${e('cross')} أنت خارج اللعبة.`);
      if (answers.has(i.user.id)) return note(i, `${e('check')} إجابتك وصلت من قبل.`);
      const id = `${tag}${i.user.id}`;
      opened.add(i.user.id);
      await i.showModal(new ModalBuilder().setCustomId(id).setTitle('إجابتك').addComponents(labels.map((label, n) =>
        new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId(`f${n}`).setLabel(label)
          .setStyle(TextInputStyle.Short).setMaxLength(60).setRequired(labels.length === 1)))));
      const sent = await i.awaitModalSubmit({ time: seconds * 1000, filter: m => m.customId === id }).catch(() => null);
      if (!sent || col.ended) return;
      const values = labels.map((_, n) => sent.fields.getTextInputValue(`f${n}`).trim());
      const error = accept(values, i.user.id);
      if (error) return note(sent, error);
      answers.set(i.user.id, values);
      await note(sent, `${e('check')} وصلت`);
      if (answers.size === players.size) col.stop();
    });
    // اللي ما فتح نافذة الإجابة أبد يعتبر ما لعب
    if (!game.stopped) await kickIdle(game, players, [...players.keys()].filter(id => !opened.has(id)));
    return answers;
  }

  // أول رسالة صحيحة في الشات من المسموح لهم
  const chat = (game, allowed, check, seconds) => new Promise(resolve => {
    if (game.stopped) return resolve();
    const window = seconds * 1000 * (game.scale ?? 1);
    const col = game.channel.createMessageCollector({ time: window, max: 1,
      filter: m => !m.author.bot && allowed(m.author.id) && check(m.content) });
    game.collectors.add(col);
    col.on('end', all => { game.collectors.delete(col); resolve(all.first()); });
  });

  // تصويت على الكلمات اللي مو بالقوائم. ترجع مفاتيح المقبولة. النتيجة الواضحة تنحفظ
  async function judge(game, players, items) {
    const accepted = new Set();
    const chunks = Array.from({ length: Math.ceil(items.length / 5) }, (_, n) => items.slice(n * 5, n * 5 + 5));
    await Promise.all(chunks.map(async chunk => {
      const tag = `w${Math.random().toString(36).slice(2, 8)}`, votes = chunk.map(() => new Map());
      const voters = item => [...players.keys()].filter(id => !item.authors.has(id));
      const msg = await plain(game, `**هل هالكلمات صحيحة؟** صوتوا خلال ${sec(game, 20)} ثانية\n${chunk.map(x => `${x.cat}: **${x.word}**`).join('\n')}`,
        chunk.map((x, k) => new ActionRowBuilder().addComponents(
          button(`${tag}:${k}:y`, x.word, ButtonStyle.Success, 'check', 'صح'), button(`${tag}:${k}:n`, x.word, ButtonStyle.Danger, 'cross', 'غلط'))));
      await listen(game, msg, 20_000, async (i, col) => {
        const [, k, vote] = i.customId.split(':');
        if (!players.has(i.user.id)) return note(i, `${e('cross')} أنت خارج اللعبة.`);
        if (chunk[k].authors.has(i.user.id)) return note(i, 'ما تصوت على كلمتك.');
        votes[k].set(i.user.id, vote === 'y');
        if (chunk.every((x, n) => votes[n].size >= voters(x).length)) col.stop();
        await note(i, `${e('vote')} صوتك على ${chunk[k].word}: ${vote === 'y' ? 'صحيحة' : 'غلط'}`);
      });
      if (game.stopped) return;
      const lines = chunk.map((x, k) => {
        const yes = [...votes[k].values()].filter(Boolean).length, no = votes[k].size - yes;
        if (yes > no) accepted.add(wordKey(x.cat, x.word));
        if (yes !== no) learn(LIST_OF[x.cat], x.word, yes > no);
        return `${yes > no ? e('check') : e('cross')} ${x.cat}: **${x.word}** (${yes} - ${no})`;
      });
      await msg.edit({ content: lines.join('\n'), components: off(msg.components) });
    }));
    return accepted;
  }

  const table = (points, players) => [...points].filter(([id]) => players.has(id)).sort((a, b) => b[1] - a[1]).map(([id, n]) => `${players.get(id)}: ${n}`).join('\n') || 'ما أحد أخذ نقاط';
  const add = (points, id, n) => points.set(id, (points.get(id) ?? 0) + n);
  async function finish(game, points, players) {
    if (game.stopped) return;
    const ranked = [...points].filter(([id]) => players.has(id)).sort((a, b) => b[1] - a[1]);
    const [top] = ranked;
    if (top?.[1] > 0) {
      game.shownWinner=top[0];
      const image = winnerCard(players.get(top[0]), 'المركز الأول', top[1], await loadAvatar(game.avatars?.get(top[0])),t.gameStyle(game,top[0]));
      await game.send(box({ image, text: [`## ${e('cup')} مبروك ${at(top[0])}`, ranked.map(([id, n], k) => `\`#${k + 1}\` ${at(id)} : **${n}**`).join('\n')] }));
    } else await game.send(box({ text: `## ${e('cup')} النتيجة النهائية\nما أحد أخذ نقاط` }));
    await award(game, new Map(ranked));
  }

  // التخمين بالكتابة في الشات. أول واحد يكتب الإجابة تنحسب له، واللي بعده بنفسها يطلع له قفل ويقدر يغيرها
  async function guessing(game, players, msg, head, seconds, { parse, key, mark, show }) {
    const answers = new Map(), taken = new Set(), spoke = new Set();
    let pending = null;
    const list = () => `${withIcon(game.key,head)}\n${[...answers].map(([id, v]) => `- ${at(id)} : ${show(v)}`).join('\n')}`.slice(0, 1900);
    const refresh = () => (pending ??= pause(game, 1200).then(() => { pending = null; return msg.edit({ content: list(), allowedMentions: { parse: [] } }); }).catch(console.error));
    await new Promise(resolve => {
      if (game.stopped) return resolve();
      const window = seconds * 1000 * (game.scale ?? 1);
      const col = game.channel.createMessageCollector({ time: window, filter: m => !m.author.bot && players.has(m.author.id) && parse(m.content) !== null });
      const take = (id, value, message) => {
        if (col.ended || answers.has(id)) return;
        spoke.add(id);
        if (taken.has(key(value))) return void message?.react?.('🔒').catch(console.error);
        taken.add(key(value));
        answers.set(id, value);
        message?.react?.(mark(value)).catch(console.error);
        refresh();
        if (answers.size === players.size) col.stop();
      };
      col.on('collect', m => take(m.author.id, parse(m.content), m));
      game.collectors.add(col);
      col.on('end', () => { game.collectors.delete(col); resolve(); });
    });
    await pending;
    if (game.stopped) return answers;
    await msg.edit({ content: list(), allowedMentions: { parse: [] } }).catch(console.error);
    await kickIdle(game, players, [...players.keys()].filter(id => !spoke.has(id)));
    return answers;
  }
  // رسالة الفوز للألعاب الفردية اللي فيها أكثر من فائز
  const winners = (game, ids) => game.send(box({ text: [`## ${e('cup')} ${ids.length > 1 ? 'الفائزين' : 'الفائز'}`, ids.map(at).join('\n')] }));
  async function split(game, players) {
    const ids = shuffle([...players.keys()]);
    const teams = [ids.filter((_, n) => n % 2 === 0), ids.filter((_, n) => n % 2)];
    await plain(game, `${disc(1)} **الفريق الأزرق:** ${tags(teams[0])}\n${disc(2)} **الفريق الرمادي:** ${tags(teams[1])}`);
    return teams;
  }
  const disc = v => e(`disc${v}`) || ['○', '●', '◆'][v];
  const team = side => `${disc(side + 1)} ${['الأزرق', 'الرمادي'][side]}`;
  const teamWin = async (game, members, side) => {
    const ids = members.filter(id => !game.afk?.has(id));
    await plain(game, `${e('cup')} فاز الفريق ${team(side)}\n${tags(ids)}`);
    await award(game, new Map(ids.map(id => [id, t.reward(game.size)])));
  };

  async function teams(game) {
    const players = await lobby(game, 'teams', '', join(['تنقسمون فريقين', 'أول إجابة صحيحة نقطة لفريقها', 'أول فريق يوصل 10 يفوز']));
    if (!players) return;
    const sides = await split(game, players), score = [0, 0];
    for (let n = 0; n < 30 && !game.stopped && Math.max(...score) < 10; n++) {
      const [ask, right, ...wrong] = draw('questions', QUESTIONS), options = shuffle([right, ...wrong]), tried = new Set();
      const msg = await plain(game, `**سؤال ${n + 1}:** ${ask}`, rowsOf(options.map((o, k) => button(`${k}`, o, ButtonStyle.Primary,'n'+(k+1)))));
      let winner;
      await listen(game, msg, 15_000, async (i, col) => {
        if (!players.has(i.user.id)) return note(i, `${e('cross')} أنت خارج اللعبة.`);
        if (tried.has(i.user.id) || winner) return note(i, `${e('check')} إجابتك وصلت من قبل.`);
        tried.add(i.user.id);
        if (options[Number(i.customId)] !== right) return note(i, `${e('cross')} غلط`);
        winner = i.user.id;
        col.stop();
        await note(i, `${e('check')} صح`);
      });
      if (game.stopped) return;
      const side = winner ? (sides[0].includes(winner) ? 0 : 1) : -1;
      if (side >= 0) score[side]++;
      await msg.edit({ content: `${ask}\nالجواب: **${right}**\n${winner ? `نقطة للفريق ${team(side)}` : 'ما أحد جاوب'} | ${disc(1)} ${score[0]} - ${score[1]} ${disc(2)}`, components: off(msg.components, { [options.indexOf(right)]: ButtonStyle.Success }) });
      await pause(game, 3000);
    }
    if (game.stopped) return;
    let side = score[0] > score[1] ? 0 : 1;
    if (score[0] === score[1]) {
      side = rand([0, 1]);
      await game.channel.send(`${e('dice')} تعادل، القرعة طلعت الفريق ${team(1 - side)}`);
    }
    await teamWin(game, sides[side], side);
  }

  async function troulette(game) {
    const players = await lobby(game, 'troulette', '', join(['تنقسمون فريقين', 'العجلة تختار لاعب يطرد واحد من الفريق الثاني', 'الفريق اللي يبقى منه أحد يفوز']), 30);
    if (!players) return;
    const sides = await split(game, players);
    const alive = sides.map(s => [...s]), icon = await serverIcon(game);
    while (alive[0].length && alive[1].length && !game.stopped) {
      const ids = alive.flat(), names = ids.map(id => players.get(id));
      const n = Math.floor(Math.random() * ids.length), chooser = ids[n], side = alive[0].includes(chooser) ? 0 : 1;
      const spin = await game.send(view(wheelSpin(names, n, icon), `${e('troulette')} العجلة تدور...`));
      await pause(game, SPIN_MS + 600);
      if (game.stopped) return;
      const image = wheel(names, n, icon), targets = alive[1 - side];
      const msg = await spin.edit(view(image, `${at(chooser)} (${team(side)}) اختر من تطلع، عندك ${sec(game, 20)} ثانية`, pickMenus('out', targets, players, 'اختر من الفريق الثاني')));
      let out;
      await listen(game, msg, 20_000, async (i, col) => {
        if (i.user.id !== chooser) return note(i, `${e('clock')} انتظر دورك.`);
        out = i.values[0];
        col.stop();
        await i.deferUpdate();
      });
      if (game.stopped) return;
      // اللي ما يختار يطلع هو
      const gone = out ?? chooser, from = out ? 1 - side : side;
      alive[from] = alive[from].filter(id => id !== gone);
      if (out) players.delete(gone);
      else await kickIdle(game, players, [gone]);
      await msg.edit(view(image, `طلع ${at(gone)} | ${disc(1)} ${alive[0].length} - ${alive[1].length} ${disc(2)}`, off(msg.components)));
      await pause(game, 2500);
    }
    if (game.stopped) return;
    const side = alive[0].length ? 0 : 1;
    await teamWin(game, sides[side], side);
  }

  async function price(game) {
    const players = await lobby(game, 'price', '', join(['تطلع صورة منتج حقيقي', 'اكتب سعر إطلاقه بالدولار في الشات', 'الأقرب 3 نقاط ثم 2 ثم 1', 'أول من يكتب السعر ينحسب له']));
    if (!players) return;
    const points = new Map();
    let round = 0;
    for (let k = 0; k < PRODUCTS.length && round < 5 && players.size && !game.stopped; k++) {
      const [name, real, page] = draw('products', PRODUCTS);
      const found = await photo('products', page);
      if (!found) continue;
      round++;
      const card = extra => photoCard({ title: 'خمن سعر المنتج', subtitle: 'سعر الإطلاق بالدولار الأمريكي', picture: found.data, name, ...extra });
      const head = `**${round}/5** — اكتب السعر في الشات، عندكم ${sec(game, 30)} ثانية`;
      const msg = await game.send(view(await card(), head));
      const guesses = await guessing(game, players, msg, head, 30, {
        parse: text => { const n = toNumber(text); return n > 0 && n < 1e6 ? n : null; },
        key: v => v, mark: () => '✅', show: v => `${v}$`,
      });
      if (game.stopped) return;
      const won = closest(guesses, real);
      for (const [id, n] of won) add(points, id, n);
      await game.send(view(await card({ price: `$${real}` }), `**${name}** كان سعره **${real}$**\n${[...won].map(([id, n]) => `${at(id)} +${n}`).join('\n') || 'ما أحد خمن'}`));
      await pause(game, 4000);
    }
    if (!round) return game.channel.send(e('warn')+' ما قدرت أحمل الصور، جرب بعدين.');
    await finish(game, points, players);
  }

  async function country(game) {
    const players = await lobby(game, 'country', '', join(['تطلع صورة مكان', 'اكتب اسم دولته في الشات', 'العلم = انحسبت، القفل = سبقك غيرك', 'في النهاية تطلع الخريطة']));
    if (!players) return;
    const points = new Map(), find = v => COUNTRIES.find(c => bare(c[0]) === bare(v));
    let round = 0;
    for (let k = 0; k < LANDMARKS.length && round < 5 && players.size && !game.stopped; k++) {
      const [name, page] = draw('landmarks', LANDMARKS);
      const found = await photo('landmarks', page), real = find(name);
      if (!found || !real) continue;
      round++;
      const head = `**${round}/5** — في أي دولة هذا المكان؟ عندكم ${sec(game, 30)} ثانية`;
      const msg = await game.send(view(await photoCard({ title: 'خمن الدولة', subtitle: 'اكتب اسم الدولة في الشات', picture: found.data, name: 'وين هذا المكان؟' }), head));
      const guesses = await guessing(game, players, msg, head, 30, {
        parse: text => find(text) ?? null,
        key: c => c[3] ?? c[0], mark: c => flagOf(c[3]), show: c => `${flagOf(c[3])} ${c[0]}`,
      });
      if (game.stopped) return;
      const spot = found.coords ? [name, found.coords.lat, found.coords.lon] : real;
      const rows = await Promise.all([...guesses].map(async ([id, c]) => {
        const right = c[3] === real[3], km = distance(c, spot), n = right ? 5 : distancePoints(km);
        if (n) add(points, id, n);
        return { id, n, name: players.get(id), avatar: await loadAvatar(game.avatars?.get(id)), lat: c[1], lon: c[2], km,
          label: right ? 'صح ✓' : `${Math.round(km)} كم`, country: c[0] };
      }));
      const map = mapCard({ name, lat: spot[1], lon: spot[2] }, rows);
      const lines = rows.sort((a, b) => b.n - a.n || a.km - b.km).map(r => `${at(r.id)} : ${r.country} (${r.label}) **+${r.n}**`);
      await game.send(view(map, `الدولة: ${flagOf(real[3])} **${name}**\n${lines.join('\n') || 'ما أحد جاوب'}`));
      await pause(game, 6000);
    }
    if (!round) return game.channel.send(e('warn')+' ما قدرت أحمل الصور، جرب بعدين.');
    await finish(game, points, players);
  }

  // بالدور: كل جولة لها حرف، وكل لاعب يجيه تصنيف يكتبه في الشات
  async function replica(game) {
    const players = await lobby(game, 'replica', '', join(['كل جولة لها حرف', 'بدورك اكتب كلمة للتصنيف المطلوب', 'الصح نقطتين وبدون تكرار']));
    if (!players) return;
    const order = shuffle([...players.keys()]), points = new Map(), used = new Set(), cats = Object.keys(CATS);
    const letters = shuffle([...'ابتحدرسعفقكمنهو']).slice(0, order.length > 10 ? 3 : 5);
    for (const [round, letter] of letters.entries()) {
      if (game.stopped) return;
      await plain(game, `**الجولة ${round + 1}/${letters.length}** — الحرف: **${letter}**`);
      for (const [n, id] of order.entries()) {
        if (game.stopped) return;
        if (!players.has(id)) continue;
        const cat = cats[(round + n) % cats.length];
        game.spoke = null;
        const fits = x => !used.has(bare(x)) && startsWith(x, letter);
        const word = await catTurn(game, players, id, `دورك: **${cat}** بحرف **${letter}**`, cat, fits, 10);
        if (game.stopped) return;
        if (word) { used.add(bare(word)); add(points, id, 2); }
        if (!word && game.spoke !== id) await kickIdle(game, players, [id]);
        else await plain(game, word ? `${e('check')} ${at(id)} +2` : `${e('clock')} ${at(id)} راح دورك`, [], false);
        await pause(game, 1000);
      }
      await plain(game, `**المجموع**\n${table(points, players)}`, [], false);
      await pause(game, 3000);
    }
    if (game.stopped) return;
    // النقاط الفعلية لأصحاب أعلى مجموع
    for (const id of points.keys()) if (!players.has(id)) points.delete(id);
    const best = Math.max(0, ...points.values());
    await game.send(box({ text: [`## ${e('cup')} النتيجة`, table(points, players)] }));
    if (best) await award(game, new Map([...points].filter(([, s]) => s === best).map(([id]) => [id, t.reward(game.size)])));
  }

  // دور بدور: ترجع الكلمة المقبولة أو null
  async function turn(game, id, content, check, seconds) {
    await plain(game, `${at(id)} ${content}\n-# ${sec(game, seconds)} ثانية`);
    return (await chat(game, x => x === id, x => { game.spoke = id; return check(x); }, seconds))?.content ?? null;
  }
  // دور تصنيف: الكلمة المجهولة تروح للتصويت، ولو انرفضت يكمل اللاعب بالوقت الباقي
  async function catTurn(game, players, id, content, cat, fits, seconds) {
    await plain(game, `${at(id)} ${content}\n-# ${sec(game, seconds)} ثانية`);
    for (let left = seconds; left > 0 && !game.stopped;) {
      const start = Date.now();
      const message = await chat(game, x => x === id, x => { game.spoke = id; return isWord(x) && fits(x) && !isRejected(LIST_OF[cat], x); }, left);
      if (!message) return null;
      const word = message.content.trim();
      if (known(cat, word)) return word;
      left -= (Date.now() - start) / 1000 / (game.scale ?? 1);
      if ((await judge(game, players, [{ cat, word, authors: new Set([id]) }])).has(wordKey(cat, word))) return word;
      if (left > 0 && !game.stopped) await plain(game, `${at(id)} جرب كلمة ثانية، باقي ${Math.ceil(left * (game.scale ?? 1))} ثانية`);
    }
    return null;
  }
  async function words(game, key, rules, rounds, seconds, general) {
    const players = await lobby(game, key, '', join(rules));
    if (!players) return;
    const order = shuffle([...players.keys()]), used = new Set(), cats = Object.keys(CATS);
    let letters = null, count = 0;
    for (let round = 0; round < rounds && order.length > 1 && !game.stopped; round++) {
      for (const id of [...order]) {
        if (game.stopped || order.length < 2) break;
        const limit = seconds(round);
        let answer;
        game.spoke = null;
        if (general && Math.random() < 0.25) {
          const [ask, right] = draw('questions', QUESTIONS);
          answer = await turn(game, id, `سؤال عام: **${ask}**`, x => norm(x) === norm(right), limit);
        } else {
          const cat = cats[count++ % cats.length];
          const fits = x => !used.has(bare(x)) && (!letters || letters.some(l => startsWith(x, l)));
          answer = await catTurn(game, players, id, `**${cat}** ${letters ? `بحرف **${letters.join(' أو ')}**` : 'بأي حرف'}`, cat, fits, limit);
          if (answer) { used.add(bare(answer)); letters = lastLetters(answer); }
          else letters = null;
        }
        if (game.stopped) return;
        if (!answer) {
          order.splice(order.indexOf(id), 1);
          if (game.spoke !== id) await kickIdle(game, players, [id]);
          else await plain(game, `${general ? `انفجرت القنبلة على` : `${e('clock')} طلع`} ${at(id)}`);
        }
      }
    }
    if (game.stopped || !order.length) return;
    await winners(game, order);
    await award(game, new Map(order.map(id => [id, t.reward(game.size)])));
  }
  const bomb = game => words(game, 'bomb', ['جاوب قبل ما تنفجر القنبلة', '3 جولات وكل جولة وقتها أقل', 'الباقين بعدها هم الفائزين'], 3, r => [20, 14, 9][r], true);
  const chain = game => words(game, 'chain', ['كل لاعب يكمل بآخر حرف من اللي قبله', 'بدون تكرار', 'آخر لاعب يبقى هو الفائز'], 30, () => 20);

  async function cipher(game) {
    const players = await lobby(game, 'cipher', '', join(['تطلع شفرة ومفتاحها', 'أول من يكتب الكلمة ياخذ الجولة', '5 جولات']));
    if (!players) return;
    const points = new Map(), pool = [...ANIMALS, ...OBJECTS].filter(x => x.length > 3);
    for (let n = 0; n < 5 && !game.stopped; n++) {
      const word = draw('cipher', pool), c = makeCipher(word);
      await game.send(view(scene('cipher', 'شفرة', c.code), `**${n + 1}/5** — ${c.hint}\n-# ${sec(game, 45)} ثانية`));
      const found = await chat(game, id => players.has(id), x => norm(x) === c.answer, 45);
      if (game.stopped) return;
      if (found) add(points, found.author.id, 1);
      await game.channel.send(found ? `${e('check')} ${at(found.author.id)} فكها: **${word}**` : `${e('clock')} انتهى الوقت: **${word}**`);
      await pause(game, 2500);
    }
    await finish(game, points, players);
  }

  async function bluff(game) {
    const players = await lobby(game, 'bluff', '', join(['اكتب إجابة غلط مقنعة', 'بعدها اختر الإجابة الصحيحة', 'صح +1، وكل واحد ينخدع بإجابتك +1']), 20);
    if (!players) return;
    const points = new Map();
    for (let n = 0; n < Math.min(5, BLUFF.length); n++) {
      if (game.stopped) return;
      if (!players.size) break;
      const [ask, right] = draw('bluff', BLUFF);
      const fakes = await collect(game, players, `**${n + 1}/5:** ${ask}\nاكتب إجابة **غلط** تخدع فيها غيرك`, 40, ['إجابتك الخادعة'],
        ([v]) => (bare(v) === bare(right) ? 'هذي الإجابة الصحيحة! اكتب غيرها' : null), undefined);
      if (game.stopped) return;
      // الإجابات المتطابقة تنجمع في خيار واحد
      const options = new Map([[bare(right), { text: right, owners: [] }]]);
      for (const [id, [v]] of fakes) (options.get(bare(v)) ?? options.set(bare(v), { text: v.replace(/[<@`*]/g, ''), owners: [] }).get(bare(v))).owners.push(id);
      const list = shuffle([...options.values()]), votes = new Map();
      const msg = await plain(game, `${ask}\nاختر الإجابة **الصحيحة** خلال ${sec(game, 25)} ثانية`, [new ActionRowBuilder().addComponents(
        new StringSelectMenuBuilder().setCustomId('v').setPlaceholder('اختر').addOptions(list.map((o, k) => ({ label: o.text.slice(0, 100) || '-', value: `${k}`, emoji:emojiData('bluff') }))))]);
      await listen(game, msg, 25_000, async (i, col) => {
        if (!players.has(i.user.id)) return note(i, `${e('cross')} أنت خارج اللعبة.`);
        const choice = list[Number(i.values[0])];
        if (choice.owners.includes(i.user.id)) return note(i, 'ما تقدر تختار إجابتك.');
        votes.set(i.user.id, choice);
        await note(i, 'تم التصويت','vote');
        if (votes.size === players.size) col.stop();
      });
      if (game.stopped) return;
      await kickIdle(game, players, [...players.keys()].filter(id => !votes.has(id)));
      for (const [voter, choice] of votes) {
        if (choice.text === right && !choice.owners.length) add(points, voter, 1);
        for (const owner of choice.owners) add(points, owner, 1);
      }
      await msg.edit({ content: `${ask}\nالصحيحة: **${right}**\n${list.filter(o => o.owners.length).map(o => `${o.text} ← ${tags(o.owners)}`).join('\n')}`.slice(0, 1900), components: off(msg.components) });
      await pause(game, 4000);
    }
    await finish(game, points, players);
  }

  // توصيل بين فريقين: اللوحة نفسها أزرار (ديسكورد يسمح بـ 5×5: صف أسهم و4 صفوف)، والفوز 3 على خط
  async function connect4(game) {
    const players = await lobby(game, 'connect4', '', join(['تنقسمون فريقين', 'كل دور للاعب من الفريق', 'اضغط السهم عشان تنزل قرصك', 'أول فريق يوصل 3 على خط يفوز']));
    if (!players) return;
    const ids = shuffle([...players.keys()]), sides = [ids.filter((_, n) => n % 2 === 0), ids.filter((_, n) => n % 2)];
    const DISC = ['redpiece', 'goldpiece'], color = s => `${e(DISC[s])} ${['الأحمر', 'الأصفر'][s]}`;
    await plain(game, `${color(0)}: ${tags(sides[0])}\n${color(1)}: ${tags(sides[1])}`);
    const cells = Array(20).fill(0), turns = [0, 0];
    let side = 0;
    const board = (line = [], open = true) => [
      new ActionRowBuilder().addComponents([0, 1, 2, 3, 4].map(c => button(`${c}`, '', ButtonStyle.Primary,'down','▼').setDisabled(!open || Boolean(cells[c])))),
      ...[0, 1, 2, 3].map(r => new ActionRowBuilder().addComponents([0, 1, 2, 3, 4].map(c => {
        const n = r * 5 + c, b = button(`x${n}`, '', line.includes(n) ? ButtonStyle.Success : ButtonStyle.Secondary).setDisabled(true);
        return cells[n] ? b.setEmoji(emojiData(DISC[cells[n] - 1])) : b.setLabel('\u2800');
      }))),
    ];
    const drop = c => { for (let r = 3; r >= 0; r--) if (!cells[r * 5 + c]) return r * 5 + c; return -1; };
    const finishTeam = async winner => teamWin(game, sides[winner], winner);
    let msg;
    for (let moves = 0; moves < 20 && !game.stopped;) {
      const id = sides[side][turns[side]++ % sides[side].length];
      const screen = { content: `دور ${at(id)} (${color(side)}) — ${sec(game, 20)} ثانية`, components: board() };
      msg = msg ? await msg.edit(screen) : await game.send(screen);
      let placed = -1;
      await listen(game, msg, 20_000, async (i, col) => {
        if (i.user.id !== id) return note(i, `${e('clock')} انتظر دورك.`);
        placed = drop(Number(i.customId));
        if (placed < 0) return note(i, 'العمود مليان.');
        cells[placed] = side + 1;
        col.stop();
        await i.deferUpdate();
      });
      if (game.stopped) return;
      if (placed < 0) { // ما لعب دوره: يطلع، والدور للفريق الثاني
        sides[side].splice(sides[side].indexOf(id), 1);
        await kickIdle(game, players, [id]);
        side = 1 - side;
        if (!sides[1 - side].length) { await msg.edit({ components: board([], false) }); return finishTeam(side); }
        continue;
      }
      moves++;
      const line = line3(cells, placed);
      if (line) {
        await msg.edit({ content: `${e('cup')} **فاز الفريق ${color(side)}!**`, components: board(line, false) });
        return finishTeam(side);
      }
      side = 1 - side;
    }
    if (game.stopped) return;
    const lucky = rand([0, 1]);
    await msg.edit({ content: `${e('dice')} تعادل، القرعة طلعت الفريق ${color(1 - lucky)}`, components: board([], false) });
    await finishTeam(lucky);
  }

  // المزاد: مزايدة سرية على السؤال، والفايز بالمزاد يجاوب ويربح أو يخسر مبلغه
  async function auction(game) {
    const players = await lobby(game, 'auction', '', join(['كل لاعب معه 100', 'زايد بالسر على السؤال', 'صح تكسب مبلغك، وغلط تخسره']));
    if (!players) return;
    const money = new Map([...players.keys()].map(id => [id, 100]));
    const wallet = () => [...money].filter(([id]) => players.has(id)).sort((a, b) => b[1] - a[1]).map(([id, n]) => `${players.get(id)}: ${n}`).join('\n');
    for (let round = 1; round <= 6 && players.size && !game.stopped; round++) {
      const [ask, right, ...wrong] = draw('questions', QUESTIONS);
      const bids = await collect(game, players, `**مزاد ${round}/6** — ${ask}\nكم تزايد؟`, 20, ['مبلغ المزايدة'],
        ([v], id) => (Number.isInteger(toNumber(v)) && toNumber(v) >= 0 && toNumber(v) <= money.get(id) ? null : `اكتب رقم من 0 إلى ${money.get(id)}`), undefined);
      if (game.stopped) return;
      // التعادل: الأسبق
      const [best] = [...bids].map(([id, [v]]) => [id, toNumber(v)]).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]);
      if (!best) { await plain(game, 'ما أحد زايد.'); continue; }
      const [id, bid] = best, options = shuffle([right, ...wrong]);
      const msg = await plain(game, `${at(id)} كسبت المزاد بـ **${bid}**\n${ask}\n-# ${sec(game, 15)} ثانية`,
        rowsOf(options.map((o, k) => button(`${k}`, o, ButtonStyle.Primary,'n'+(k+1)))));
      let choice;
      await listen(game, msg, 15_000, async (i, col) => {
        if (i.user.id !== id) return note(i, `${e('clock')} انتظر دورك.`);
        choice = options[Number(i.customId)];
        col.stop();
        await i.deferUpdate();
      });
      if (game.stopped) return;
      if (choice === undefined) {
        await msg.edit({ content: `${ask}\nالجواب: **${right}**`, components: off(msg.components) });
        await kickIdle(game, players, [id]);
        continue;
      }
      const ok = choice === right;
      money.set(id, money.get(id) + (ok ? bid : -bid));
      await msg.edit({ content: `${ask}\nالجواب: **${right}**\n${at(id)} ${ok ? `كسب ${bid}` : `خسر ${bid}`}\n\n${wallet()}`.slice(0, 1900), components: off(msg.components, { [options.indexOf(right)]: ButtonStyle.Success }) });
      await pause(game, 4000);
    }
    if (game.stopped) return;
    const top = [...money].filter(([, n]) => n > 100).sort((a, b) => b[1] - a[1]).slice(0, 3);
    await finish(game, new Map(top.map(([id], k) => [id, 3 - k])), players);
  }

  async function facts(game) {
    const players = await lobby(game, 'facts', '', join(['تطلع معلومة', 'اختر حقيقة أو كذبة', 'الغلط أو التأخير يطلعك']));
    if (!players) return;
    const alive = new Set(players.keys());
    for (let n = 1; n <= 12 && alive.size > 1 && !game.stopped; n++) {
      const [claim, truth] = draw('facts', FACTS), answers = new Map();
      const msg = await plain(game, `**${n}.** ${claim}\n-# ${sec(game, 10)} ثانية | باقي ${alive.size}`,
        rowsOf([button('حقيقة', 'حقيقة', ButtonStyle.Success,'check'), button('كذبة', 'كذبة', ButtonStyle.Danger,'cross')]));
      await listen(game, msg, 10_000, async (i, col) => {
        if (!alive.has(i.user.id)) return note(i, `${e('cross')} أنت خارج اللعبة.`);
        if (answers.has(i.user.id)) return note(i, `${e('check')} إجابتك وصلت من قبل.`);
        answers.set(i.user.id, i.customId);
        if (answers.size === alive.size) col.stop();
        await note(i, `اخترت ${i.customId}`,'check');
      });
      if (game.stopped) return;
      for (const id of await kickIdle(game, players, [...alive].filter(id => !answers.has(id)))) alive.delete(id);
      const out = [...alive].filter(id => answers.get(id) !== truth);
      const everyone = out.length > 0 && out.length === alive.size;
      if (!everyone) out.forEach(id => alive.delete(id));
      await msg.edit({ content: `${claim}\nالجواب: **${truth}**\n${everyone ? 'الكل غلط، ما طلع أحد' : out.length ? `طلع: ${tags(out)}` : 'الكل صح'}`, components: off(msg.components) });
      await pause(game, 3000);
    }
    if (game.stopped) return;
    if (!alive.size) return game.channel.send(e('stop')+' ما بقى أحد يلعب، انتهت اللعبة بدون فائز.');
    await winners(game, [...alive]);
    await award(game, new Map([...alive].map(id => [id, t.reward(game.size)])));
  }

  async function year(game) {
    const players = await lobby(game, 'year', '', join(['يطلع حدث', 'خمن سنته', 'الأقرب 3 نقاط ثم 2 ثم 1']));
    if (!players) return;
    const points = new Map();
    for (let n = 1; n <= Math.min(5, YEARS.length) && players.size && !game.stopped; n++) {
      const [event, real] = draw('years', YEARS);
      const head = `**${n}/5:** في أي سنة: **${event}**؟\n-# اكتب السنة في الشات، عندكم ${sec(game, 25)} ثانية`;
      const msg = await plain(game, head);
      const guesses = await guessing(game, players, msg, head, 25, {
        parse: text => { const v = toNumber(text); return Number.isInteger(v) && v > 0 && v < 3000 ? v : null; },
        key: v => v, mark: () => '✅', show: v => `${v}`,
      });
      if (game.stopped) return;
      const won = closest(guesses, Number(real));
      for (const [id, p] of won) add(points, id, p);
      await plain(game, `السنة: **${real}**\n${[...won].map(([id, p]) => `${at(id)} +${p}`).join('\n') || 'ما أحد خمن'}`, [], false);
      await pause(game, 3000);
    }
    await finish(game, points, players);
  }

  // وردل جماعي: الكل يخمن من الشات، 8 محاولات مشتركة و3 لكل شخص
  async function wordle(game) {
    const word = draw('wordle', WORDLE), target = [...norm(word)], rows = [], tries = new Map(), MAX_ROWS = 8;
    const screen = text => view(wordleBoard(rows, MAX_ROWS), withIcon(game.key,text));
    await game.send(screen(`**وردل** — خمن كلمة من 5 حروف في الشات\n-# ${e('w2')} مكانه صح، ${e('w1')} موجود، ${e('w0')} مو موجود | 3 محاولات لكل شخص`));
    const end = Date.now() + 180_000 * (game.scale ?? 1);
    while (rows.length < MAX_ROWS && !game.stopped) {
      const left = (end - Date.now()) / 1000 / (game.scale ?? 1);
      if (left <= 0) break;
      const message = await chat(game, id => (tries.get(id) ?? 0) < 3,
        x => /^[\u0621-\u064A]{5}$/.test(x.trim()), left);
      if (!message) break;
      if (!canPlay(game.guildId, message.member)) continue;
      const guess = message.content.trim(), id = message.author.id;
      tries.set(id, (tries.get(id) ?? 0) + 1);
      rows.push({ letters: [...guess], marks: wordleMarks([...norm(guess)], target) });
      const won = norm(guess) === norm(word);
      await game.send(screen(won ? `${e('cup')} ${at(id)} جابها: **${word}**` : `باقي ${MAX_ROWS - rows.length} محاولات`));
      if (won) {
        const points = t.reward(), member = message.member;
        const avatar = await loadAvatar(member?.displayAvatarURL?.({ extension: 'png', size: 256 }));
        game.shownWinner=id;
        await game.send(box({ image: winnerCard(member?.displayName ?? 'الفائز', 'حل وردل', points, avatar,t.gameStyle(game,id,member)), text: `## ${e('cup')} مبروك ${at(id)}` }));
        return award(game, new Map([[id, points]]));
      }
    }
    if (!game.stopped) await game.channel.send(`${e('clock')} انتهت، الكلمة كانت: **${word}**`);
  }

  return { auction, facts, year, wordle, teams, troulette, price, country, replica, bomb, chain, cipher, bluff, connect4 };
}

export function wordleMarks(guess, target) {
  const marks = guess.map((c, k) => (c === target[k] ? 2 : 0));
  const rest = target.filter((_, k) => marks[k] !== 2);
  guess.forEach((c, k) => {
    const n = rest.indexOf(c);
    if (!marks[k] && n >= 0) { marks[k] = 1; rest.splice(n, 1); }
  });
  return marks;
}
// لوحة 4×5: ترجع خانات الخط الفائز (3 أو أكثر) أو null
export function line3(cells, at) {
  const r = Math.floor(at / 5), c = at % 5, v = cells[at];
  for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]]) {
    const line = [at];
    for (const s of [1, -1]) for (let k = 1; k < 5; k++) {
      const y = r + dr * k * s, x = c + dc * k * s;
      if (y < 0 || y > 3 || x < 0 || x > 4 || cells[y * 5 + x] !== v) break;
      line.push(y * 5 + x);
    }
    if (line.length >= 3) return line;
  }
  return null;
}
function toNumber(v) {
  const s = v.replace(/[٠-٩]/g, d => d.charCodeAt(0) & 15).replace(/[$,\s]/g, '');
  return s ? Number(s) : NaN;
}
