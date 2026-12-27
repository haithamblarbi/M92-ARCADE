import {ActionRowBuilder,ButtonBuilder,ButtonStyle,MessageFlags,StringSelectMenuBuilder,UserSelectMenuBuilder,AttachmentBuilder} from 'discord.js';
import {available,byId,choose,collections,grant,look,parts,partName,rankOfMember,slots,allowedGift,ruleOf,setRule,clearGifts} from './honors.js';
import {OWNERS} from './config.js';
import {emojiData,e} from './emojis.js';
import {flourish,winnerCard,loadAvatar} from './art.js';
const privateFlag=MessageFlags.Ephemeral;
const row=(...items)=>new ActionRowBuilder().addComponents(items);
const opt=(value,label,icon,selected=false)=>({value,label,emoji:emojiData(icon),default:selected});
const menu=(id,title,opts)=>row(new StringSelectMenuBuilder().setCustomId(id).setPlaceholder(title).addOptions(opts));
const button=(id,title,icon,style=ButtonStyle.Secondary)=>new ButtonBuilder().setCustomId(id).setLabel(title).setStyle(style).setEmoji(emojiData(icon));
const roleOf=i=>rankOfMember(i.guild,i.user.id,i.member);
// صلاحية التحكم: مالك البوت ومالك السيرفر كاملة، والأدمن محدودة
const controlOf=i=>OWNERS.includes(i.user.id)?'owner':roleOf(i);
const message=(content,components=[])=>({content,components,allowedMentions:{parse:[]}});
const reject=(i,text)=>i.reply({...message(e('warn')+' '+text),flags:privateFlag});
const pickId=(i)=>i.options?.getUser?.('member')?.id??i.options?.getString?.('id');
const icons={badge:'badges',frame:'frames',entry:'enter',win:'cup'};
function dressing(db,i,note=''){
  const g=i.guildId,u=i.user.id,role=roleOf(i), options=available(db,g,u,role),current=look(db,g,u,role);
  const prefs=db.players?.[g]?.[u]?.style??{};
  const lines=['## '+e('frames')+' مظهري','اختر كل جزء على حدة. الوضع التلقائي يعطي الأولوية للمنصب، ثم الهدايا، ثم الإنجازات.'];
  const rows=slots.map(slot=>{
    const selected=options[slot].some(x=>x.id===prefs[slot])?prefs[slot]:prefs[slot]==='off'?'off':'auto';
    const item=current[slot],ordinary=slot==='frame'?'إطاري العادي':'بدون';
    const name=item?partName(item,slot):ordinary;
    lines.push(e(item?.id??icons[slot])+' **'+parts[slot]+'**  •  '+name);
    return menu('look:'+u+':'+slot,parts[slot]+'  •  '+name,[
      opt('auto',parts[slot]+' تلقائيًا',icons[slot],selected==='auto'),
      opt('off',ordinary,'stop',selected==='off'),
      ...options[slot].map(x=>opt(x.id,partName(x,slot),x.id,x.id===selected))
    ]);
  });
  if(!slots.some(k=>options[k].length))lines.push('افتح مجموعة الرحّالة باللعب في 10 ألعاب مختلفة، وبطل الساحة عند 100 فوز.');
  if(note)lines.push(note);
  rows.push(row(button('look:'+u+':demo','معاينة','preview',ButtonStyle.Primary),button('look:'+u+':quiet','إيقاف الحركات','stop')));
  return message(lines.join('\n'),rows);
}
const targetPattern=/^[1-9]\d{16,19}$/;
async function targetUser(i,u){
  if(!targetPattern.test(u)||(u===i.user.id&&controlOf(i)!=='owner'))return null;
  const user=await i.client.users.fetch(u).catch(()=>null);
  return user&&!user.bot&&user.id===u?user:null;
}
function gifts(db,i,u,id,part='all',notice=''){
  const role=controlOf(i), g=i.guildId, order=['royal','gift','earned','owner','admin'];
  const packs=collections.filter(x=>allowedGift(role,x,db,g)).sort((a,b)=>order.indexOf(a.tier)-order.indexOf(b.tier));
  if(!packs.length)return message(e('warn')+' التكريم لمالك السيرفر أو صاحب صلاحية Administrator.');
  const head='## '+e('badges')+' تكريم الأعضاء';
  if(!u)return message(head+'\nاختر العضو أو استخدم الأمر مع معرّف حسابه.',[
    row(new UserSelectMenuBuilder().setCustomId('hon:'+i.user.id+':user').setPlaceholder('اختر العضو'))
  ]);
  const selected=packs.find(p=>p.id===id)??packs[0], prefix='hon:'+i.user.id+':'+u+':'+selected.id+':'+part+':';
  const inventory=db.players?.[i.guildId]?.[u]?.gifts??{};
  const given=collections.filter(x=>slots.some(k=>inventory[x.id+'/'+k])).map(x=>e(x.id)+' '+x.title+' ('+slots.filter(k=>inventory[x.id+'/'+k]).length+'/4)');
  const rule=ruleOf(db,g,selected);
  const lines=[head,'العضو <@'+u+'>',e(selected.id)+' **'+selected.title+'**  •  '+(rule.off?'موقفة في هذا السيرفر':rule.admin?'المالك والإدارة':'المالك فقط'),
    slots.map(k=>(inventory[selected.id+'/'+k]?e('check'):e('box'))+' '+parts[k]+'  •  '+partName(selected,k)).join('\n'),
    'المحدد  •  **'+(parts[part]??'المجموعة كاملة')+'**','هدايا العضو  •  '+(given.join('  ')||'لا توجد')];
  if(notice)lines.push(notice);
  const controls=role==='owner'?[row(
    button(prefix+'off',rule.off?'تفعيل المجموعة':'إيقاف المجموعة',rule.off?'check':'stop'),
    button(prefix+'admin',rule.admin?'منع الإدارة':'السماح للإدارة','gear'),
    button(prefix+'clear','سحب كل هداياه','trash',ButtonStyle.Danger))]:[];
  return message(lines.join('\n'),[
    menu(prefix+'pack','مجموعة التكريم',packs.map(x=>opt(x.id,x.title+(ruleOf(db,g,x).off?' • موقفة':''),x.id,x===selected))),
    menu(prefix+'part','الجزء', [opt('all','المجموعة كاملة','daily',part==='all'),...slots.map(k=>opt(k,parts[k],icons[k],part===k))]),
    row(button(prefix+'give','منح','plus',ButtonStyle.Success),button(prefix+'take','سحب','trash',ButtonStyle.Danger),button(prefix+'demo','معاينة','preview')),
    ...controls
  ]);
}
async function demo(i,style){
  await i.deferReply({flags:privateFlag});
  const name=i.member?.displayName??i.user.username;
  const avatar=await loadAvatar(i.member?.displayAvatarURL?.({extension:'png',size:256}));
  const files=[];
  if(style.entry)files.push(new AttachmentBuilder(flourish([{name,pack:style.entry}]),{name:'entry.gif'}));
  const photo=winnerCard(name,'معاينة الفوز',5,avatar,style);
  files.push(new AttachmentBuilder(photo,{name:style.win?'victory.gif':'victory.png'}));
  return i.editReply({content:e('preview')+' معاينة فقط، ما تنضاف نقاط.',files});
}
export async function wardrobe({db,save},i){
  const g=i.guildId,u=i.user.id,role=roleOf(i);
  if(!g)return reject(i,'استخدم الأمر داخل السيرفر.');
  const [kind,actor,target,id,part,action]=i.customId?.split(':')??[];
  if((kind==='look'||kind==='hon')&&actor!==u)return reject(i,'القائمة لصاحب الأمر فقط.');
  if(kind==='look'){
    if(target==='demo')return demo(i,look(db,g,u,role));
    if(target==='quiet'){
      for(const k of ['entry','win'])choose(db,g,u,role,k,'off');
    }else if(!choose(db,g,u,role,target,i.values?.[0]))return reject(i,'هذا المظهر غير متاح لك.');
    save();
    return i.update(dressing(db,i,e('check')+' تم حفظ اختيارك.'));
  }
  if(i.commandName==='style')return i.reply({...dressing(db,i),flags:privateFlag});
  const control=controlOf(i);
  if(!control)return reject(i,'التكريم لمالك السيرفر أو صاحب صلاحية Administrator.');
  if(kind==='hon'&&target!=='user'){
    if(!targetPattern.test(target)||(target===u&&control!=='owner')||!allowedGift(control,byId.get(id),db,g)||!['all',...slots].includes(part))return reject(i,'لا تملك صلاحية هذا الاختيار.');
    if(action==='demo')return demo(i,Object.fromEntries(slots.map(k=>[k,byId.get(id)])));
    if(action==='pack'||action==='part'){
      const value=i.values[0];
      if(action==='pack'?!allowedGift(control,byId.get(value),db,g):!['all',...slots].includes(value))return reject(i,'اختيار غير متاح.');
      return i.update(gifts(db,i,target,action==='pack'?value:id,action==='part'?value:part));
    }
    if(['off','admin','clear'].includes(action)){
      if(control!=='owner')return reject(i,'هذا التحكم للمالك فقط.');
      let done=e('check')+' تم حفظ الإعداد.';
      if(action==='clear'){
        const removed=clearGifts(db,{g,u:target,actor:u,role:control});
        done=removed?e('check')+' انسحبت كل هدايا العضو.':e('warn')+' ما عنده هدايا.';
      }else setRule(db,g,control,id,action);
      save();
      return i.update(gifts(db,i,target,id,part,done));
    }
    if(!['give','take'].includes(action))return reject(i,'إجراء غير صالح.');
    const count=grant(db,{g,u:target,actor:u,role:control,id,part,action});
    if(count)save();
    const note=count?e('check')+' تم '+(action==='give'?'منح':'سحب')+' '+count+' من المزايا.':e('warn')+' ما تغيّر شيء. تحقق من الملكية وصلاحية السحب.';
    await i.update(gifts(db,i,target,id,part,note));
    const log=db.settings?.[g]?.log;
    if(count&&log){
      const channel=await i.guild.channels.fetch(log).catch(()=>null);
      if(channel?.isTextBased())await channel.send({content:e(id)+' <@'+u+'> '+(action==='give'?'منح':'سحب')+' '+byId.get(id).title+' • '+(parts[part]??'المجموعة')+' • <@'+target+'> ('+count+')',allowedMentions:{parse:[]}}).catch(console.error);
    }
    return;
  }
  const targetId=target==='user'?i.values[0]:pickId(i);
  if(!targetId)return i.reply({...gifts(db,i),flags:privateFlag});
  if(target==='user')await i.deferUpdate();
  else await i.deferReply({flags:privateFlag});
  const ok=await targetUser(i,targetId);
  return i.editReply(ok?gifts(db,i,targetId):message(e('warn')+' اختر حساب عضو آخر صالح، بدون بوتات.'));
}
