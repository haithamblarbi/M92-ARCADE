import {test} from 'node:test';
import assert from 'node:assert/strict';
import {EventEmitter} from 'node:events';
import {overview,ran,played,won,report} from '../src/stats.js';
import {dashboard} from '../src/dashboard.js';
import {EMOJIS,emojiPng} from '../src/art.js';
import {e,loadEmojis,emojiId,version} from '../src/emojis.js';
import {loadImage, createCanvas} from '@napi-rs/canvas';
process.env.M92_TEST='1';
const {handle,context}=await import('../src/index.js');
const now=Date.parse('2027-01-01T12:00:00Z');
const record=(games,users={})=>({games,users});
const fixture=()=>({stats:{g:{...record({xo:11}),since:'2026-12-20',days:{
  '2026-12-29':record({xo:4},{x:{xo:[2,1,0]},old:{xo:[2,1,0]}}),
  '2026-12-31':record({xo:5,cut:8},{x:{xo:[2,1,0]},y:{xo:[2,1,0]}}),
  '2027-01-01':record({xo:2,fast:1,cup:1,wyr:3},{x:{xo:[2,1,1],fast:[0,1,0]},z:{fast:[0,1,0]}})
}}}});
test('عبور السنة بدون تكرار اللاعبين أو احتساب أسئلة الدردشة والبطولة مرتين',()=>{
 const d=overview(fixture(),'g',{now,days:2,members:12});
 assert.equal(d.count,8);assert.equal(d.active,3);assert.equal(d.share,25);
 assert.equal(d.gameCount,2);assert.equal(d.cups,1);assert.equal(d.idle,1);
 assert.deepEqual(d.topWins,['x',3]);assert.deepEqual(d.points.map(p=>p.value),[5,3]);
});
test('المقارنة تشمل الأيام الخالية وعودة نفس العضو خلال فترتين',()=>{
 const d=overview(fixture(),'g',{now,days:2});
 assert.equal(d.previous,4);assert.equal(d.delta,100);assert.equal(d.returning,1);assert.equal(d.retention,50);
 const prev=overview(fixture(),'g',{now,days:2,offset:2});
 assert.deepEqual(prev.points.map(p=>p.value),[4,0]);assert.equal(prev.hasOlder,false);
});
test('فوز السرعة لا يرفع نسبة الفوز الجماعي',()=>{
 const d=overview(fixture(),'g',{now,days:2,member:'x'});
 assert.equal(d.winRate,50);assert.equal(d.mine.fast,1);assert.equal(d.rank,1);assert.equal(d.count,5);
 assert.equal(overview(fixture(),'g',{now,days:2,member:'z'}).winRate,null);
});
test('لا تخمين للقنوات أو المقارنة عند نقص السجل',()=>{
 const d=overview(fixture(),'g',{now,days:7,members:100});
 assert.equal(d.partial,true);assert.equal(d.previous,null);assert.equal(d.points[0].value,null);
 assert.equal(d.detailSince,undefined);assert.equal(d.share,null);
});
test('القنوات والساعات منفصلة حسب السيرفر والتصدير إلى JSON',()=>{
 const db={};
 for(const [game,channel] of [['fast','a'],['mafia','a'],['flag','b'],['cup','c']])ran(db,'g',game,channel);
 ran(db,'h','mafia','a');played(db,'g','mafia',['x']);won(db,'g','mafia',['x']);
 for(const days of [1,0]){
  const d=overview(JSON.parse(JSON.stringify(db)),'g',{days});
  assert.equal(d.channelCount,2);assert.equal(d.count,3);assert.equal(d.peak[1],3);
  assert.equal(d.active,1);assert.equal(d.cups,1);
 }
 assert.equal(overview(db,'h',{days:1}).active,0);
 assert.equal(report(db,'g',{days:1,types:['games'],nameOf:k=>k}).tiles[0][1],3);
});
test('أخرى تجمع الألعاب بعد الخمسة الأولى مع حفظ المجموع',()=>{
 const db={};for(let j=0;j<10;j++)ran(db,'g','game'+j,'abc');
 const d=overview(db,'g');
 assert.equal(d.slices.length,6);assert.deepEqual(d.slices[5],{name:'أخرى',n:5});
 assert.equal(d.slices.reduce((a,b)=>a+b.n,0),d.count);
});
test('صورة صحيحة في حالة عدم وجود سجل أو وجود فترة طويلة',async()=>{
 for(const days of [0,1,365]){
 const pic=dashboard(overview({},'x',{days}),{name:'سيرفر بلا بيانات',period:'اليوم'});
 assert.equal((await loadImage(pic)).height,1500);
 }
});
test('كل الرموز مستقلة وشفافة الأطراف ومقاسها 128',async()=>{
 const keys=Object.keys(EMOJIS);
 assert.equal(keys.length,137);
 const all=new Set(),ctx=createCanvas(128,128).getContext('2d');
 for(const k of keys){
 const png=emojiPng(k);const img=await loadImage(png);
 ctx.clearRect(0,0,128,128);ctx.drawImage(img,0,0);assert.equal(ctx.getImageData(0,0,1,1).data[3],0);assert.equal(img.width,128);assert.equal(img.height,128);all.add(png.toString('base64'));
 }
 assert.equal(all.size,keys.length);
});
test('إعادة استخدام الإيموجيات وعدم حذف الإصدار السابق',async()=>{
 let created=0;
 const have=Object.keys(EMOJIS).map((k,i)=>({name:'m92_'+k+'_'+version(k),id:String(i+100)}));
 await loadEmojis({emojis:{fetch:async()=>have,create:async()=>created++}});
 assert.equal(created,0);assert.ok(emojiId('chart'));assert.match(e('chart'),/m92_chart_5/);
});
test('التنقل بين ملخص السيرفر والترتيب والعضو والمدة عبر تفاعلات محلية',async()=>{
 const col=new EventEmitter(), payloads=[];
 const guildId='sample';
 ran(context.db,guildId,'xo','a');
 const member={displayName:'هيثم',id:'100'};
 await handle({commandName:'stats',guildId,user:member,member,memberPermissions:{has:()=>true},
   guild:{name:'M92',memberCount:100,members:{fetch:async()=>member}},
   options:{getBoolean:()=>true,getMember:()=>null},deferReply:async()=>{},
   editReply:async p=>{p.components.forEach(c=>c.toJSON());payloads.push(p)},
   fetchReply:async()=>({createMessageComponentCollector:()=>col})});
 assert.equal(payloads.length,1);
 for(const [customId,values] of [['details'],['period',['30']],['member',['100']],['types',['mine','mywins']],['server'],['mine']]){
   await col.listeners('collect')[0]({customId,values,deferUpdate:async()=>{}});
 }
 assert.equal(payloads.length,7);assert.equal(payloads.at(-1).components[3].components[4].data.disabled,true);
});
test('العجلة الأصلية مطابقة في الصورة والحركة دون خلفية',async()=>{
 const a=await import('../preview-src/original.js'),b=await import('../src/art.js');
 const players=['هيثم','ريم','سعد','نورة'];
 assert.deepEqual(a.wheel(players,2),b.wheel(players,2));
 const img=await loadImage(b.wheel(players,2)),ctx=createCanvas(900,1040).getContext('2d');
 ctx.drawImage(img,0,0);assert.equal(ctx.getImageData(0,0,1,1).data[3],0);
 const code=fn=>fn.toString().replace(/\s+/g,'');
 assert.equal(code(a.wheelSpin),code(b.wheelSpin));
});
