import { EMOJIS, emojiPng } from './art.js';
import { symbols } from './symbols.js';

// نعيد استعمال الرموز الموجودة، ونرفع فقط الرسم الذي تغيّر.
const storeKey=key=>/^[rcxhmfsq]_/.test(key);
export const version=key=>key==='race'||storeKey(key)?6:5;
const ids=new Map();
const aliases={
  honors:'badges', style:'frames',help:'home',guide:'text',play:'games',stats:'chart',top:'cup',panel:'gear',settings:'gear',
  setup:'gear',addpoints:'plus',transfer:'move',server:'home',mine:'profile',all:'games',
  players:'users',winners:'cup',mywins:'cup',idle:'sleep',myidle:'sleep',older:'prev',
  newer:'next',again:'pass',yes:'check',no:'cross',details:'chart',period:'clock',buy:'shop',
  classic:'frames',iris:'frames',reef:'frames',rose:'frames',skip:'skip',joinGame:'enter',
  words:'fast',questions:'race',capitals:'capital',flags:'flag',typos:'fix',plurals:'plural',
  companies:'company',translations:'translate',products:'price',landmarks:'country',years:'year',
  names:'profile',animals:'replica',plants:'replica',objects:'box',places:'country'
};
const standard={
  bag:'🎒',check:'✅',cross:'❌',bolt:'⚡',clock:'⏱️',stop:'🛑',skip:'⏭️',up:'⬆️',pen:'✏️',
  swords:'⚔️',target:'🎯',equal:'🟰',sleep:'💤',dice:'🎲',warn:'⚠️',box:'⬜',roulette:'🎡',
  shield:'🛡️',heart:'💙',cup:'🏆',pass:'🔁',mines:'💥',chairs:'🪑',quiz:'❓',xo:'⭕',hide:'🙈',
  mafia:'🕵️',spy:'🔎',rps:'✂️',math:'➗',wordle:'🔠',auction:'🔨',facts:'⚖️',year:'📅',
  wyr:'↔️',double:'✖️',half:'➗',move:'🔄',boost:'🚀',radar:'📡',bulb:'💡',home:'🏠',gear:'⚙️',
  users:'👥',chart:'📊',palette:'🎨',disc0:'⚫',disc1:'🔵',disc2:'⚪',w0:'⬛',w1:'⬜',w2:'🟦',
  ...symbols,...Object.fromEntries(Array.from({length:7},(_,n)=>['n'+(n+1),(n+1)+'️⃣']))
};
export const iconKey=key=>Object.hasOwn(EMOJIS,key)?key:Object.hasOwn(aliases,key)?aliases[key]:null;
export async function loadEmojis(application) {
  const have=await application.emojis.fetch();
  const missing=[];
  for(const key of Object.keys(EMOJIS)){
    const name='m92_'+key+'_'+version(key);
    const emoji=have.find(x=>x.name===name);
    if(emoji)ids.set(key,emoji);
    else {
      const old=have.find(x=>x.name==='m92_'+key+'_5')??have.find(x=>x.name==='m92_'+key+'_4');
      if(old&&!storeKey(key))ids.set(key,old);
      else ids.delete(key);
      missing.push({key,name});
    }
  }
  for(const {key,name} of missing){
    try { ids.set(key,await application.emojis.create({name,attachment:emojiPng(key)})); }
    catch(error){console.error('تعذر تحديث '+name,error.message);}
  }
}
export const emojiId=key=>ids.get(iconKey(key))?.id;
export function emojiData(key){
  const k=iconKey(key), custom=ids.get(k);
  return custom?{id:custom.id}:standard[k]?{name:standard[k]}:undefined;
}
export function e(key){
  const k=iconKey(key),custom=ids.get(k);
  return custom?'<:'+custom.name+':'+custom.id+'>':standard[k]??'';
}
export function mark(key,text){
  if(typeof text!=='string'||!text.trim()||/^(?:#{1,3} )?(?:<a?:|\p{Extended_Pictographic}|[0-9]\uFE0F?\u20E3)/u.test(text))return text;
  const prefix=e(key);
  if(!prefix)return text;
  const value=text.replace(/^(#{1,3} )?/,(_,h)=>(h??'')+prefix+' ');
  return value.length<=2000?value:text;
}
