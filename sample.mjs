import {overview} from './src/stats.js'
import {dashboard} from './src/dashboard.js'
import {EMOJIS,emojiPng,lobbyCard,tools,C} from './src/art.js'
import {loadImage} from '@napi-rs/canvas'
import fs from 'node:fs'
fs.mkdirSync('preview',{recursive:true})
const now=Date.parse('2026-12-27T14:00Z')
const db={scores:{g:{1:20327}},stats:{g:{since:'2026-12-14',detailSince:'2026-12-14',days:{},users:{},games:{}}}}
const names={roulette:'روليت',mafia:'مافيا',chairs:'كراسي',fast:'أسرع',flag:'أعلام',xo:'إكس أو',mines:'لغم'}
for(let i=0;i<14;i++){
 const day=new Date(now-(13-i)*86400000).toISOString().slice(0,10)
 const n=[32,39,27,41,30,21,48,18,36,43,92,57,38,85][i]
 const d=db.stats.g.days[day]={games:{},users:{},channels:{aa:9,bb:4,cc:n-13},hours:{19:Math.ceil(n*.4),16:Math.floor(n*.3),12:n-Math.ceil(n*.4)-Math.floor(n*.3)}}
 const keys=Object.keys(names);
 for(let j=0;j<n;j++){
  let k=keys[[0,1,2,3,4,0,1,0,5,6,1,2,0,3,0,4,2,1,0,0][(j+3*i)%20]]
  d.games[k]=(d.games[k]??0)+1
  for(let a=0;a<(['fast','flag'].includes(k)?1:6);a++){
    const user=String((j*7+a+13*i)%89+1)
    const vals=((d.users[user]??={})[k]??=[0,0,0])
    if(!['fast','flag'].includes(k))vals[0]++
    if(!a)vals[1]++
  }
 }
}
for(let member of [null,'1']){
 const d=overview(db,'g',{now,member,members:1270,nameOf:k=>names[k]})
 const img=dashboard(d,{name:member?'إحصائيات هيثم':'إحصائيات M92 KINGDOM',period:'آخر 7 أيام',leader:'هيثم'})
 fs.writeFileSync('preview/M92-'+(member?'Player':'Server')+'.png',img)
}
process.env.M92_TEST='1';
const {GAMES}=await import('./src/index.js');
const keys=Object.keys(EMOJIS);
fs.mkdirSync('preview/emojis',{recursive:true});
const icons=new Map(await Promise.all(keys.map(async k=>{
  const png=emojiPng(k);
  fs.writeFileSync('preview/emojis/'+k+'.png',png);
  return [k,await loadImage(png)];
})));
const sheet=tools(1200,155+Math.ceil(keys.length/10)*115);
sheet.write('إيموجيات البوت',1140,75,50,C.paper,'right');
sheet.write('M92',126,75,44,C.gold);
for(const [i,k] of keys.entries()){
  const y=145+Math.floor(i/10)*115;
  if(i%10===0)sheet.box(35,y-10,1130,106,'#080A3C88',23);
  sheet.ctx.drawImage(icons.get(k),1066-i%10*112,y,86,86);
}
fs.writeFileSync('preview/M92-Emojis.png',sheet.png());
const lobby=await loadImage(lobbyCard({key:'race',title:GAMES.race.name,players:[],steps:[
  'شارك من الزر تحت الصورة','كل سؤال له 4 أجوبة وواحد صحيح','الصح يقدمك خطوة، والأسرع خطوتين','أول من يوصل قمة البرج (10) يفوز'
]}));
const t=tools(1200,1944);
t.ctx.drawImage(lobby,0,0);
t.box(0,640,1200,3,C.blue,0);
t.write('إيموجيات الألعاب',1154,718,52,C.paper,'right');
t.write('M92',110,718,42,C.gold);
const ordered=['race',...Object.keys(GAMES).filter(k=>k!=='race')];
for(const [i,k] of ordered.entries()){
  const y=780+Math.floor(i/5)*144,x=1048-i%5*224;
  if(i%5===0)t.box(40,y,1120,134,'#080A3CAA',22);
  t.ctx.drawImage(icons.get(k),x-39,y+9,78,78);
  t.write(GAMES[k].name,x,y+110,30,k==='race'?C.gold:C.paper,'center',800,207);
}
fs.writeFileSync('preview/M92-Games.png',t.png());

const {collections,slots}=await import('./src/honors.js');
const {regalia,insignia}=await import('./src/insignia.js');
const {face,profileCard,winnerCard,flourish,itemCards}=await import('./src/art.js');
const {itemsOf}=await import('./src/shop.js');
const styleFor=pack=>Object.fromEntries(slots.map(k=>[k,pack]));
const save=(name,b)=>fs.writeFileSync('preview/'+name,b);
const members=['هيثم','سلمان','نورة','وليد'];
const entrance=collections.slice(0,4).map((pack,i)=>({name:members[i],pack}));
save('M92-Entry.gif',flourish(entrance));
save('M92-Crown.gif',winnerCard('هيثم','بطل الروليت',8,null,styleFor(collections[0])));
save('M92-Admin.gif',winnerCard('سلمان','بطل السباق',6,null,styleFor(collections[1])));
save('M92-Lobby.png',lobbyCard({key:'race',title:'سابق',steps:['شارك من الزر تحت الصورة','كل سؤال له 4 أجوبة وواحد صحيح','الصح يقدمك خطوة، والأسرع خطوتين','أول من يوصل قمة البرج (10) يفوز'],players:entrance.map(({name,pack})=>({name,style:styleFor(pack)}))}));
for(let i=0;i<2;i++)save(i?'M92-Admin.png':'M92-Owner.png',profileCard({name:members[i],level:24,rank:'نخبة',xp:1245,floor:1200,next:1300,roulette:328,general:153,task:{text:'العب ثلاث جولات',progress:2,goal:3,reward:5},player:{wins:114,streak:14,unlocked:8,style:styleFor(collections[i])}}));
const book=tools(1200,1970);
book.write('الشارات والإطارات',1140,77,57,C.paper,'right');
book.write('M92',134,77,52,C.gold);
function display(pack,x,y,r,label){
  book.box(x-185,y-r*1.65,370,3.3*r+77,'#08103DB0',30);
  face(book,null,label,x,y,r,pack.color);
  book.box(x-r,y-r,2*r,2*r,C.ink,r);
  insignia(book.ctx,pack,x,y,120,C.ink);
  regalia(book,pack,x,y,r,C.ink);
  book.write(pack.title,x,y+1.65*r+21,35,pack.color,'center',800,283);
}
function line(s,y){
  book.box(57,y-1,770,3,'#FFFFFF33',2);
  book.write(s,1140,y,35,C.silver,'right',800,300);
}
line('مزايا المنصب',174);
display(collections[0],835,394,108,'م');
display(collections[1],365,394,108,'إ');
function group(title,start,end,y){
  line(title,y);
  const list=collections.slice(start,end);
  list.forEach((pack,i)=>{
    const x=600+((list.length-1)/2-i)*Math.min(268,1100/list.length);
    const cy=y+156;
    face(book,null,pack.title,x,cy,69,pack.color);
    book.box(x-69,cy-69,138,138,C.ink,69);
    insignia(book.ctx,pack,x,cy,88,C.ink);regalia(book,pack,x,cy,69,C.ink);
    book.write(pack.title,x,cy+128,31,pack.color,'center',800,207);
  });
}
group('هدايا المالك فقط',2,6,702);
group('هدايا الإدارة',6,11,1118);
group('مكافآت الإنجاز',11,13,1534);
book.write('عند تجربة 10 ألعاب',734,1885,28,C.silver);
book.write('عند تحقيق 100 فوز',466,1885,28,C.silver);
save('M92-Honors.png',book.png());
fs.mkdirSync('preview/shop',{recursive:true});
const wallets=[{label:'نقاط الروليت',points:28},{label:'نقاط الألعاب',points:16}];
for(const key of new Set(itemsOf().map(([,x])=>x.game))){
  const items=itemsOf(key).map(([,x],i)=>({...x,owned:i===0?1:0}));
  const png=itemCards({mode:'shop',title:'متجر '+GAMES[key].name,wallets,points:key==='roulette'?28:16,items});
  save('shop/'+key+'.png',png);
}
save('M92-Store.png',fs.readFileSync('preview/shop/roulette.png'));
const bag=itemsOf().map(([,x])=>({...x,count:1,label:GAMES[x.game].name}));
for(let page=0;page<Math.ceil(bag.length/5);page++){
  save('shop/bag-'+(page+1)+'.png',itemCards({mode:'bag',title:'حقيبتي',wallets,
    page,pages:Math.ceil(bag.length/5),items:bag.slice(page*5,page*5+5)}));
}
