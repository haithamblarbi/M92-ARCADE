import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PermissionFlagsBits} from 'discord.js';
import {setRule,clearGifts,look,available,choose,grant,rankOfMember,collections,slots,byId} from '../src/honors.js';
import {wardrobe} from '../src/wardrobe.js';
import {flourish,winnerCard} from '../src/art.js';
import {box} from '../src/cards.js';
import {passport} from '../src/player.js';
import {EMOJIS} from '../src/art.js';
import {loadEmojis,version} from '../src/emojis.js';
import {ITEMS} from '../src/shop.js';
const {commands,parsePrefix}=await import('../src/index.js');
const owner='111111111111111111',admin='222222222222222222',target='333333333333333333';
const base={g:'A',u:target,actor:admin,role:'admin',id:'spark',part:'all',action:'give'};
const actor=(id,has=false)=>({id,permissions:{has:k=>k===PermissionFlagsBits.Administrator&&has}});
test('المالك الفعلي يتغير والصلاحيات الإدارية لا تتوارث بالهدايا',()=>{
  const g={ownerId:owner},db={};
  assert.equal(rankOfMember(g,owner,actor(owner,true)),'owner');
  assert.equal(rankOfMember(g,admin,actor(admin,true)),'admin');
  assert.equal(rankOfMember(g,admin,actor(admin,false)),null);
  assert.equal(look(db,'A',owner,'owner').frame.id,'sovereign');
  assert.equal(look(db,'A',admin,'admin').badge.id,'marshal');
  g.ownerId=target;
  assert.equal(look(db,'A',owner,rankOfMember(g,owner,actor(owner))).frame,null);
  assert.equal(look(db,'A',target,rankOfMember(g,target,actor(target))).frame.id,'sovereign');
  assert.equal(choose(db,'A',admin,'admin','badge','marshal'),true);
  assert.equal(look(db,'A',admin,null).badge,null);
  assert.equal(choose(db,'A',admin,null,'win','sovereign'),false);
  for(const id of ['sovereign','marshal','compass','champ']){
    assert.equal(grant({},{...base,id,actor:owner,role:'owner'}),4);
    assert.equal(grant({},{...base,id}),0);
  }
  assert.equal(grant(db,{...base,id:'unknown',actor:owner,role:'owner'}),0);
});
test('حصرية المالك ومنع منح النفس وحماية هدايا المالك من السحب',()=>{
  const db={};
  assert.equal(grant(db,{...base,id:'eclipse'}),0);
  assert.equal(grant(db,{...base,role:null}),0);
  assert.equal(grant(db,{...base,actor:target}),0);
  const royal={...base,actor:owner,role:'owner',id:'eclipse'};
  assert.equal(grant(db,royal),4);
  assert.equal(grant(db,royal),0);
  assert.equal(grant(db,{...base,action:'take',id:'eclipse'}),0);
  assert.equal(grant(db,{...royal,id:'spark',part:'badge'}),1);
  assert.equal(grant(db,{...base,action:'take'}),0);
  assert.equal(grant(db,{...royal,part:'badge',action:'take'}),1);
  assert.equal(look(db,'A',target).badge.id,'spark');
  assert.equal(look(db,'A',target).win.id,'eclipse');
});
test('مزج الأجزاء وعزلها بين السيرفرات وتعطيل الحركة وبقاء JSON صالحًا',()=>{
  const db={};
  assert.equal(grant(db,base),4);
  assert.equal(grant(db,{...base,id:'mentor',part:'frame'}),1);
  assert.ok(choose(db,'A',target,null,'frame','mentor'));
  assert.ok(!choose(db,'A',target,null,'entry','mentor'));
  assert.ok(choose(db,'A',target,null,'win','off'));
  const copy=JSON.parse(JSON.stringify(db));
  const style=look(copy,'A',target);
  assert.equal(style.frame.id,'mentor');assert.equal(style.entry.id,'spark');
  assert.equal(style.win,null);assert.equal(look(copy,'B',target).frame,null);
  assert.equal(grant(copy,{...base,id:'mentor',part:'frame',action:'take'}),1);
  assert.equal(look(copy,'A',target).frame.id,'spark');
  assert.equal(copy.honorLog.A.length,3);
  assert.equal(copy.scores,undefined);
});
test('اثنا عشر إنجازًا وجائزتا الرحالة وبطل الساحة',()=>{
  const db={scores:{},stats:{A:{users:{u:Object.fromEntries(Array.from({length:10},(_,i)=>['k'+i,[1,10,0]]))}}}};
  assert.equal(passport(db,'A','u').badges.length,12);
  for(const k of slots)assert.deepEqual(available(db,'A','u')[k].map(x=>x.id),['compass','champ']);
});
test('تكريم حساب بالمعرّف بدون ملف سابق وإعادة فحص صاحب القائمة عند كل ضغطة',async()=>{
  const ctx={db:{},save:()=>{}};
  let screen;
  const i={guildId:'A',guild:{ownerId:owner},user:{id:owner},member:actor(owner),
    commandName:'honors',client:{users:{fetch:async id=>({id,bot:false})}},
    options:{getString:()=>target},deferReply:async()=>{},editReply:async p=>screen=p,update:async p=>screen=p,reply:async p=>screen=p};
  await wardrobe(ctx,i);
  const rows=screen.components.map(c=>c.toJSON());
  assert.equal(rows[0].components[0].options.length,13);
  const customId=rows[2].components[0].custom_id;
  await wardrobe(ctx,{...i,customId,user:{id:admin},member:actor(admin,true)});
  assert.match(screen.content,/لصاحب/);
  await wardrobe(ctx,{...i,customId,guild:{ownerId:target},member:actor(owner,true)});
  assert.match(screen.content,/صلاحية/);
  assert.equal(ctx.db.players,undefined);
  await wardrobe(ctx,{...i,customId});
  assert.equal(look(ctx.db,'A',target).badge.id,'falcon');
  await wardrobe(ctx,{...i,user:{id:target},member:actor(target),commandName:'style'});
  const controls=screen.components.map(c=>c.toJSON());
  assert.equal(controls.length,5);
  await wardrobe(ctx,{...i,user:{id:target},member:actor(target),customId:controls[4].components[1].custom_id});
  assert.equal(look(ctx.db,'A',target).entry,null);
  assert.equal(look(ctx.db,'A',target).win,null);
  assert.ok(look(ctx.db,'A',target).badge);
});
test('الدخول والفوز بصيغة متحركة وعودة بطاقة الفوز العادية عند التعطيل',()=>{
  const p=byId.get('sovereign');
  const gif=winnerCard('هيثم','الفائز',4,null,{frame:p,win:p,badge:p});
  assert.equal(gif.subarray(0,3).toString(),'GIF');
  const data=box({image:gif,text:'فوز'});
  assert.equal(data.files[0].name,'m.gif');
  assert.match(JSON.stringify(data.components[0].toJSON()),/attachment:\/\/m.gif/);
  assert.equal(winnerCard('نور','تجربة',5,null).subarray(1,4).toString(),'PNG');
  assert.equal(flourish([]),null);
  assert.equal(flourish([{name:'هيثم',pack:p}]).subarray(0,3).toString(),'GIF');
});
test('الأوامر الجديدة والترقية من الرموز المعتمدة دون إعادة رفعها',async()=>{
  assert.equal(parsePrefix('_مظهري','_').name,'style');
  assert.equal(parsePrefix('_تكريم '+target,'_').name,'honors');
  assert.equal(commands.filter(c=>['honors','style'].includes(c.name)).length,2);
  const old=Object.keys(EMOJIS).filter(k=>!byId.has(k)&&!Object.hasOwn(ITEMS,k));
  assert.equal(old.length,110);
  const have=old.map((k,i)=>({name:'m92_'+k+'_'+version(k),id:String(i+1)}));
  let n=0;
  await loadEmojis({emojis:{fetch:async()=>have,create:async({name})=>({name,id:String(1000+n++)})}});
  assert.equal(n,collections.length+14);
});
test('الدخولية تظهر مرة واحدة برسالة خاصة لصاحبها، وما تنضاف لرسالة التسجيل',async()=>{
  const {EventEmitter}=await import('node:events');
  const {GAMES,cfg}=await import('../src/index.js');
  const saved=cfg.pace;cfg.pace=.005;
  const edits=[],secret=[];
  const member={...actor(owner,true),displayName:'هيثم'};
  const join={member,user:{id:owner},customId:'join',deferUpdate:async()=>{},followUp:async p=>secret.push(p)};
  const msg={edit:async p=>edits.push(p),createMessageComponentCollector(){
    const events=new EventEmitter();
    queueMicrotask(()=>{events.emit('collect',join);events.emit('collect',join)});
    setTimeout(()=>events.emit('end'),100);
    return events;
  }};
  try{
    await GAMES.race.run({key:'race',guildId:'A',avatars:new Map(),collectors:new Set(),
      channel:{guild:{ownerId:owner},send:async()=>{}},send:async()=>msg});
    assert.equal(secret.length,1);
    assert.ok(secret[0].flags & 64);
    assert.equal(secret[0].files[0].attachment.subarray(0,3).toString(),'GIF');
    assert.ok(edits.every(e=>e.files.length===1));
  }finally{cfg.pace=saved}
});

test('المالك يوقف المجموعة ويسمح للإدارة ويسحب كل الهدايا ويكرم نفسه',()=>{
  const db={},boss={g:'A',actor:owner,role:'owner'};
  assert.equal(grant(db,{...base,...boss,u:owner,id:'eclipse'}),4);
  assert.equal(setRule(db,'A','admin','eclipse','admin'),false);
  assert.equal(setRule(db,'A','owner','eclipse','admin'),true);
  assert.equal(grant(db,{...base,id:'eclipse'}),4);
  setRule(db,'A','owner','eclipse','off');
  assert.equal(look(db,'A',target).badge,null);
  assert.equal(grant(db,{...base,id:'eclipse',action:'take'}),0);
  setRule(db,'A','owner','eclipse','off');
  assert.equal(look(db,'A',target).badge.id,'eclipse');
  assert.equal(clearGifts(db,{...base}),0);
  assert.equal(clearGifts(db,{...boss,u:target}),4);
  assert.equal(look(db,'A',target).badge,null);
});
