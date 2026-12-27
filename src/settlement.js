import { won } from './stats.js';
export function settle(db, game, points, credit, progress, news) {
  const best = Math.max(0,...points.values());
  if (!best || game.stopped) return;
  const { guildId:g, key } = game;
  const leaders = [...points].filter(([,n])=>n===best).map(([id])=>id);
  won(db,g,key,leaders);
  for (const [id,n] of points) {
    if (!(n>0)) continue;
    credit(g,id,key,n);
    if (n===best) progress(g,id,'win',1,news,key);
    progress(g,id,'points',n,news);
  }
}
