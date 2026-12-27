// تصاميم الأسئلة والخريطة ورسائل الفوز
import { ActionRowBuilder, AttachmentBuilder, ContainerBuilder, MediaGalleryBuilder, MediaGalleryItemBuilder, MessageFlags,
  SectionBuilder, SeparatorBuilder, TextDisplayBuilder, ThumbnailBuilder } from 'discord.js';
import { loadImage } from '@napi-rs/canvas';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { feature } from 'topojson-client';
import { C, face, tools, fittedLines } from './art.js';

const require = createRequire(import.meta.url);

// ---------- كونتينر ----------
// text: نص أو قائمة نصوص (بينها فواصل). thumb: رابط صورة جانبية. image: صورة كاملة. rows: أزرار/قوائم
export function box({ text, image, thumb, rows = [] }) {
  const c = new ContainerBuilder().setAccentColor(parseInt(C.accent.slice(1), 16));
  const words = s => new TextDisplayBuilder().setContent(s.slice(0, 3000));
  const [first, ...rest] = [text].flat();
  const filename=image?.subarray(0,3).toString()==='GIF'?'m.gif':'m.png';
  if (image) c.addMediaGalleryComponents(new MediaGalleryBuilder().addItems(new MediaGalleryItemBuilder().setURL('attachment://'+filename)));
  if (thumb) c.addSectionComponents(new SectionBuilder().addTextDisplayComponents(words(first)).setThumbnailAccessory(new ThumbnailBuilder().setURL(thumb)));
  else c.addTextDisplayComponents(words(first));
  for (const part of rest) c.addSeparatorComponents(new SeparatorBuilder()).addTextDisplayComponents(words(part));
  if (rows.length) c.addActionRowComponents(...rows.map(r => (r instanceof ActionRowBuilder ? r : ActionRowBuilder.from(r))));
  return { components: [c], files: image ? [new AttachmentBuilder(image, { name: filename })] : [], attachments: [],
    flags: MessageFlags.IsComponentsV2, allowedMentions: { parse: ['users'] } };
}

// ---------- كروت ----------
// صورة داخل إطار أبيض بدون مط
function framed(t, picture, x, y, w, h) {
  t.box(x, y, w, h, '#FFFFFF', 28);
  if (!picture) return;
  const k = Math.min((w - 30) / picture.width, (h - 30) / picture.height);
  t.ctx.drawImage(picture, x + (w - picture.width * k) / 2, y + (h - picture.height * k) / 2, picture.width * k, picture.height * k);
}
export async function photoCard({ title, subtitle, picture, name, price }) {
  const t = tools(1200, price ? 1040 : 940);
  t.write(title, 600, 75, 64, C.paper);
  t.write(subtitle, 600, 145, 34, C.silver, 'center', 600);
  framed(t, await loadImage(picture), 150, 195, 900, 600);
  t.write(name, 600, 860, 50, C.paper, 'center', 800, 1080);
  if (price) { t.box(440, 915, 320, 90, C.gold, 45); t.write(price, 600, 960, 52, C.ink, 'center', 800, 300, 'ltr'); }
  t.write(C.brand, 1110, price ? 990 : 900, 30, C.silver);
  return t.png();
}
// كت: السؤال هو التصميم
export function questionCard(heading, question) {
  const t = tools(1200, 640);
  t.card(50, 50, 1100, 540);
  t.box(470, 90, 260, 70, C.blue, 35); t.write(heading, 600, 125, 38, C.paper);
  fittedLines(t, question, 600, 340, 964, 316, 66, C.ink);
  t.write(C.brand, 600, 540, 30, C.blue);
  return t.png();
}
export function choiceCard(question) {
  const [a, ...b] = question.replace(/^لو خيروك\s*:\s*/, '').replace(/[؟?]\s*$/, '').split(' ولا ');
  if (!b.length) return questionCard('لو خيروك', question);
  const t = tools(1200, 700);
  t.write('لو خيروك', 600, 75, 70, C.paper);
  [[a, 620, C.blue], [b.join(' ولا '), 60, C.red]].forEach(([text, x, color]) => {
    t.box(x, 150, 520, 490, color, 34);
    fittedLines(t, text, x + (x<600?230:290), 395, 398, 408, 56, C.paper);
  });
  t.box(530, 325, 140, 140, C.gold, 70); t.write('ولا', 600, 395, 50, C.ink);
  t.write(C.brand, 600, 670, 30, C.silver);
  return t.png();
}

// ---------- الخريطة ----------
let land;
const shapes = () => (land ??= (() => {
  const atlas = JSON.parse(readFileSync(require.resolve('world-atlas/countries-50m.json'), 'utf8'));
  return feature(atlas, atlas.objects.countries).features.flatMap(f => (f.geometry?.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry?.coordinates ?? []));
})());
// guesses: [{ name, avatar, lat, lon, label }]  truth: { lat, lon, name }
export function mapCard(truth, guesses) {
  const W = 1200, H = guesses.length > 35 ? 960 : 820, t = tools(W, H), { ctx, box, write } = t;
  const all = [truth, ...guesses], lats = all.map(p => p.lat), lons = all.map(p => p.lon);
  const span = list => Math.max(...list) - Math.min(...list), mid = list => (Math.max(...list) + Math.min(...list)) / 2;
  const k = Math.min((W-190)/Math.max(50,span(lons)), (H-245)/Math.max(34,span(lats)));
  const cx = mid(lons), cy = mid(lats);
  const at = (lon, lat) => [W / 2 + (lon - cx) * k, H / 2 + 30 - (lat - cy) * k];
  ctx.fillStyle = '#A9D3F0'; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#EDE8D5'; ctx.strokeStyle = '#8C9A7A'; ctx.lineWidth = 1.2;
  for (const polygon of shapes()) {
    ctx.beginPath();
    for (const ring of polygon) { ring.forEach(([lon, lat], n) => ctx[n ? 'lineTo' : 'moveTo'](...at(lon, lat))); ctx.closePath(); }
    ctx.fill(); ctx.stroke();
  }
  const [tx, ty] = at(truth.lon, truth.lat), placed = [];
  for (const g of guesses) {
    const [gx,gy] = at(g.lon,g.lat);
    // احجز مساحة الاسم والمسافة مع الصورة، واختر أقرب مكان متاح لنقطة التخمين.
    let x,y,best=Infinity;
    for(let py=151;py<=H-87;py+=134) for(let px=79;px<=W-79;px+=148){
      if(Math.abs(px-tx)<86 && Math.abs(py+20-ty)<78) continue;
      if(placed.some(([a,b])=>px===a&&py===b)) continue;
      const d=(px-gx)**2+(py-gy)**2;
      if(d<best){x=px;y=py;best=d;}
    }
    if(x===undefined) continue;
    placed.push([x,y,g]);
    ctx.save();ctx.setLineDash([12,10]);ctx.strokeStyle=C.ink;ctx.lineWidth=3;
    ctx.beginPath();ctx.moveTo(gx,gy);ctx.lineTo(tx,ty);ctx.stroke();ctx.restore();
    lineToMarker(x,y,gx,gy);
  }
  function lineToMarker(x,y,gx,gy) {
    ctx.strokeStyle=C.blue;ctx.lineWidth=2;
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(gx,gy);ctx.stroke();
    box(gx-5,gy-5,10,10,C.blue,5);
  }
  for (const [x,y,g] of placed) {
    face(t,g.avatar,g.name,x,y,28,C.blue);
    box(x-69,y+31,138,57,C.ink,13);
    write(g.name,x,y+45,22,C.paper,'center',800,127);
    write(g.label,x,y+73,21,C.gold,'center',800,127);
  }
  box(tx - 18, ty - 18, 36, 36, '#FFFFFF', 18); box(tx - 12, ty - 12, 24, 24, C.red, 12);
  box(W / 2 - 250, 20, 500, 66, C.ink, 33); write(truth.name, W / 2, 53, 34, C.paper, 'center', 800, 470);
  return t.png();
}
