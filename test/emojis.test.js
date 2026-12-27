import {test} from 'node:test';
import assert from 'node:assert/strict';
import {EMOJIS as original} from '../preview-src/original.js';
import {EMOJIS} from '../src/art.js';
import {loadEmojis,e,emojiData,iconKey,mark,version} from '../src/emojis.js';
import {page} from '../src/panel.js';
process.env.M92_TEST='1';
const {GAMES,commands,context,handle}=await import('../src/index.js');

test('رمز مستقل لكل لعبة وبديل صالح لكل أمر قبل الاتصال',()=>{
  const keys=Object.keys(GAMES);
  assert.equal(keys.length,40);
  assert.equal(new Set(keys.map(iconKey)).size,keys.length);
  for(const key of [...Object.keys(EMOJIS),...keys,...commands.map(c=>c.name)]){
    assert.ok(emojiData(key)?.name,key);
    assert.equal(e(key),emojiData(key).name);
  }
  assert.notEqual(iconKey('joinGame'),iconKey('join'));
  assert.equal(mark('race','## ✅ جاهز'),'## ✅ جاهز');
  assert.equal(mark('race','س'.repeat(2000)).length,2000);
});

test('الترقية تحفظ الرموز السابقة وتحدّث سابق فقط من بينها ثم تعيد استخدامها',async()=>{
  const id=n=>String(1100000000000000000n+BigInt(n));
  const have=Object.keys(original).map((key,i)=>({name:'m92_'+key+'_5',id:id(i)}));
  const uploads=[];
  const app={emojis:{fetch:async()=>have,create:async({name,attachment})=>{
    assert.equal(attachment.subarray(1,4).toString(),'PNG');
    assert.ok(attachment.length<256*1024);
    assert.match(name,/^[a-z0-9_]{2,32}$/);
    uploads.push(name);
    const entry={name,id:id(have.length)};
    have.push(entry);
    return entry;
  }}};
  await loadEmojis(app);
  assert.equal(uploads.length,78);
  assert.ok(uploads.includes('m92_race_6'));
  assert.ok(have.some(x=>x.name==='m92_race_5'));
  assert.equal(have.length,138);
  assert.equal(emojiData('race').id,have.find(x=>x.name==='m92_race_6').id);
  assert.equal(mark('race','## '+e('cup')+' فوز'),'## '+e('cup')+' فوز');
  await loadEmojis(app);
  assert.equal(uploads.length,78);
});

test('تظهر الرموز في البانل والمساعدة ضمن حدود مكونات ديسكورد',async()=>{
  const i={guildId:'123',user:{id:'100'},memberPermissions:{has:()=>true},guild:{ownerId:'100'},commandName:'help'};
  function check(payload){
    const root=payload.components[0].toJSON();
    let length=0;
    function walk(c){
      length+=c.content?.length??0;
      if(c.type===2) assert.ok(c.emoji,c.label);
      for(const option of c.options??[])assert.ok(option.emoji,option.label);
      for(const child of c.components??[])walk(child);
    }
    walk(root);
    assert.ok(length>0 && length<=4000);
    return JSON.stringify(root);
  }
  let help;
  await handle({...i,reply:async p=>{help=check(p)}});
  assert.match(help,/m92_race_6/);
  for(const section of ['home','games','game','perms','admins','content','general','shop','texts','points','rewards','design']){
    check(page(context,i,section,section==='game'?'race':undefined));
  }
});

test('تعذّر الرفع يترك الرمز السابق لسابق ويستخدم البديل للرمز الناقص',async t=>{
  const log=t.mock.method(console,'error',()=>{});
  const have=Object.keys(EMOJIS).filter(k=>k!=='bomb').map((k,i)=>({name:'m92_'+k+'_'+(k==='race'?5:version(k)),id:String(i+100)}));
  await loadEmojis({emojis:{fetch:async()=>have,create:async()=>{throw Error('offline')}}});
  assert.equal(log.mock.callCount(),2);
  assert.match(e('race'),/m92_race_5/);
  assert.deepEqual(emojiData('bomb'),{name:'💣'});
});

test('التصويت بلا ألعاب مفعّلة يتوقف قبل إنشاء قائمة فارغة',async()=>{
  const guildId='empty';
  context.settingsOf(guildId).off=Object.keys(GAMES);
  let response;
  await handle({guildId,commandName:'vote',user:{id:'100'},memberPermissions:{has:()=>true},reply:async p=>{response=p}});
  assert.match(response.content,/ما فيه ألعاب جماعية/);
});
