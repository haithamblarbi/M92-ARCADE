import { e } from './emojis.js';
import { at } from './mentions.js';

export async function cup(game, { available, play, pause, celebrate }) {
  const scores = new Map();
  let previous;
  for (let round=1; round<=5 && !game.stopped; round++) {
    const keys = available();
    if (!keys.length) return game.channel.send(e('warn')+' ما فيه ألعاب سرعة مفعّلة.');
    const choices = keys.length===1 ? keys : keys.filter(k=>k!==previous);
    previous = choices[Math.floor(Math.random()*choices.length)];
    const winner = await play(previous,round);
    if (game.stopped) return;
    if (winner) scores.set(winner,(scores.get(winner)??0)+1);
    if (round<5) await pause(game,2200);
  }
  if (game.stopped) return;
  const best = Math.max(0,...scores.values());
  if (!best) return game.channel.send(e('clock')+' انتهت البطولة بدون إجابة صحيحة.');
  const table = [...scores].sort((a,b)=>b[1]-a[1]).map(([id,n])=>
    (n===best?e('cup')+' ':'')+at(id)+'  •  '+n).join('\n');
  await game.channel.send({content:'## '+e('chart')+' نتائج بطولة السرعة\n'+table,allowedMentions:{parse:[]}});
  await celebrate?.([...scores].filter(([,n])=>n===best).map(([id])=>id));
}

// موعد واحد لكل سيرفر، يُحجز قبل بدء أي عملية غير متزامنة.
export function schedule(db,g,channel,key,minutes,now=Date.now()) {
  db.events ??= {};
  if (db.events[g] || !Number.isInteger(minutes) || minutes<1 || minutes>10080) return null;
  return db.events[g]={channel,key,at:now+minutes*60000};
}
export function takeDue(db,now=Date.now()) {
  const due = Object.entries(db.events??{}).filter(([,ev])=>ev.at<=now);
  for (const [g] of due) delete db.events[g];
  return due;
}
