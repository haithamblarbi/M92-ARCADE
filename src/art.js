import {regalia,insignia,motion} from './insignia.js';
import { symbol, symbols } from './symbols.js';
import { scoped } from './scope.js';
// ثيم M92: ورق لعب بألوان السيرفر. كل المقاسات مبنية على شاشة الجوال (عرض 900 وخط كبير)
import { createCanvas, GifEncoder, GlobalFonts, loadImage } from '@napi-rs/canvas';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
for (const w of [600, 800]) for (const [file, name] of [['arabic', 'A'], ['latin', 'L']])
  GlobalFonts.registerFromPath(require.resolve(`@fontsource/cairo/files/cairo-${file}-${w}-normal.woff2`), `${name}${w}`);

export const C = scoped('C', { paper: '#EEF0F8', ink: '#0A0A4F', blue: '#1418C4', silver: '#D9DDF0', gold: '#F4C24B', red: '#B3264A', green: '#12775A',
  accent: '#1418C4', frame: '#C99A2E', bgTop: '#15158A', bgMid: '#0B0B55', bgBottom: '#050530', glow1: '#3B46FF', glow2: '#7A2BD9', brand: 'M92', brandFull: 'M92 KINGDOM' });
// صور من البانل: خلفية البطاقات وشخصية كل لعبة
export const BG = scoped('BG', { image: null });
export const IMAGES = scoped('IMAGES', {});
const W = 900;

export function tools(width, height, clear = false) {
  const canvas = createCanvas(width, height), ctx = canvas.getContext('2d');
  const box = (x, y, w, h, color, r = 18) => { ctx.fillStyle = color; ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill(); };
  // النص الطويل يصغر خطه بدل ما ينضغط
  const write = (s, x, y, size, color = C.ink, align = 'center', weight = 800, max = 800, dir = 'rtl') => {
    s = String(s).normalize('NFKC'); // الأسماء المزخرفة تطلع مربعات بدونها
    const font = n => `${n}px A${weight}, L${weight}`;
    ctx.font = font(size); ctx.direction = dir;
    const wide = ctx.measureText(s).width;
    if (wide > max) {
      ctx.font = font(Math.floor(size * Math.max(0.72, max / wide)));
      if (ctx.measureText(s).width > max) {
        if (!/[\u0600-\u06FF]/.test(s)) ctx.direction = 'ltr';
        const chars = [...s];
        while (chars.length > 1 && ctx.measureText(`${chars.join('')}…`).width > max) chars.pop();
        s = `${chars.join('').trimEnd()}…`;
      }
    }
    ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = 'alphabetic';
    const symbols = /^[\d\s×+\-−÷/?؟!|%#\u2066\u2069]+$/.test(s);
    const m = ctx.measureText(symbols ? s : 'لا');
    ctx.fillText(s, x, y + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
  };
  const card = (x, y, w, h, face = C.paper, line = C.ink) => {
    ctx.save(); ctx.shadowColor = '#000000AA'; ctx.shadowBlur = 26; ctx.shadowOffsetY = 12;
    box(x, y, w, h, face, 28); ctx.restore();
    if (face === C.paper) box(x, y, w, h, shade(x, y, y + h, '#FFFFFF', '#E1E5F6'), 28);
    const frame = (inset, color, width) => { ctx.strokeStyle = color; ctx.lineWidth = width; ctx.beginPath(); ctx.roundRect(x + inset, y + inset, w - inset * 2, h - inset * 2, 28 - inset * 0.6); ctx.stroke(); };
    frame(10, line, 3); frame(16, `${C.frame}99`, 1.5);
  };
  const shade = (x, y1, y2, top, bottom) => { const g = ctx.createLinearGradient(x, y1, x, y2); g.addColorStop(0, top); g.addColorStop(1, bottom); return g; };
  if (!clear) {
  const g = ctx.createLinearGradient(0, 0, 0, height);
  g.addColorStop(0, C.bgTop); g.addColorStop(0.55, C.bgMid); g.addColorStop(1, C.bgBottom);
  ctx.fillStyle = g; ctx.fillRect(0, 0, width, height);
  for (const [gx, gy, radius, color] of [[width * 0.85, 0, width * 0.7, `${C.glow1}55`], [0, height, width * 0.7, `${C.glow2}44`]]) {
    const glow = ctx.createRadialGradient(gx, gy, 0, gx, gy, radius);
    glow.addColorStop(0, color); glow.addColorStop(1, '#00000000'); ctx.fillStyle = glow; ctx.fillRect(0, 0, width, height);
  }
  for (let i = 0; i * 74 <= width; i++) for (let j = 0; j * 74 <= height; j++) {
    ctx.save(); ctx.translate(i * 74 + (j % 2) * 37, j * 74); ctx.rotate(Math.PI / 4);
    box(-6, -6, 12, 12, '#FFFFFF0C', 3); ctx.restore();
  }
  if (BG.image) { // قص من المنتصف بدون مط
    const k = Math.max(width / BG.image.width, height / BG.image.height);
    ctx.drawImage(BG.image, (width - BG.image.width * k) / 2, (height - BG.image.height * k) / 2, BG.image.width * k, BG.image.height * k);
  }
  }
  const k = width / 1200, T = { title: 84 * k, head: 52 * k, body: 40 * k, small: 32 * k };
  return { canvas, ctx, box, write, card, T, png: () => canvas.toBuffer('image/png') };
}

// لفّ النص داخل المساحة المتاحة قبل تصغيره حتى تبقى أسئلة اللعبة كاملة.
export function fittedLines(t, value, x, y, width, height, start, color) {
  if (/^\d+(?: - \d+)+$/.test(value)) {
    const codes=value.split(' - ');
    for(let z=start;z>=16;z-=2){
      t.ctx.font=z+'px A800, L800';
      const rows=[''];
      for(const code of codes){
        const next=rows.at(-1)?rows.at(-1)+' - '+code:code;
        if(t.ctx.measureText(next).width>width) rows.push(code);else rows[rows.length-1]=next;
      }
      if(rows.length*z*1.35<=height){
        rows.forEach((v,i)=>t.write(v,x,y+(i-(rows.length-1)/2)*z*1.35,z,color,'center',800,width,'ltr'));
        return;
      }
    }
  }
  const words = String(value).normalize('NFKC').trim().split(/\s+/);
  let size = start, lines;
  for (; size >= 14; size-=2) {
    t.ctx.font = size+'px A800, L800';
    t.ctx.direction = 'rtl';
    lines = [''];
    for (const word of words) {
      const last = lines.length-1;
      const next = (lines[last]+' '+word).trimStart();
      if (lines[last] && t.ctx.measureText(next).width > width) lines.push(word);
      else lines[last] = next;
    }
    if (lines.length*size*1.38 <= height && lines.every(v=>t.ctx.measureText(v).width<=width)) break;
  }
  const step = Math.min(height/lines.length, size*1.38);
  lines.forEach((v,i)=>t.write(v,x,y+(i-(lines.length-1)/2)*step,Math.min(size,step/1.25),color,'center',800,width));
}

// أيقونة داخل دائرة
function badge(t, key, x, y, r, face = C.silver) {
  const { ctx } = t;
  t.box(x - r, y - r, r * 2, r * 2, face, r);
  // طبقة لمعان خفيفة فوق كل الشارات (إحساس زجاجي موحّد، حتى بدون ما نلمس كل أيقونة لحالها)
  ctx.save();
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.clip();
  const gloss = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.05, x, y, r * 1.1);
  gloss.addColorStop(0, '#FFFFFF4D'); gloss.addColorStop(0.55, '#FFFFFF00'); gloss.addColorStop(1, '#00000026');
  ctx.fillStyle = gloss; ctx.fillRect(x - r, y - r, r * 2, r * 2);
  ctx.restore();
  icon(t, key, x, y, r / 72);
}

function icon(t, key, x, y, s) {
  const { ctx, box, write } = t;
  const picture = IMAGES[key];
  if (!picture && Object.hasOwn(symbols,key)) {
    ctx.save(); ctx.translate(x,y); ctx.scale(s,s);
    symbol(t,key,C); ctx.restore(); return;
  }
  if (picture) {
    const r = 70 * s, k = Math.max((r * 2) / picture.width, (r * 2) / picture.height);
    ctx.save(); ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.clip();
    ctx.drawImage(picture, x - picture.width * k / 2, y - picture.height * k / 2, picture.width * k, picture.height * k);
    return ctx.restore();
  }
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.strokeStyle = C.blue; ctx.lineWidth = 11; ctx.lineCap = 'round';
  // تدرج خفيف لرفع مستوى الأيقونات القديمة بدون ما نغير شكلها الأساسي
  const vgrad = (y1, y2, c1 = '#3B46FF', c2 = C.blue) => { const g = ctx.createLinearGradient(0, y1, 0, y2); g.addColorStop(0, c1); g.addColorStop(1, c2); return g; };
  if (key === 'chairs') {
    box(-24, -48, 48, 40, vgrad(-48, -8), 8); box(-34, -2, 68, 16, vgrad(-2, 14), 6);
    box(-28, 14, 10, 30, C.ink, 3); box(18, 14, 10, 30, C.ink, 3);
  } else if (key === 'roulette') {
    for (let i = 0; i < 6; i++) {
      const g = ctx.createRadialGradient(0, 0, 4, 0, 0, 52);
      if (i % 2) { g.addColorStop(0, '#2A2E6E'); g.addColorStop(1, C.ink); } else { g.addColorStop(0, '#3B46FF'); g.addColorStop(1, C.blue); }
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(0, 0);
      ctx.arc(0, 0, 52, i * Math.PI / 3, (i + 1) * Math.PI / 3); ctx.fill();
    }
    box(-11, -11, 22, 22, C.silver, 11);
  } else if (key === 'xo') {
    ctx.strokeStyle = vgrad(-22, 22); ctx.beginPath(); ctx.moveTo(-55, -22); ctx.lineTo(-11, 22); ctx.moveTo(-11, -22); ctx.lineTo(-55, 22); ctx.stroke();
    ctx.strokeStyle = vgrad(-24, 24); ctx.beginPath(); ctx.arc(32, 0, 24, 0, Math.PI * 2); ctx.stroke();
  } else if (key === 'wordle') { // ثلاث خانات: وحدة صح (أخضر) واثنتين عادي
    [[-48, '#1E8F6B', '#12775A'], [-4, '#3B46FF', C.blue], [40, '#2A2E6E', C.ink]].forEach(([px, c1, c2]) => {
      const g = ctx.createLinearGradient(0, -22, 0, 22); g.addColorStop(0, c1); g.addColorStop(1, c2);
      box(px, -22, 36, 44, g, 9);
    });
    ctx.strokeStyle = C.paper; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(-42, 0); ctx.lineTo(-33, 9); ctx.lineTo(-18, -11); ctx.stroke(); // صح بالخانة الخضراء
  } else if (key === 'auction') { // مطرقة المزاد
    ctx.save(); ctx.rotate(-0.55);
    box(-44, -44, 56, 24, vgrad(-44, -20, '#3B46FF', C.blue), 10); // رأس المطرقة
    box(-10, -32, 14, 70, vgrad(-32, 38, '#8791BC', '#3A4272'), 6); // اليد
    ctx.restore();
    box(-44, 30, 88, 14, C.ink, 7); // القاعدة
  } else if (key === 'facts') { // حقيقة (صح) أو كذبة (خطأ) داخل نفس الفقاعة
    box(-61, -36, 74, 72, vgrad(-36, 36, '#1E8F6B', '#12775A'), 24);
    box(-4, -36, 66, 72, vgrad(-36, 36, '#B3264A', '#7A1A33'), 24);
    ctx.strokeStyle = C.paper; ctx.lineWidth = 8; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-38, 2); ctx.lineTo(-27, 13); ctx.lineTo(-10, -10); ctx.stroke(); // صح
    ctx.beginPath(); ctx.moveTo(22, -8); ctx.lineTo(42, 12); ctx.moveTo(42, -8); ctx.lineTo(22, 12); ctx.stroke(); // خطأ
  } else if (key === 'year') { // تقويم فيه يوم مميز
    box(-48, -40, 96, 88, vgrad(-40, 48, '#8791BC', '#3A4272'), 16);
    box(-48, -40, 96, 26, vgrad(-40, -14), 13);
    for (const px of [-28, 28]) box(px - 5, -50, 10, 20, C.ink, 5); // حلقات التقويم
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
      const sel = r === 1 && c === 1;
      box(-32 + c * 24, -6 + r * 17, 16, 13, sel ? C.gold : '#EEF0F8C9', 4);
    }
  } else if (key === 'wyr') { // لو خيروك: سهمين يفترقان من نقطة وحدة
    ctx.lineWidth = 12;
    ctx.strokeStyle = vgrad(-48, 0, '#3B46FF', C.blue);
    ctx.beginPath(); ctx.moveTo(0, 48); ctx.lineTo(0, 4); ctx.lineTo(-40, -38); ctx.stroke();
    ctx.strokeStyle = vgrad(0, 48, C.blue, C.ink);
    ctx.beginPath(); ctx.moveTo(0, 4); ctx.lineTo(40, -38); ctx.stroke();
    for (const side of [-1, 1]) { ctx.beginPath(); ctx.moveTo(side * 40 - side * 14, -38 + 4); ctx.lineTo(side * 40, -38); ctx.lineTo(side * 40 - side * 4, -38 + 15); ctx.stroke(); }
  } else if (key === 'mafia') { // الزعيم: قبعة مايلة وياقة مرفوعة وعيون من الظل (نسخة محسّنة: تدرجات أعمق وإضاءة بدل الظل)
    const fill = (top, bottom, y1, y2, x1 = -30, x2 = 30) => { const g = ctx.createLinearGradient(x1, y1, x2, y2); g.addColorStop(0, top); g.addColorStop(1, bottom); return g; };
    const shape = (color, draw) => { ctx.fillStyle = color; ctx.beginPath(); draw(); ctx.closePath(); ctx.fill(); };
    const poly = (color, points) => shape(color, () => points.forEach(([x, y], n) => ctx[n ? 'lineTo' : 'moveTo'](x, y)));
    const bg = ctx.createRadialGradient(-18, -22, 6, 0, 0, 92);
    bg.addColorStop(0, '#3540E8'); bg.addColorStop(0.55, '#15168F'); bg.addColorStop(1, '#05062E');
    box(-66, -66, 132, 132, bg, 66);
    ctx.beginPath(); ctx.arc(0, 0, 66, 0, Math.PI * 2); ctx.clip();
    shape(fill('#D7DCF4', '#5C668F', 10, 68), () => { ctx.moveTo(-60, 70); ctx.bezierCurveTo(-56, 32, -38, 24, -18, 18); ctx.lineTo(18, 18); ctx.bezierCurveTo(38, 24, 56, 32, 60, 70); }); // الأكتاف
    poly('#15154E', [[-17, -6], [17, -6], [13, 25], [-13, 25]]); // الرقبة
    poly('#F3F5FC', [[-13, 24], [13, 24], [0, 58]]); // القميص
    shape(fill('#2A33E8', '#0B0D6E', 26, 62, -4, 4), () => { ctx.moveTo(-4, 28); ctx.lineTo(4, 28); ctx.lineTo(7.5, 52); ctx.lineTo(0, 63); ctx.lineTo(-7.5, 52); }); // الربطة
    poly('#5661F0', [[-4, 28], [-1, 28], [-2.5, 56], [-5.5, 52]]); // لمعة الربطة
    shape(fill('#9099C6', '#394073', 0, 52, -40, -8), () => { ctx.moveTo(-18, -4); ctx.lineTo(-39, 32); ctx.lineTo(-21, 35); ctx.lineTo(0, 62); ctx.lineTo(-13, 24); }); // الياقة اليسار
    shape(fill('#737CAC', '#272E5C', 0, 52, 8, 40), () => { ctx.moveTo(18, -4); ctx.lineTo(39, 32); ctx.lineTo(21, 35); ctx.lineTo(0, 62); ctx.lineTo(13, 24); }); // الياقة اليمين
    ctx.strokeStyle = '#E7EAF7AA'; ctx.lineWidth = 1.6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-18, -2); ctx.lineTo(-37, 31); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(18, -2); ctx.lineTo(37, 31); ctx.stroke(); // لمعة حواف الياقتين
    shape('#070721', () => { ctx.moveTo(-20, -20); ctx.lineTo(20, -20); ctx.bezierCurveTo(20, 8, 13, 24, 0, 29); ctx.bezierCurveTo(-13, 24, -20, 8, -20, -20); }); // الوجه
    for (const side of [-1, 1]) poly('#F7F8FD', [[side * 4, 0], [side * 17, -6], [side * 14.5, 1.5], [side * 6.5, 3.5]]); // العيون
    ctx.rotate(-0.08);
    shape(fill('#F5F6FC', '#8E97C4', -58, -18, -30, 10), () => { ctx.moveTo(-29, -16); ctx.lineTo(-25, -48); ctx.quadraticCurveTo(-22, -60, -9, -56); ctx.quadraticCurveTo(0, -49, 9, -56); ctx.quadraticCurveTo(22, -60, 25, -48); ctx.lineTo(29, -16); }); // تاج القبعة
    ctx.strokeStyle = '#FFFFFFCC'; ctx.lineWidth = 2; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-27, -20); ctx.quadraticCurveTo(-24, -46, -11, -53); ctx.stroke(); // لمعة التاج
    poly(fill('#2C36E8', '#0B0D6E', -34, -34, -27, 27), [[-26.5, -32], [26.5, -32], [29, -16], [-29, -16]]); // شريط القبعة
    shape(fill('#FFFFFF', '#AEB6DC', -24, 2, -58, 58), () => { ctx.moveTo(-56, -13); ctx.quadraticCurveTo(-32, -24, 0, -21); ctx.quadraticCurveTo(32, -24, 56, -16); ctx.quadraticCurveTo(36, -3, 0, -7); ctx.quadraticCurveTo(-38, -3, -56, -13); }); // الحافة
    ctx.strokeStyle = '#FFFFFFD9'; ctx.lineWidth = 1.6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-50, -14.5); ctx.quadraticCurveTo(-30, -23, 0, -20); ctx.quadraticCurveTo(28, -23, 48, -16.5); ctx.stroke(); // لمعة الحافة بدل الظل
  } else if (key === 'spy') { // عدسة، وعلامة الاستفهام في مركزها بالضبط
    ctx.strokeStyle = C.ink; ctx.lineWidth = 17; ctx.beginPath(); ctx.moveTo(14, 14); ctx.lineTo(40, 40); ctx.stroke();
    box(-44, -44, 68, 68, C.paper, 34);
    ctx.strokeStyle = C.blue; ctx.lineWidth = 11; ctx.beginPath(); ctx.arc(-10, -10, 34, 0, Math.PI * 2); ctx.stroke();
    write('؟', -10, -10, 46, C.ink);
  } else if (key === 'mines') { // لغم
    ctx.strokeStyle = C.ink; ctx.lineWidth = 9;
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(52 * Math.cos(a), 52 * Math.sin(a)); ctx.stroke(); }
    { const g = ctx.createRadialGradient(-14, -14, 4, 0, 0, 48); g.addColorStop(0, '#3A3F72'); g.addColorStop(1, C.ink); box(-34, -34, 68, 68, g, 34); }
    box(-18, -20, 18, 18, C.silver, 9);
  } else if (key === 'rps') { // ثلاث دوائر منفصلة: حجرة وورقة ومقص
    for (const [px, py] of [[0, -31], [31, 24], [-31, 24]]) {
      const g = ctx.createRadialGradient(px - 10, py - 10, 2, px, py, 30); g.addColorStop(0, '#3B46FF'); g.addColorStop(1, C.blue);
      box(px - 27, py - 27, 54, 54, g, 27);
    }
    ctx.fillStyle = C.paper; ctx.beginPath(); // حجرة
    [[-14, -26], [-9, -41], [4, -45], [14, -35], [12, -21], [-4, -18]].forEach(([a, b], n) => ctx[n ? 'lineTo' : 'moveTo'](a, b));
    ctx.fill();
    box(20, 9, 22, 30, C.paper, 3); for (const y of [15, 22, 29]) box(24, y, 14, 3, C.blue, 1); // ورقة
    ctx.strokeStyle = C.paper; ctx.lineWidth = 4; // مقص
    ctx.beginPath(); ctx.moveTo(-40, 9); ctx.lineTo(-27, 29); ctx.moveTo(-22, 9); ctx.lineTo(-35, 29); ctx.stroke();
    for (const px of [-38, -24]) { ctx.beginPath(); ctx.arc(px, 35, 6, 0, Math.PI * 2); ctx.stroke(); }
  } else if (key === 'quiz') { // فقاعة سؤال متماثلة
    box(-48, -46, 96, 76, vgrad(-46, 30), 24);
    ctx.fillStyle = C.blue; ctx.beginPath(); ctx.moveTo(-15, 28); ctx.lineTo(15, 28); ctx.lineTo(0, 49); ctx.fill();
    write('؟', 0, -8, 56, C.paper);
  } else if (key === 'math') { // أربع عمليات في أربع خانات
    ['+', '−', '×', '÷'].forEach((op, n) => {
      const px = n % 2 ? 4 : -48, py = n > 1 ? 4 : -48;
      box(px, py, 44, 44, n % 3 ? C.ink : C.blue, 11); write(op, px + 22, py + 22, 40, C.paper);
    });
  } else if (key === 'shield' || key === 'heart') {
    ctx.fillStyle = vgrad(-52, 54); ctx.beginPath();
    if (key === 'shield') {
      ctx.moveTo(0, -52); ctx.lineTo(44, -34); ctx.quadraticCurveTo(42, 30, 0, 54); ctx.quadraticCurveTo(-42, 30, -44, -34);
    } else {
      ctx.moveTo(0, 48); ctx.bezierCurveTo(-78, -4, -44, -66, 0, -22); ctx.bezierCurveTo(44, -66, 78, -4, 0, 48);
    }
    ctx.fill();
    if (key === 'shield') { ctx.strokeStyle = C.paper; ctx.beginPath(); ctx.moveTo(-18, 0); ctx.lineTo(-4, 15); ctx.lineTo(21, -16); ctx.stroke(); }
  } else if (key === 'pass') { // سهم دائري
    ctx.lineWidth = 12; ctx.strokeStyle = vgrad(-36, 36); ctx.beginPath(); ctx.arc(0, 0, 36, -0.2, Math.PI * 1.55); ctx.stroke();
    ctx.fillStyle = vgrad(-56, -16); ctx.beginPath(); ctx.moveTo(2, -56); ctx.lineTo(38, -36); ctx.lineTo(2, -16); ctx.fill();
  } else if (key === 'double') {
    write('×2', 0, 0, 76, C.blue, 'center', 800, 120, 'ltr');
  } else if (key === 'half') {
    write('50', 0, -4, 70, C.blue); box(-40, 34, 80, 10, C.ink, 5);
  } else if (key === 'move') { // سهمين متعاكسين: تغيير المكان
    ctx.beginPath();
    ctx.moveTo(-40, -18); ctx.lineTo(36, -18); ctx.moveTo(16, -38); ctx.lineTo(38, -18); ctx.lineTo(16, 2);
    ctx.moveTo(40, 26); ctx.lineTo(-36, 26); ctx.moveTo(-16, 6); ctx.lineTo(-38, 26); ctx.lineTo(-16, 46); ctx.stroke();
  } else if (key === 'boost') {
    ctx.beginPath();
    ctx.moveTo(-34, 6); ctx.lineTo(0, -34); ctx.lineTo(34, 6);
    ctx.moveTo(-34, 36); ctx.lineTo(0, 4); ctx.lineTo(34, 36); ctx.stroke();
  } else if (key === 'radar') {
    ctx.lineWidth = 8;
    for (const r of [18, 34, 50]) { ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke(); }
    box(14, -30, 18, 18, C.ink, 9);
  } else if (key === 'bulb') {
    box(-32, -50, 64, 64, vgrad(-50, 14), 32); box(-16, 16, 32, 12, C.ink, 4); box(-12, 32, 24, 12, C.ink, 4);
  } else if (key === 'cup') { // كأس
    ctx.lineWidth = 9;
    for (const px of [-32, 32]) { ctx.beginPath(); ctx.arc(px, -24, 18, 0, Math.PI * 2); ctx.stroke(); }
    box(-34, -48, 68, 54, vgrad(-48, 6), 16); box(-8, 2, 16, 28, C.blue, 3); box(-30, 28, 60, 16, C.ink, 6);
  } else { // هايد: عيون تطل من فوق جدار
    box(-30, -46, 60, 70, C.silver, 30); box(-32, -48, 64, 27, C.blue, 13);
    for (const px of [-18, 8]) box(px, -13, 10, 13, C.ink, 5);
    box(-52, 6, 104, 44, C.ink, 7);
    for (const y of [20, 34]) box(-48, y, 96, 3, C.silver, 1);
    for (const [px, y] of [[-24, 10], [22, 10], [0, 23], [-24, 37], [22, 37]]) box(px - 1, y, 3, 10, C.silver, 1);
    for (const px of [-42, 24]) box(px, -1, 18, 15, C.silver, 7);
  }
  ctx.restore();
}

// إيموجيات البوت الخاصة: مربع ملون وداخله رمز أبيض أو أيقونة اللعبة
// إيموجيات البوت: نظام واحد لكل السيرفرات، بلاطة رمادية فاتحة ورمز أزرق
const GRAY = '#9AA2C8', DARK = '#4A4F66';
export const EMOJIS = Object.fromEntries([...Object.keys(symbols), 'bag', 'check', 'cross', 'bolt', 'clock', 'stop', 'skip', 'up', 'pen', 'swords', 'target', 'equal',
  'sleep', 'dice', 'warn', 'box', 'roulette', 'shield', 'heart', 'cup', 'pass', 'mines', 'chairs', 'quiz',
  'xo', 'hide', 'mafia', 'spy', 'rps', 'math', 'wordle', 'auction', 'facts', 'year', 'wyr', 'double', 'half', 'move', 'boost', 'radar', 'bulb',
  'home', 'gear', 'users', 'chart', 'palette', 'disc0', 'disc1', 'disc2', 'w0', 'w1', 'w2', 'n1', 'n2', 'n3', 'n4', 'n5', 'n6', 'n7'].map(key => [key, true]));
const ICONS = ['roulette', 'shield', 'heart', 'cup', 'pass', 'mines', 'chairs', 'quiz', 'xo', 'hide', 'mafia', 'spy', 'race', 'rps', 'math', 'wordle',
  'auction', 'facts', 'year', 'wyr', 'double', 'half', 'move', 'boost', 'radar', 'bulb'];
export function emojiPng(key) {
  // الرسم بأربعة أضعاف المقاس لتنعيم الحواف عند العرض داخل الشات.
  const source=createCanvas(512,512), ctx=source.getContext('2d');
  ctx.scale(4,4);
  const rect=(pad,r,color)=>{
    ctx.fillStyle=color; ctx.beginPath();ctx.roundRect(pad,pad,128-2*pad,128-2*pad,r);ctx.fill();
  };
  const solid={disc0:DARK,disc1:C.blue,disc2:GRAY,w0:DARK,w1:GRAY,w2:C.blue}[key];
  if(key==='redpiece' || key==='goldpiece') {
    place(ctx,glyph(key),122);
  } else if(solid) {
    const disc=key.startsWith('disc');
    rect(2,disc?62:31,solid);
    ctx.strokeStyle=key==='disc0'?GRAY:'#FFFFFF77';ctx.lineWidth=4;
    ctx.beginPath(); ctx.roundRect(5,5,118,118,disc?59:28);ctx.stroke();
  } else {
    rect(1,31,C.blue);
    const fill=ctx.createLinearGradient(0,6,0,122);
    fill.addColorStop(0,'#FFFFFF');fill.addColorStop(1,'#E6E9FC');
    rect(7,25,fill);
    ctx.imageSmoothingQuality='high';
    const size=key==='stop'?68:/^n\d$/.test(key)?78:['check','cross','equal','up','chart'].includes(key)?83:90;
    place(ctx,glyph(key),size);
  }
  const out=createCanvas(128,128), target=out.getContext('2d');
  target.imageSmoothingQuality='high';
  target.drawImage(source,0,0,128,128);
  return out.toBuffer('image/png');
}

// الرمز على خلفية شفافة
function glyph(key) {
  const canvas = createCanvas(256, 256), ctx = canvas.getContext('2d');
  ctx.translate(64, 64);
  const box = (x, y, w, h, color, r = 18) => { ctx.fillStyle = color; ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill(); };
  const write = (s, x, y, size, color) => {
    ctx.font = `${size}px A800, L800`; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.direction = /[ء-ي]/.test(s) ? 'rtl' : 'ltr'; ctx.fillStyle = color;
    const m = ctx.measureText(s); ctx.fillText(s, x, y + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
  };
  if (ICONS.includes(key) || Object.hasOwn(symbols,key)) { icon({ ctx, box, write }, key, 64, 64, 0.96); return canvas; }
  ctx.strokeStyle = ctx.fillStyle = C.blue; ctx.lineWidth = 15; ctx.lineCap = ctx.lineJoin = 'round';
  const path = (pts, fill) => {
    ctx.beginPath(); pts.forEach(([x, y], n) => ctx[n ? 'lineTo' : 'moveTo'](x, y));
    if (fill) { ctx.closePath(); ctx.fill(); } else ctx.stroke();
  };
  const ring = (x, y, r) => { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke(); };
  if (key === 'check') path([[34, 66], [55, 87], [96, 43]]);
  else if (key === 'cross') { path([[40, 40], [88, 88]]); path([[88, 40], [40, 88]]); }
  else if (key === 'bolt') path([[72, 22], [36, 71], [60, 71], [54, 106], [92, 55], [68, 55]], true);
  else if (key === 'clock') { ctx.lineWidth=11;ring(64,64,40);path([[64,43],[64,64],[80,72]]); }
  else if (key === 'stop') box(36, 36, 56, 56, C.blue, 10);
  else if (key === 'skip') { path([[30, 38], [64, 64], [30, 90]], true); path([[62, 38], [96, 64], [62, 90]], true); path([[100, 40], [100, 88]]); }
  else if (key === 'up') { path([[64, 100], [64, 34]]); path([[38, 56], [64, 30], [90, 56]]); }
  else if (key === 'pen') { path([[46, 66], [80, 32], [96, 48], [62, 82]], true); path([[40, 72], [56, 88], [32, 96]], true); }
  else if (key === 'swords') {
    for (const m of [1, -1]) {
      ctx.save(); ctx.translate(64, 64); ctx.rotate(m * Math.PI / 4);
      path([[-7, 14], [-7, -38], [0, -50], [7, -38], [7, 14]], true); // النصل
      box(-19, 14, 38, 10, C.blue, 5); box(-5, 22, 10, 22, C.blue, 4); // الواقية والمقبض
      ctx.restore();
    }
  }
  else if (key === 'target') { ctx.lineWidth=11;ring(64,64,40);ring(64,64,20);box(59,59,10,10,C.blue,5); }
  else if (key === 'equal') { path([[38, 50], [90, 50]]); path([[38, 78], [90, 78]]); }
  else if (key === 'sleep') { path([[30, 62], [66, 62], [30, 100], [66, 100]]); path([[74, 30], [100, 30], [74, 56], [100, 56]]); }
  else if (key === 'dice') { ctx.lineWidth = 10; ctx.beginPath(); ctx.roundRect(28, 28, 72, 72, 16); ctx.stroke(); for (const [x, y] of [[45, 45], [64, 64], [83, 83], [83, 45], [45, 83]]) box(x - 7, y - 7, 14, 14, C.blue, 7); }
  else if (key === 'warn') { ctx.lineWidth = 10; path([[64, 26], [102, 96], [26, 96], [64, 26]]); path([[64, 52], [64, 70]]); box(58, 78, 12, 12, C.blue, 6); }
  else if (key === 'box') { ctx.lineWidth = 10; ctx.beginPath(); ctx.roundRect(34, 34, 60, 60, 12); ctx.stroke(); }
  else if (/^n\d$/.test(key)) write(key[1], 64, 64, 82, C.blue);
  else if (key === 'home') { path([[24, 62], [64, 28], [104, 62]]); path([[38, 62], [38, 100], [90, 100], [90, 62]]); }
  else if (key === 'gear') { ring(64, 64, 24); for (let n = 0; n < 8; n++) { const a = n * Math.PI / 4; path([[64 + 27 * Math.cos(a), 64 + 27 * Math.sin(a)], [64 + 40 * Math.cos(a), 64 + 40 * Math.sin(a)]]); } }
  else if (key === 'users') { ring(48, 46, 16); ring(88, 52, 11); ctx.beginPath(); ctx.arc(48, 102, 30, Math.PI, 0); ctx.stroke(); ctx.beginPath(); ctx.arc(90, 102, 20, Math.PI * 1.35, 0); ctx.stroke(); }
  else if (key === 'chart') { box(28, 66, 18, 38, C.blue, 5); box(55, 28, 18, 76, C.blue, 5); box(82, 48, 18, 56, C.blue, 5); }
  else if (key === 'palette') { ring(64, 64, 38); for (const [x, y] of [[48, 50], [72, 44], [84, 66], [46, 76]]) box(x - 7, y - 7, 14, 14, C.blue, 7); }
  else { // bag
    ctx.lineWidth = 10; ctx.beginPath(); ctx.arc(64, 48, 18, Math.PI, 0); ctx.stroke();
    box(30, 46, 68, 56, C.blue, 16); box(50, 66, 28, 14, C.paper, 6);
  }
  return canvas;
}

// يقص الفراغ حول الرمز ويخلي أطول ضلع فيه size
function place(target, source, size) {
  const { data } = source.getContext('2d').getImageData(0, 0, 256, 256);
  let left = 256, top = 256, right = 0, bottom = 0;
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) if (data[(y * 256 + x) * 4 + 3] > 20) {
    left = Math.min(left, x); right = Math.max(right, x + 1); top = Math.min(top, y); bottom = Math.max(bottom, y + 1);
  }
  const w = right - left, h = bottom - top, k = size / Math.max(w, h);
  target.drawImage(source, left, top, w, h, 64 - (w * k) / 2, 64 - (h * k) / 2, w * k, h * k);
}

export function lobbyCard({ key, title, steps, players, max = 40, open = true, seconds = 30, min = 4 }) {
  const big = players.length <= 8, per = big ? 4 : 8;
  // الصف كامل بعرض 1120 (هامش 40 من الجهتين)
  const cw = big ? 268 : 130, ch = big ? 210 : 140, gap = (1120 - per * cw) / (per - 1);
  const rows = Math.ceil(players.length / per);
  const t = tools(1200, rows ? 574 + rows * (ch + 16) : 640);
  const { ctx, box, write, card , T } = t;
  ctx.save(); ctx.translate(1010, 260);
  card(-150, -220, 300, 440);
  for (const flip of [0, Math.PI]) {
    ctx.save(); ctx.rotate(flip);
    write(C.brand, 67, -177, 27, C.blue, 'center', 800, 108);
    ctx.restore();
  }
  box(-105, -160, 210, 210, '#1418C41A', 105);
  icon(t, key, 0, -55, 1.6);
  fittedLines(t,title,0,104,242,103,T.head,C.ink);
  ctx.restore();
  card(40, 40, 790, 440);
  write('شرح اللعبة', 790, 100, T.head, C.blue, 'right');
  steps.forEach((s, i) => {
    const y = 173 + i * Math.min(79, 190 / Math.max(1, steps.length-1));
    box(753, y - 23, 46, 46, C.blue, 13); write(`${i + 1}`, 776, y, 27, C.paper);
    const text=s, center=y;
    ctx.font='30px A600, L600';
    if(ctx.measureText(text).width<=650) return write(text,740,center,T.body,C.ink,'right',600,650);
    const words=text.split(' ');
    let split=1;
    for(let k=2;k<words.length;k++)
      if(Math.abs(k-words.length/2)<Math.abs(split-words.length/2)) split=k;
    write(words.slice(0,split).join(' '),740,center-15,26,C.ink,'right',600,650);
    write(words.slice(split).join(' '),740,center+15,26,C.ink,'right',600,650);
  });
  box(75, 408, 340, 48, C.ink, 24); write(open ? `التسجيل مفتوح  |  أقل عدد ${min}` : 'انتهى التسجيل', 245, 432, T.small, C.paper, 'center', 800, 310);
  write(C.brand, 780, 432, 44, C.blue, 'right', 800, 310);
  write('اللاعبين', 1160, 525, T.body, C.paper, 'right'); write(`${players.length}/${max}`, 40, 525, T.body, C.silver, 'left');
  box(200, 524, 800, 3, '#D9DDF055', 2);
  if (!rows) write('بانتظار أول لاعب', 600, 575, T.small, C.silver, 'center', 600);
  players.forEach(({ name, avatar, style }, i) => {
    const inRow = Math.min(per, players.length - Math.floor(i / per) * per); // كل صف يتوسط
    const right = 600 + (inRow * cw + (inRow - 1) * gap) / 2;
    const x = right - cw - (i % per) * (cw + gap), y = 556 + Math.floor(i / per) * (ch + 16);
    const pad = big ? 14 : 8, pill = big ? 50 : 34, r = big ? 54 : 34;
    box(x, y, cw, ch, C.paper, big ? 26 : 18);
    const rim=style?.frame, radius=rim?r-5:r;
    const fy=y+(ch-pill-pad)/2+(rim?4:0);
    face(t,avatar,name,x+cw/2,fy,radius,rim?.color??C.gold);
    if(rim)regalia(t,rim,x+cw/2,fy,radius,C.ink);
    if(style?.badge && big){
      box(x+11,y+11,46,46,C.ink,23);
      insignia(ctx,style.badge,x+34,y+34,34,C.ink);
    }
    box(x + pad, y + ch - pill - pad, cw - pad * 2, pill, C.ink, pill / 2);
    write(name, x + cw / 2, y + ch - pad - pill / 2, big ? T.small : 22, C.paper, 'center', 800, cw - pad * 2 - (big ? 30 : 14));
  });
  return t.png();
}

// الأسماء على العجلة نفسها، والروليت حده 30 لاعب عشان تنقرأ
const restingTurn = (n, chosen) => -Math.PI / 2 - (chosen + 0.5) * (Math.PI * 2 / n);
const R = 430, D = (R + 16) * 2; // قطر القرص
// القرص يترسم مرة وحدة وبعدها ندوره، فالحركة أنعم وأسرع
function wheelDisc(names, chosen, done, icon) {
  const n = names.length, t = tools(D, D, true), { ctx, box, write } = t;
  const c = D / 2, step = (Math.PI * 2) / n, turn = restingTurn(n, chosen);
  box(c - R - 14, c - R - 14, (R + 14) * 2, (R + 14) * 2, C.silver, R + 14);
  for (let k = 0; k < 24; k++) {
    const d = k * Math.PI / 12; box(c + Math.cos(d) * (R + 7) - 5, c + Math.sin(d) * (R + 7) - 5, 10, 10, C.gold, 5);
  }
  const size = n > 24 ? 29 : n > 16 ? 34 : n > 10 ? 39 : 46;
  names.forEach((name, i) => {
    const from = turn + i * step, gold = done && i === chosen;
    ctx.fillStyle = gold ? C.gold : [C.blue, C.ink, '#2B35E0'][i === n - 1 && n % 2 ? 2 : i % 2];
    ctx.beginPath(); ctx.moveTo(c, c); ctx.arc(c, c, R, from, from + step); ctx.fill();
    ctx.strokeStyle = C.silver; ctx.lineWidth = 2; ctx.stroke();
    const mid = from + step / 2, flip = Math.cos(mid) < -0.01;
    ctx.save(); ctx.translate(c, c); ctx.rotate(flip ? mid + Math.PI : mid);
    write(name, flip ? -270 : 270, 0, size, gold ? C.ink : C.paper, 'center', 800, 270);
    ctx.restore();
  });
  return t.canvas;
}
function wheelFrame(names, chosen, turn, done, icon, disc) {
  const n = names.length, t = tools(W, 1040, true), { ctx, box, write, T } = t;
  const cx = 450, cy = 470, step = (Math.PI * 2) / n;
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(turn - restingTurn(n, chosen)); ctx.drawImage(disc, -D / 2, -D / 2); ctx.restore();
  // مركز العجلة: أفتار السيرفر
  box(cx - 100, cy - 100, 200, 200, C.paper, 100);
  if (icon) {
    ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, 90, 0, Math.PI * 2); ctx.clip(); ctx.drawImage(icon, cx - 90, cy - 90, 180, 180); ctx.restore();
  } else write(C.brand, cx, cy, 52, C.blue);
  ctx.fillStyle = C.gold; ctx.strokeStyle = C.ink; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(408, 8); ctx.lineTo(492, 8); ctx.lineTo(450, 80); ctx.closePath(); ctx.fill(); ctx.stroke();
  const under = Math.floor((((-Math.PI / 2 - turn) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2)) / step) % n;
  box(100, 925, 700, 110, done ? C.gold : C.paper, 55);
  write(names[under], 450, 980, T.title, C.ink, 'center', 800, 620);
  return t;
}
export const wheel = (names, chosen, icon) =>
  wheelFrame(names, chosen, restingTurn(names.length, chosen), true, icon, wheelDisc(names, chosen, true, icon)).png();

export const SPIN_MS = 4200;
function animate(count, total, scale, frame) {
  const delay = Math.round(total / count / 10) * 10;
  let gif, small;
  for (let f = 0; f <= count; f++) {
    const { canvas } = frame(f / count);
    const w = Math.round(canvas.width * scale), h = Math.round(canvas.height * scale);
    small ??= createCanvas(w, h);
    gif ??= new GifEncoder(w, h, { repeat: 1, quality: 20 });
    const c = small.getContext('2d'); c.clearRect(0, 0, w, h); c.drawImage(canvas, 0, 0, w, h);
    gif.addFrame(Buffer.from(c.getImageData(0, 0, w, h).data.buffer), w, h, { delay: f === count ? 60_000 : delay });
  }
  return gif.finish();
}
// لفة تبدأ سريعة وتهدى بنعومة حتى تقف على المختار
export function wheelSpin(names, chosen, icon) {
  const end = restingTurn(names.length, chosen), from = end - Math.PI * 2 * 3;
  const plainDisc = wheelDisc(names, chosen, false, icon), goldDisc = wheelDisc(names, chosen, true, icon);
  return animate(70, SPIN_MS, 0.6, p => wheelFrame(names, chosen, from + (end - from) * (1 - (1 - p) ** 3), p === 1, icon, p === 1 ? goldDisc : plainDisc));
}

// players: [{ name, avatar }] للـ X ثم O. turn: رقم صاحب الدور، line: خانات الفوز
export function xoBoard(cells, status, players, turn, line) {
  const t = tools(900, 900), { ctx, box, write, card , T } = t;
  write('إكس أو', 450, 62, T.title, C.paper);
  players.forEach(({ name, avatar }, k) => {
    const x = k ? 50 : 500, on = k === turn;
    card(x, 120, 350, 150);
    if (on) { ctx.strokeStyle = C.gold; ctx.lineWidth = 8; ctx.beginPath(); ctx.roundRect(x, 120, 350, 150, 28); ctx.stroke(); }
    face(t, avatar, name, x + 275, 195, 46, k ? C.red : C.blue);
    write(name, x + 205, 172, T.body, C.ink, 'right', 800, 180);
    write(k ? 'O' : 'X', x + 160, 228, 46, k ? C.red : C.blue, 'center', 800, 60, 'ltr');
  });
  write('ضد', 450, 195, 30, C.silver);
  card(190, 300, 520, 520);
  const at = i => [230 + (i % 3) * 150, 340 + Math.floor(i / 3) * 150];
  cells.forEach((v, i) => {
    const [x, y] = at(i);
    box(x, y, 140, 140, line?.includes(i) ? '#FFE7A6' : '#D9DDF0', 24);
    ctx.lineWidth = 19; ctx.lineCap = 'round'; ctx.beginPath();
    if (v === 'X') {
      ctx.strokeStyle = C.blue;
      ctx.moveTo(x + 38, y + 38); ctx.lineTo(x + 102, y + 102); ctx.moveTo(x + 102, y + 38); ctx.lineTo(x + 38, y + 102);
    } else if (v === 'O') { ctx.strokeStyle = C.red; ctx.arc(x + 70, y + 70, 38, 0, Math.PI * 2); }
    else write(`${i + 1}`, x + 70, y + 70, 46, '#525E8E');
    if (v) ctx.stroke();
  });
  if (line) {
    ctx.strokeStyle = C.gold; ctx.lineWidth = 16; ctx.lineCap = 'round'; ctx.beginPath();
    const [x1, y1] = at(line[0]), [x2, y2] = at(line[2]);
    ctx.moveTo(x1 + 70, y1 + 70); ctx.lineTo(x2 + 70, y2 + 70); ctx.stroke();
  }
  write(status, 450, 860, T.body, C.paper);
  return t.png();
}

// صورة دائرية، وإذا ما فيه أفتار نحط أول حرف
export function face(t, avatar, name, x, y, r, ring = C.paper) {
  const { ctx, box, write , T } = t;
  box(x - r - 6, y - r - 6, r * 2 + 12, r * 2 + 12, ring, r + 6);
  ctx.save(); ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.clip();
  if (avatar) ctx.drawImage(avatar, x - r, y - r, r * 2, r * 2);
  else { box(x - r, y - r, r * 2, r * 2, C.blue, 0); write([...name][0] ?? '؟', x, y, r, C.paper); }
  ctx.restore();
}

// منصة للثلاثة الأوائل، والباقين بأشرطة تبين الفرق
export function scoreboard(rows) {
  const rest = rows.slice(3), H = rows.length ? 690 + rest.length * 82 + 30 : 320;
  const t = tools(900, H), { ctx, box, write , T } = t;
  write('المتصدرين', 450, 59, 54, C.paper);
  if (!rows.length) write('ابدأ أول لعبة وتصدر القائمة', 450, 200, T.body, C.silver);
  const spots = [[450, 240, C.gold, 76, 190], [720, 300, C.silver, 62, 140], [180, 330, '#D79A6B', 62, 110]];
  rows.slice(0, 3).forEach(({ name, points, avatar }, i) => {
    const [x, y, color, r, block] = spots[i];
    box(x - 120, 650 - block, 240, block, color, 20);
    face(t, avatar, name, x, y, r, color);
    write(name, x, y + r + 40, T.body, C.paper, 'center', 800, 230);
    write(`${i + 1}`, x, 650 - block * .66, 48, C.ink);
    write(`${points} نقطة`, x, 650 - block*.24, 29, C.ink, 'center', 800, 214);
    if (!i) { // تاج
      ctx.fillStyle = C.gold; ctx.beginPath();
      [[-44, 0], [-52, -48], [-22, -24], [0, -60], [22, -24], [52, -48], [44, 0]]
        .forEach(([a, b], k) => ctx[k ? 'lineTo' : 'moveTo'](x + a, y - r - 4 + b));
      ctx.fill();
    }
  });
  rest.forEach(({ name, points, avatar }, i) => {
    const y = 680 + i * 82;
    box(60, y, 780, 70, '#FFFFFF14', 35);
    const wide = Math.max(70, 780 * points / Math.max(1, rows[0].points));
    box(840 - wide, y, wide, 70, '#2F3BE0AA', 35);
    write(`${i + 4}`, 800, y + 35, T.body, C.paper);
    face(t, avatar, name, 722, y + 35, 25);
    write(name, 675, y + 35, T.body, C.paper, 'right', 800, 400);
    write(`${points}`, 149, y + 35, T.body, C.gold, 'center', 800, 153);
  });
  return t.png();
}

// ملف اللاعب: المستوى والرتبة والرصيدين ومهمة اليوم
export function statsCard({ title, period, tiles, sections }) {
  const height = 330 + sections.reduce((sum, s) => sum + 120 + Math.max(1, s.rows.length) * 66, 0);
  const t = tools(1200, height), { box, write, card } = t;
  write(title, 600, 65, 58, C.paper, 'center', 800, 1100);
  write(period, 600, 125, 32, C.silver);
  const w = (1120 - (tiles.length - 1) * 20) / tiles.length;
  tiles.forEach(([label, value], n) => {
    const x = 1160 - w - n * (w + 20);
    card(x, 160, w, 140);
    write(String(value), x + w / 2, 209, 54, C.blue, 'center', 800, w-52);
    write(label, x + w / 2, 260, 30, C.ink, 'center', 600, w - 50);
  });
  let y = 325;
  for (const section of sections) {
    const h = 100 + Math.max(1, section.rows.length) * 66;
    card(40, y, 1120, h);
    write(section.title, 1120, y + 48, 40, C.blue, 'right');
    if (!section.rows.length) write('ما فيه بيانات في هالمدة', 600, y + 115, 32, C.ink, 'center', 600);
    const top = Math.max(1, ...section.rows.map(r => r.value));
    section.rows.forEach((r, n) => {
      const ry = y + 110 + n * 66;
      write(r.label, 1120, ry, 32, C.ink, 'right', 600, 290);
      box(150, ry - 17, 650, 34, C.silver, 17);
      const bar = 650 * r.value / top;
      if (bar > 0) box(800 - bar, ry - 17, bar, 34, n ? C.blue : C.gold, Math.min(bar/2,17)); // المتصدر ذهبي
      write(String(r.value), 104, ry, 31, C.ink, 'center', 800, 80);
    });
    y += h + 20;
  }
  return t.png();
}

const mint = '#65EFCE';
function orbit(t,x,y,r,color) {
  const {ctx,box}=t;
  ctx.save();ctx.translate(x,y);
  for (let i=0;i<60;i++) {
    ctx.rotate(Math.PI/30);
    box(-2,-r,4,i%5===0?17:8,i%5===0?color:'#FFFFFF55',2);
  }
  ctx.restore();
}
function meter(t,x,y,w,h,ratio,color) {
  t.box(x,y,w,h,'#FFFFFF20',h/2);
  const fill=Math.round(w*Math.min(1,Math.max(0,ratio)));
  if(fill) t.box(x+w-fill,y,fill,h,color,Math.min(h,fill)/2);
}
function brand(t,x,y) {
  t.write(C.brandFull,x,y,31,C.gold,'left',800,330,'ltr');
}
export function profileCard({name,avatar,level,rank,xp,floor,next,roulette,general,task,player={}}) {
  const t=tools(1200,838),{box,write}=t, color=player.style?.frame?.color??player.frame?.[2] ?? C.gold;
  box(40,36,1120,372,'#06152DEB',36);
  brand(t,86,92);
  const crest=player.style?.badge, rim=player.style?.frame;
  write(name,791,crest?158:152,crest?66:76,C.paper,'right',800,695);
  write(rank+'   •   المستوى '+level,790,234,42,color,'right',800,680);
  if(crest){
    box(430,60,360,56,'#121C46',28);
    insignia(t.ctx,crest,751,88,45,'#121C46');
    write(crest.title,714,88,32,crest.color,'right',800,260);
  }
  if(!rim)orbit(t,975,211,151,color);
  face(t,avatar,name,975,211,119,color);
  if(rim)regalia(t,rim,975,211,119,C.ink);
  meter(t,90,290,700,17,(xp-floor)/(next-floor),color);
  write('باقي '+(next-xp)+' نقطة للمستوى التالي',790,356,34,C.silver,'right',600,512);
  write(xp+' XP',90,356,33,color,'left',800,180,'ltr');
  [['رصيد الألعاب',general,mint],['رصيد الروليت',roulette,C.gold],['مرات الفوز',player.wins??0,'#BBA7FF']].forEach(([label,v,c],i)=>{
    const x=800-i*380;
    box(x,430,360,146,'#091930EE',24);
    box(x+319,460,9,82,c,5);
    write(label,x+294,470,33,C.silver,'right');
    write(v,x+294,531,53,c,'right',800,258);
  });
  box(40,600,1120,145,C.paper,26);
  write('مهمة اليوم',1110,641,32,C.blue,'right');
  write(task.text,1110,697,41,C.ink,'right',800,696);
  box(79,628,290,88,task.done?mint:C.gold,20);
  write(task.done?'اكتملت':'+'+task.reward+' نقاط',224,672,40,C.ink,'center',800,265);
  write(task.progress+' / '+task.goal,470,641,32,C.blue,'center',800,130,'ltr');
  write('الإنجازات  '+(player.unlocked??0)+' من '+(player.badges?.length??12),1135,790,34,C.paper,'right');
  write('الأيام المتتالية  '+(player.streak??0),60,790,34,C.paper,'left');
  return t.png();
}

export function scene(key, title, subtitle, picture) {
  const t = tools(1200, 480), { box, write, card , T } = t;
  card(40, 40, 1120, 390);
  badge(t, key, 950, 235, 140);
  write(title, 430, picture ? 122 : 153, T.title, C.blue, 'center', 800, 700);
  box(130, picture ? 174 : 225, 600, 4, C.silver, 2);
  if (picture) {
    const k=Math.min(390/picture.width,190/picture.height);
    const width=picture.width*k, height=picture.height*k;
    box(422-width/2,284-height/2,width+16,height+16,C.ink,12);
    t.ctx.drawImage(picture,430-width/2,292-height/2,width,height);
  } else fittedLines(t,subtitle,430,315,690,156,56,C.ink);
  return t.png();
}

function winnerFrame(name, why, points, avatar,style={}) {
  const t = tools(1200, 720), { ctx, box, write , T } = t;
  ctx.save(); ctx.translate(600, 260);
  for (let i = 0; i < 18; i++) { // أشعة خلف الفائز
    ctx.rotate(Math.PI / 9); ctx.fillStyle = '#F4C24B1C'; ctx.beginPath();
    ctx.moveTo(0, 0); ctx.lineTo(900, -70); ctx.lineTo(900, 70); ctx.fill();
  }
  ctx.restore();
  const colors = [C.gold, C.paper, '#5FC9A8', '#FF8270', '#6FA8FF'];
  for (let i = 0; i < 70; i++) { // قصاصات، توزيعها ثابت
    const x = (i * 173) % 1180 + 10, y = (i * 97) % 700 + 10;
    if (x > 280 && x < 920) continue;
    ctx.save(); ctx.translate(x, y); ctx.rotate(i); box(-9, -5, 18, 10, colors[i % 5], 3); ctx.restore();
  }

  const r=style.frame?126:150;
  face(t,avatar,name,600,260,r,style.frame?.color??C.gold);
  if(style.frame)regalia(t,style.frame,600,260,r,C.ink);
  ctx.fillStyle = '#C98F14'; // ذيول الشريط
  for (const side of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(600 + side * 350, 468); ctx.lineTo(600 + side * 500, 468); ctx.lineTo(600 + side * 455, 520);
    ctx.lineTo(600 + side * 500, 572); ctx.lineTo(600 + side * 350, 572); ctx.fill();
  }
  box(200, 440, 800, 110, C.gold, 20);
  write(name, 600, 488, 74, C.ink, 'center', 800, 740);
  if(style.frame||style.badge){
    box(408,12,384,62,C.ink,31);
    const pack=style.badge;
    if(pack)insignia(ctx,pack,747,43,44,C.ink);
    write(pack?.title??'الفائز',pack?574:600,43,36,pack?.color??C.gold,'center',800,290);
  }else{box(510, 72, 180, 62, C.gold, 31); write('الفائز', 600, 103, 36, C.ink);}
  write(why, 600, 600, T.body, C.paper, 'center', 600, 800);
  box(460, 635, 280, 62, C.paper, 31); write(`+${points} نقطة`, 600, 666, T.body, C.blue);
  write(C.brand, 1110, 675, T.small, C.silver);
  return t;
}

export function winnerCard(name,why,points,avatar,style={}){
  if(!style.win)return winnerFrame(name,why,points,avatar,style).png();
  const still=winnerFrame(name,why,points,avatar,{...style,win:null});
  const anim=tools(1200,720,true);
  return animate(18,1800,.62,p=>{
    anim.ctx.drawImage(still.canvas,0,0);
    motion(anim,style.win,p,600,225,402,150);
    return anim;
  });
}

// عدة دخوليات في دفعة واحدة، من دون إرسال رسالة مستقلة لكل لاعب.
export function flourish(list,slot='entry'){
  const entries=list.filter(x=>x.pack);
  if(!entries.length)return null;
  const visible=entries,height=visible.length*142;
  const base=tools(960,height);
  visible.forEach(({name,pack},n)=>{
    const y=71+n*142;
    base.box(12,y-61,936,122,'#090E37',25);
    for(const side of [-1,1])base.box(480+side*443-4,y-35,8,70,pack.color,4);
    base.write(name,480,y-22,42,C.paper,'center',800,494);
    base.write((slot==='entry'?'دخول  •  ':'فوز  •  ')+pack[slot],480,y+29,29,pack.color,'center',800,490);
  });
  const frame=tools(960,height,true);
  return animate(15,1500,.75,p=>{
    frame.ctx.drawImage(base.canvas,0,0);
    visible.forEach(({pack},n)=>motion(frame,pack,p,480,71+n*142,328,61));
    return frame;
  });
}

export async function loadAvatar(url) {
  if (!url) return null;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(3000) });
    return res.ok ? await loadImage(Buffer.from(await res.arrayBuffer())) : null;
  } catch { return null; }
}

// برج السباق: كل خطوة دور، والبرج يضيق لين القمة
// racers: { name, avatar, from, pos }
const FLOOR = 98, TOWER = 190;
function floorSpots(racers, key, goal) {
  const spots = [];
  for (let level = 0; level <= goal; level++) {
    const here = racers.map((_, i) => i).filter(i => racers[i][key] === level);
    const width = 640 + (goal - level) * (220 / goal), room = width - 130;
    const fits = Math.floor(room / 58), shown = here.length > fits ? here.slice(0, fits - 2) : here;
    const extra = here.length - shown.length, slots = shown.length + (extra ? 2 : 0);
    const gap = Math.min(112, room / Math.max(1, slots)), mid = 450 - 40;
    const y = TOWER + (goal - level) * FLOOR;
    shown.forEach((i, k) => { spots[i] = { x: mid + ((slots - 1) / 2 - k) * gap, y: y + 37, named: gap >= 84, gap }; });
    here.slice(shown.length).forEach(i => { spots[i] = { x: mid - ((slots - 1) / 2) * gap, y: y + 37, hidden: true, extra }; });
  }
  return spots;
}
function raceFrame(racers, goal, title, p) {
  const H = TOWER + (goal + 1) * FLOOR + 70;
  const t = tools(900, H), { ctx, box, write , T } = t;
  icon(t,'race',554,62,0.65);
  write('سابق', 413, 62, T.title, C.paper);
  write(title, 450, 130, T.body, C.silver, 'center', 600);
  const best = Math.max(...racers.map(r => (p < 1 ? r.from : r.pos)));
  for (let level = goal; level >= 0; level--) {
    const width = 640 + (goal - level) * (220 / goal), x = 450 - width / 2, y = TOWER + (goal - level) * FLOOR;
    const top = level === goal, lead = level === best && level > 0;
    box(x, y + 8, width, 86, '#02021F99', 20);
    box(x, y, width, 86, top ? '#5A4A1E' : lead ? '#3A46E8' : level % 2 ? '#1F22A0' : '#191C8C', 20);
    box(x + 14, y + 2, width - 28, 4, top || lead ? C.gold : '#FFFFFF30', 2);
    box(x + width - 74, y + 14, 58, 58, top ? C.gold : C.paper, 16);
    if (level) write(`${level}`, x + width - 45, y + 43, 32, C.ink);
    else icon(t, 'race', x + width - 45, y + 43, 0.42);
    if (!racers.some(r => r.pos === level) && !top) box(392, y + 40, 36, 6, '#FFFFFF26', 3);
  }
  if (!racers.some(r => r.pos === goal)) {
    badge(t, 'cup', 410, TOWER + 43, 34, C.gold);
    write('القمة', 505, TOWER + 43, T.body, C.gold);
  }
  const start = floorSpots(racers, 'from', goal), end = floorSpots(racers, 'pos', goal);
  const ease = p * p * (3 - 2 * p), chips = new Map();
  // اللي تحرك ينرسم آخر شي عشان يمر فوق الباقين
  racers.map((_, i) => i).sort((a, b) => (racers[a].pos - racers[a].from) - (racers[b].pos - racers[b].from)).forEach(i => {
    const { name, avatar, from, pos } = racers[i], a = start[i], b = end[i], moving = from !== pos && p < 1;
    const now = p < 0.5 ? a : b;
    if (now.hidden && !moving) { chips.set(`${now.x},${now.y}`, now); return; }
    const x = a.x + (b.x - a.x) * ease, y = a.y + (b.y - a.y) * ease - (moving ? Math.sin(Math.PI * p) * 46 : 0);
    const named = now.named && !moving, r = named ? 26 : 22;
    face(t, avatar, name, x, named ? y - 6 : y + 5, r, pos === best && p === 1 && pos > 0 ? C.gold : C.paper);
    if (named) {
      const w = Math.min(104, now.gap - 6);
      box(x - w / 2, y + 27, w, 26, '#0A0A4FE6', 13);
      write(name, x, y + 40, 21, C.paper, 'center', 800, w - 12);
    }
    if (pos > from && p > 0.6) {
      box(x + 8, y - 40, 42, 28, C.gold, 14);
      write(`+${pos - from}`, x + 29, y - 26, 22, C.ink, 'center', 800, 38, 'ltr');
    }
  });
  for (const { x, y, extra } of chips.values()) {
    box(x - 34, y - 18, 68, 40, C.paper, 20);
    write(`+${extra}`, x, y + 2, 25, C.ink, 'center', 800, 60, 'ltr');
  }
  write(C.brand, 450, H - 34, T.small, C.silver);
  return t;
}
export const raceBoard = (racers, goal, title) => raceFrame(racers, goal, title, 1).png();
export const RACE_MS = 2000;
export function raceAnim(racers, goal, title) {
  return animate(40, RACE_MS, 0.6, p => raceFrame(racers, goal, title, p));
}

// ---------- حجرة ورقة مقص ----------
function hand(ctx, kind, x, y, color, line) {
  ctx.save(); ctx.translate(x, y); ctx.fillStyle = color; ctx.strokeStyle = line; ctx.lineWidth = 6;
  const part = (px, py, w, h, angle = 0) => {
    ctx.save(); ctx.translate(px, py); ctx.rotate(angle);
    ctx.beginPath(); ctx.roundRect(-w / 2, -h / 2, w, h, Math.min(w, h) / 2); ctx.fill(); ctx.stroke(); ctx.restore();
  };
  part(0, 75, 70, 70); // الرسغ
  part(0, 30, 150, 110);
  if (kind === 'paper') [[-57, -55, 140], [-19, -72, 165], [19, -68, 158], [57, -46, 125]].forEach(([px, py, h]) => part(px, py, 36, h));
  else if (kind === 'scissors') {
    part(-40, -62, 40, 160, -0.3); part(6, -68, 40, 165, 0.12);
    part(36, -8, 38, 66); part(64, 6, 34, 56);
  } else [-55, -18, 19, 56].forEach(px => part(px, -22, 38, 70));
  part(-52, 34, 108, 44, kind === 'paper' ? 0.75 : 0.25); // الإبهام
  ctx.restore();
}
export function rpsCard(sides, done) {
  const t = tools(900, 460), { ctx, box, write } = t;
  sides.forEach((p, k) => {
    const x = k ? 230 : 670; // الأول على اليمين
    if (done && p.winner) box(x - 180, 20, 360, 420, '#F4C24B2E', 30);
    if (p.hand) hand(ctx, p.hand, x, 185, p.winner ? C.paper : '#8A8FAE', C.bgMid);
    else {
      box(x - 100, 85, 200, 200, p.ready ? C.green : '#FFFFFF1F', 100);
      if (p.ready) {
        ctx.lineCap='round'; ctx.lineJoin='round';ctx.lineWidth=18;ctx.strokeStyle=C.paper;
        ctx.beginPath();ctx.moveTo(x-42,185);ctx.lineTo(x-10,217);ctx.lineTo(x+46,155);ctx.stroke();
      } else write('؟',x,185,110,C.paper);
    }
    face(t, p.avatar, p.name, x, 345, 38, p.winner ? C.gold : C.paper);
    write(p.name, x, 415, 36, p.winner ? C.gold : C.paper, 'center', 800, 330);
  });
  write('VS', 450, 200, 56, C.silver, 'center', 800, 100, 'ltr');
  return t.png();
}
export function bracketCard(round, pairs, bye) {
  const t = tools(900, 190 + pairs.length * 110 + (bye.length ? 110 : 0)), { box, write } = t;
  write('البطولة', 450, 60, 60, C.paper);
  write(`الجولة ${round}`, 450, 125, 32, C.silver);
  const player = (p, x, y) => {
    box(x, y, 370, 86, '#FFFFFF1C', 43);
    face(t, p.avatar, p.name, x + 325, y + 43, 34, C.gold);
    write(p.name, x + 145, y + 43, 32, C.paper, 'center', 800, 260);
  };
  pairs.forEach(([a, b], n) => {
    const y = 165 + n * 110;
    player(a, 500, y); player(b, 30, y);
    box(415, y + 8, 70, 70, C.blue, 35); write('VS', 450, y + 43, 28, C.paper, 'center', 800, 60, 'ltr');
  });
  if (bye[0]) player(bye[0], 265, 165 + pairs.length * 110);
  return t.png();
}

// ---------- المتجر والحقيبة: تذاكر عرضية ----------
export const TILE = scoped('TILE', { shield: '#5FC9A8', pass: '#6FA8FF', double: '#FF9F5A', heart: '#F49AC1', move: '#B08CFF',
  radar: '#FFD54A', bulb: '#FFD54A', half: '#BFE3FF', boost: '#FF8270' });

// mode: shop يعرض السعر، bag يعرض العدد. wallets: [{ label, points }]
export function itemCards({ mode, title, wallets, points, items, page = 0, pages = 1 }) {
  const top = 230, rh = 190, H = top + Math.max(1, items.length) * (rh + 24) + 80;
  const t = tools(1200, H), { ctx, box, write, card , T } = t;
  write(title, 1150, 80, T.title, C.paper, 'right', 800, 560);
  write(mode === 'shop' ? 'الخاصية تشتغل مرة في المباراة' : 'خصائصك الجاهزة للعب', 1150, 175, T.small, C.silver, 'right', 600, 560);
  wallets.forEach(({ label, points: p }, i) => {
    const x = 50 + i * 262;
    card(x, 48, 240, 140);
    write(label, x + 120, 88, T.small, C.blue, 'center', 800, 200);
    write(`${p}`, x + 120, 140, T.head, C.ink);
  });
  if (!items.length) { card(50, top, 1100, rh); write('حقيبتك فاضية، تسوق من المتجر', 600, top + rh / 2, T.head, C.ink); }
  items.forEach((x, i) => {
    const y = top + i * (rh + 24), poor = mode === 'shop' && points < x.price;
    card(50, y, 1100, rh);
    // كعب التذكرة على اليسار
    box(61, y + 11, 244, rh - 22, poor ? '#D5D8E6' : mode === 'shop' ? C.gold : C.blue, 18);
    ctx.strokeStyle = C.ink; ctx.lineWidth = 4; ctx.setLineDash([10, 10]);
    ctx.beginPath(); ctx.moveTo(318, y + 26); ctx.lineTo(318, y + rh - 26); ctx.stroke(); ctx.setLineDash([]);
    for (const yy of [y, y + rh]) box(307, yy - 11, 22, 22, '#0C0C5C', 11);
    const ink = mode === 'bag' ? C.paper : poor ? C.red : C.ink;
    write(mode === 'shop' ? `${x.price}` : `×${x.count}`, 183, y + 78, T.head, ink, 'center', 800, 200, 'ltr');
    write(mode === 'bag' ? 'عندك' : poor ? 'ما يكفي' : 'نقطة', 183, y + 138, T.small, ink);
    box(973,y+28,134,134,C.blue,32);
    box(979,y+34,122,122,C.paper,27);
    icon(t,x.icon,1040,y+95,.99);
    write(x.name, 945, y + 62, T.head, C.ink, 'right', 800, 420);
    if (mode === 'shop' && x.owned) fittedLines(t,x.desc,738,y+129,414,81,T.small,'#475273');
    else fittedLines(t,x.desc,645,y+129,598,81,T.small,'#475273');
    const tag = mode === 'bag' ? x.label : x.auto ? 'تلقائية' : 'بالزر';
    box(350, y + 42, 160, 42, x.auto ? '#DDF3EA' : '#E3E8FF', 21);
    write(tag, 430, y + 63, T.small, x.auto ? C.green : C.blue, 'center', 800, 140);
    if (mode === 'shop' && x.owned) write(`عندك ${x.owned}`, 430, y + 128, T.small, C.blue, 'center', 800, 150);
  });
  write(C.brandFull, 600, H - 45, T.small, C.silver, 'center', 800, 540, 'ltr');
  if (pages > 1) write(`${page + 1} / ${pages}`, 1110, H - 45, T.small, C.silver, 'right', 800, 120, 'ltr');
  return t.png();
}

// لوحة وردل: أول حرف على اليمين. 2 مكانه صح، 1 موجود، 0 غير موجود
export function wordleBoard(rows, max) {
  const size = 96, gap = 14, width = 680, height = max * (size + gap) + 70;
  const { box, write, png, T } = tools(width, height);
  const left = (width - 5 * size - 4 * gap) / 2, colors = ['#4A4F66', '#9AA2C8', C.blue];
  for (let r = 0; r < max; r++) for (let k = 0; k < 5; k++) {
    const x = left + (4 - k) * (size + gap), y = 35 + r * (size + gap), row = rows[r];
    box(x, y, size, size, row ? colors[row.marks[k]] : C.paper, 18);
    if (row) write(row.letters[k], x + size / 2, y + size / 2, 48, row.marks[k] === 1 ? C.ink : '#FFFFFF');
  }
  return png();
}
