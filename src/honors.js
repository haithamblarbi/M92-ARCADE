import {PermissionFlagsBits} from 'discord.js';

// المنصب لا يكتب في JSON. نقرؤه من ديسكورد كل مرة.
export function rankOfMember(guild,id,member){
  if(!guild || !id)return null;
  if(guild.ownerId===id)return 'owner';
  if(member?.id && member.id!==id)return null;
  return member?.permissions?.has?.(PermissionFlagsBits.Administrator)?'admin':null;
}
const set=(id,title,tier,color,accent,shape,entry,win)=>({id,title,tier,color,accent,shape,entry,win});
export const collections=[
  set('sovereign','مالك المملكة','owner','#FFD16B','#FFF3C4','crown','موكب التاج','تتويج المملكة'),
  set('marshal','حارس المملكة','admin','#84C7FF','#F2FAFF','shield','بوابة الحرس','درع النصر'),
  set('falcon','صقر المملكة','royal','#FFBC60','#FFF2C2','wing','تحليق الصقر','الأجنحة الذهبية'),
  set('eclipse','الكسوف','royal','#C3A7FF','#FFDB93','moon','عبور القمر','خسوف بنفسجي'),
  set('prism','جوهرة المملكة','royal','#76F5EE','#FFF9C9','gem','شعاع الماس','مطر الجواهر'),
  set('phoenix','العنقاء','royal','#FF936E','#FFE185','flame','وهج العنقاء','شعلة الانتصار'),
  set('spark','نجم الفعالية','gift','#FFE486','#FFB05E','star','درب النجوم','نجوم الفعالية'),
  set('mentor','سفير الفريق','gift','#7AE5D1','#DDFFF2','leaf','إكليل السفير','أوراق الغار'),
  set('boltmark','البرق','gift','#8AB2FF','#FFED9D','bolt','خط البرق','صاعقة الحسم'),
  set('bloom','ورد المملكة','gift','#FFA3CA','#FFF0F8','flower','تفتّح الورد','مطر الورد'),
  set('comet','الشهاب','gift','#B9AEFF','#DBF6FF','comet','مسار الشهاب','زخّة الشهب'),
  set('compass','الرحّالة','earned','#74DFFF','#DAF6FF','compass','رحلة المستكشف','بوصلة الفوز'),
  set('champ','بطل الساحة','earned','#FFBD81','#FFF2B4','cup','منصة الأبطال','كأس البطل'),
];
export const byId=new Map(collections.map(x=>[x.id,x]));
export const parts={badge:'الشارة',frame:'الإطار',entry:'الدخولية',win:'تأثير الفوز'};
export const slots=Object.keys(parts);
export const partName=(pack,slot)=>slot==='entry'||slot==='win'?pack[slot]:pack.title;
const get=(db,g,u)=>db.players?.[g]?.[u]??{};
const ensure=(db,g,u)=>(((db.players??={})[g]??={})[u]??={});
// قواعد كل سيرفر: المجموعة موقفة؟ وهل الإدارة تقدر تمنحها؟
export const ruleOf=(db,g,pack)=>({off:false,admin:pack.tier==='gift',...db?.honorRules?.[g]?.[pack.id]});
// المالك يتحكم بكل المجموعات، والإدارة باللي يسمح فيه المالك
export const allowedGift=(role,pack,db,g)=>{
  if(!pack)return false;
  if(role==='owner')return true;
  const rule=ruleOf(db,g,pack);
  return role==='admin' && rule.admin && !rule.off;
};
export function setRule(db,g,role,id,field){
  const pack=byId.get(id);
  if(role!=='owner'||!pack||!['off','admin'].includes(field))return false;
  (((db.honorRules??={})[g]??={})[id]??={})[field]=!ruleOf(db,g,pack)[field];
  return true;
}
export function clearGifts(db,{g,u,actor,role}){
  const player=db.players?.[g]?.[u], count=Object.keys(player?.gifts??{}).length;
  if(role!=='owner'||!count)return 0;
  delete player.gifts; delete player.style;
  const log=((db.honorLog??={})[g]??=[]);
  log.push({u,actor,role,action:'clear',at:Date.now()});
  if(log.length>100)log.splice(0,log.length-100);
  return count;
}
const key=(id,slot)=>id+'/'+slot;
export function available(db,g,u,role){
  const p=get(db,g,u), stats=Object.values(db.stats?.[g]?.users?.[u]??{});
  const variety=stats.filter(([a,b])=>a||b).length, wins=stats.reduce((s,v)=>s+v[1],0);
  const has=(pack,slot)=>{
    if(ruleOf(db,g,pack).off)return false;
    if(p.gifts?.[key(pack.id,slot)])return true;
    if(pack.tier==='admin'||pack.tier==='owner')return pack.tier===role;
    if(pack.tier==='earned')return pack.id==='compass'?variety>=10:wins>=100;
    return false;
  };
  return Object.fromEntries(slots.map(slot=>[slot,collections.filter(pack=>has(pack,slot))]));
}
export function look(db,g,u,role){
  const p=get(db,g,u), choices=available(db,g,u,role);
  return Object.fromEntries(slots.map(slot=>{
    const selected=p.style?.[slot];
    const pack=selected==='off'?null:choices[slot].find(x=>x.id===selected)??choices[slot][0]??null;
    return [slot,pack];
  }));
}
export function choose(db,g,u,role,slot,id){
  if(!slots.includes(slot))return false;
  if(!['auto','off'].includes(id)&&!available(db,g,u,role)[slot].some(x=>x.id===id))return false;
  (ensure(db,g,u).style??={})[slot]=id;
  return true;
}
export function grant(db,{g,u,actor,role,id,part,action}){
  if(!g||!actor||!u||(actor===u&&role!=='owner')||!allowedGift(role,byId.get(id),db,g))return 0;
  if(!['give','take'].includes(action)||!(part==='all'||slots.includes(part)))return 0;
  const player=get(db,g,u);
  const pending=(part==='all'?slots:[part]).filter(slot=>{
    const gift=player.gifts?.[key(id,slot)];
    if(action==='give')return !gift;
    return gift && (role==='owner'||gift.role!=='owner');
  });
  if(!pending.length)return 0;
  const p=ensure(db,g,u), now=Date.now();
  p.gifts??={};
  for(const slot of pending){
    if(action==='give')p.gifts[key(id,slot)]={actor,role,at:now};
    else {
      delete p.gifts[key(id,slot)];
      if(p.style?.[slot]===id)delete p.style[slot];
    }
  }
  const log=((db.honorLog??={})[g]??=[]);
  log.push({u,actor,role,id,action,parts:pending,at:now});
  if(log.length>100)log.splice(0,log.length-100);
  return pending.length;
}
