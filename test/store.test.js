import {test} from 'node:test';
import assert from 'node:assert/strict';
import {EMOJIS,itemCards} from '../src/art.js';
import {loadEmojis,emojiData,version} from '../src/emojis.js';
import {ITEMS,itemsOf,earn,buy,owned,balance,take} from '../src/shop.js';
const itemKeys=Object.keys(ITEMS);
import {loadImage} from '@napi-rs/canvas';
import {EventEmitter} from 'node:events';
const {handle}=await import('../src/index.js');

test('تطابق المتجر والحقيبة والأزرار مع الرموز المضافة في ترقية الرموز',async()=>{
  const before=Object.keys(EMOJIS).filter(k=>!itemKeys.includes(k));
  assert.equal(before.length,123);
  assert.equal(itemKeys.length,14);
  assert.deepEqual(new Set(itemKeys),new Set(Object.keys(ITEMS)));
  const existing=before.map((key,i)=>({name:'m92_'+key+'_'+version(key),id:String(i+1)}));
  for(const k of itemKeys)existing.push({name:'m92_'+k+'_5',id:'999'});
  const created=[];
  await loadEmojis({emojis:{fetch:async()=>existing,create:async({name})=>{
    created.push(name);
    return {name,id:String(1000+created.length)};
  }}});
  assert.deepEqual(created,itemKeys.map(k=>'m92_'+k+'_6'));
  for(const [key,x] of itemsOf()){
    assert.equal(key,x.icon);
    assert.equal(emojiData(x.icon).id,String(1001+itemKeys.indexOf(key)));
  }
  const replies=[], col=new EventEmitter();
  await handle({guildId:'g',user:{id:'a'},commandName:'shop',options:{getString:()=>null},
    memberPermissions:{has:()=>true},deferReply:async()=>{},editReply:async p=>replies.push(p),
    fetchReply:async()=>({createMessageComponentCollector:()=>col})});
  const options=replies[0].components[0].toJSON().components[0].options;
  assert.equal(options.length,3);
  for(const o of options)assert.equal(o.emoji.id,emojiData(o.value).id);
});

test('شراء واستهلاك الخصائص الأربع عشرة بالمعرّفات والأرصدة السابقة',()=>{
  for(const [key,x] of itemsOf()){
    const db={};
    earn(db,'g',['a'],x.game,x.price);
    assert.equal(buy(db,'g','a',key),true);
    assert.equal(balance(db,'g','a',x.game),0);
    assert.equal(owned(db,'g','a',key),1);
    assert.equal(take(db,'g','a',key),true);
    assert.equal(owned(db,'g','a',key),0);
  }
});
test('عرض المتجر عند نقص النقاط والحقيبة الفارغة والممتلئة',async()=>{
  for(const mode of ['shop','bag']){
    for(const items of [[],itemsOf().slice(0,5).map(([,x])=>({...x,count:3,label:'روليت',owned:4}))]){
      const img=await loadImage(itemCards({title:'اختبار',wallets:[],mode,points:0,items}));
      assert.equal(img.width,1200);
      assert.equal(img.height,310+Math.max(1,items.length)*214);
    }
  }
});
