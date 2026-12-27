import { test } from 'node:test';
import assert from 'node:assert/strict';
import { claim, equip, passport } from '../src/player.js';
import { balance, transfer, earn } from '../src/shop.js';
import { clan } from '../src/clans.js';
import { settle } from '../src/settlement.js';
import { cup, schedule, takeDue } from '../src/events.js';
import { EventEmitter } from 'node:events';
import { lobbyCard, profileCard, wheel } from '../src/art.js';
process.env.M92_TEST='1';
const {commands,parsePrefix,GAMES,handle,context}=await import('../src/index.js');
const day=n=>new Date(Date.UTC(2026,11,28+n));
test('مكافأة مرة واحدة، عابرة للسنة ومستقلة عن الترتيب والسيرفرات',()=>{
  const db={scores:{}};
  for(let i=0;i<10;i++){
    assert.equal(claim(db,'a','u',day(i)).reward,Math.min(7,i+2));
    assert.equal(claim(db,'a','u',day(i)).reward,0);
  }
  assert.equal(passport(db,'a','u',day(10)).unlocked,1);
  assert.equal(passport(db,'a','u',day(11)).streak,0);
  assert.equal(claim(db,'a','u',day(11)).streak,1);
  assert.equal(balance(db,'b','u','general'),0);
  assert.deepEqual(db.scores,{});
});
test('الإطار يُشترى مرة واحدة ولا يسحب من الروليت',()=>{
  const db={};
  earn(db,'a',['u'],'roulette',100);
  assert.equal(equip(db,'a','u','reef'),null);
  earn(db,'a',['u'],'fast',20);
  assert.equal(equip(db,'a','u','reef').price,15);
  equip(db,'a','u','classic');
  assert.equal(equip(db,'a','u','reef').price,0);
  assert.equal(balance(db,'a','u','general'),5);
  assert.equal(balance(db,'a','u','roulette'),100);
});
test('تحويل لا يتكرر بعد نفاد الرصيد',()=>{
  const db={};earn(db,'a',['x'],'fast',10);
  assert.ok(transfer(db,'a','x','y','general',10));
  assert.equal(transfer(db,'a','x','y','general',10),false);
  assert.equal(balance(db,'a','y','general'),10);
});
test('المتصدرون فقط يتقدمون في مهمة الفوز والفريق يكسب مرة واحدة',()=>{
  const db={}, wins=[],paid=[];
  clan(db,'a','x','create','نجوم');clan(db,'a','y','join','نجوم');
  settle(db,{guildId:'a',key:'price'},new Map([['x',4],['y',4],['z',1],['q',0]]),
    (_,u)=>paid.push(u),(_,u,type)=>{if(type==='win')wins.push(u)},[]);
  assert.deepEqual(wins,['x','y']);assert.deepEqual(paid,['x','y','z']);
  assert.equal(db.clans.a[0].wins,1);assert.equal(db.stats.a.users.z,undefined);
});
test('العشائر منفصلة وعضوية واحدة',()=>{
  const db={};clan(db,'a','x','create','نسور');clan(db,'a','x','create','نجوم');
  clan(db,'b','y','join','نسور');
  assert.equal(db.clans.a.length,1);assert.equal(db.clans.b.length,0);
  clan(db,'a','x','leave');assert.equal(db.clans.a.length,0);
});
test('الموعد يصمد بعد إعادة التشغيل ولا يتكرر',()=>{
  const db={}; assert.ok(schedule(db,'a','1','cup',1,0));
  assert.equal(schedule(db,'a','1','cup',2,0),null);
  const copy=JSON.parse(JSON.stringify(db));
  assert.equal(takeDue(copy,59999).length,0);assert.equal(takeDue(copy,60000).length,1);
  assert.equal(takeDue(copy,60001).length,0);
});
test('بطولة بخمس جولات وتعادل',async()=>{
  let text;const ids=['1','2','1','2',undefined];
  await cup({channel:{send:m=>text=m.content}},{available:()=>['math'],play:()=>ids.shift(),pause:async()=>{}});
  assert.equal(ids.length,0);assert.equal(text.match(/🏆/gu).length,2);
});
test('إيقاف البطولة يوقف كل الجولات',async()=>{
  const game={};let rounds=0;
  await cup(game,{available:()=>['math'],play:()=>{game.stopped=true;rounds++}});
  assert.equal(rounds,1);
});
test('ربط أوامر السلاش والبرفكس',()=>{
  assert.equal(Object.keys(GAMES).length,40);
  for(const [word,key] of Object.entries({يومي:'daily',شارات:'badges',إطارات:'frames',عشيرة:'clan',فعالية:'event',بطولة:'cup'})){
    assert.equal(parsePrefix('_'+word,'_').name,key);
    if(key!=='cup') assert.ok(commands.some(c=>c.name===key));
  }
});
test('تسجيل فارغ بدون أدوات إضافية لكل الألعاب ذات التسجيل',async()=>{
  for(const [key,def] of Object.entries(GAMES)){
    if(!def.players)continue;
    let seen=false;
    const msg={edit:async()=>{},createMessageComponentCollector(){
      const col=new EventEmitter();queueMicrotask(()=>col.emit('end'));return col;
    }};
    await def.run({guildId:'test',key,avatars:new Map(),collectors:new Set(),channel:{send:async()=>{}},
      send:async p=>{seen=true;assert.deepEqual(p.components[0].components.map(x=>x.data.custom_id),['join','leave']);return msg}});
    assert.ok(seen,key);
  }
});
test('صور التسجيل والحساب والعجلة تُرسم بأسماء طويلة',()=>{
  const players=Array.from({length:40},()=>({name:'اللاعب صاحب الاسم الطويل'}));
  for(const p of [lobbyCard({key:'mafia',title:'مافيا',players,steps:['ابدأ']}),wheel(players.slice(0,30).map(p=>p.name),20),
    profileCard({name:'هيثم',level:1,rank:'مبتدئ',xp:0,floor:0,next:10,general:0,roulette:0,task:{text:'تم',progress:1,goal:1,done:true}})])
    assert.equal(p.toString('ascii',1,4),'PNG');
});
test('أوامر المكافآت والعشائر والإطارات تولد ردود ديسكورد',async()=>{
  for(const commandName of ['daily','badges','clan','frames','event']){
    let sent=false;
    await handle({commandName,guildId:'g',user:{id:'1'},member:{permissions:{has:()=>true}},memberPermissions:{has:()=>true},prefix:true,
      options:{getString:()=>null,getInteger:()=>null,getBoolean:()=>false},
      reply:async p=>{p.components?.forEach(x=>x.toJSON());sent=true;return {createMessageComponentCollector:()=>new EventEmitter()}}});
    assert.ok(sent,commandName);
  }
  assert.equal(context.db.wallet.g['1'].general,2);
});
