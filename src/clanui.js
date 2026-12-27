// طلبات العشيرة: رسالة خاصة للقائد بأزرار قبول ورفض وإحصائيات
import { ActionRowBuilder, ButtonBuilder, ButtonStyle, MessageFlags } from 'discord.js';
import { decide, leaderOf, led, pending } from './clans.js';
import { userStats } from './stats.js';
import { inGuild } from './scope.js';

const day = at => (at ? `<t:${Math.floor(at / 1000)}:D>` : 'غير معروف');
export function requestView(guild, team, member) {
  const user = member.user, button = (act, label, style) =>
    new ButtonBuilder().setCustomId(`clan:${act}:${guild.id}:${user.id}`).setLabel(label).setStyle(style);
  return {
    content: [`## طلب انضمام لعشيرة ${team.name}`, `السيرفر: **${guild.name}**`,
      `الاسم: **${member.displayName}** (${user.username ?? user.id}) <@${user.id}>`,
      `حسابه من: ${day(user.createdTimestamp)}`, `في السيرفر من: ${day(member.joinedTimestamp)}`,
      `الأعضاء الحين: ${team.members.length}/10`].join('\n'),
    components: [new ActionRowBuilder().addComponents(button('yes', 'قبول', ButtonStyle.Success),
      button('no', 'رفض', ButtonStyle.Danger), button('stats', 'إحصائياته', ButtonStyle.Secondary))],
    allowedMentions: { parse: [] },
  };
}

// ترسل الطلب لخاص القائد، وإذا خاصه مقفل يبقى الطلب ويشوفه من "طلبات"
export async function sendRequest(client, guild, team, member) {
  try {
    const leader = await client.users.fetch(leaderOf(team));
    await leader.send(requestView(guild, team, member));
    return `انرسل طلبك لقائد ${team.name}.`;
  } catch {
    return `طلبك محفوظ، بس خاص قائد ${team.name} مقفل. قله يكتب: عشيرة طلبات`;
  }
}

export async function listRequests(i, db) {
  const team = led(db, i.guildId, i.user.id);
  if (!team) return 'هذا للقائد فقط.';
  const ids = pending(team);
  if (!ids.length) return 'ما فيه طلبات.';
  for (const id of ids.slice(0, 5)) {
    const member = await i.guild.members.fetch(id).catch(() => null);
    if (!member) { delete team.requests[id]; continue; }
    const view = requestView(i.guild, team, member);
    // بالخاص، وإذا مقفل في القناة (الأزرار للقائد فقط)
    await i.user.send(view).catch(() => i.channel.send(view));
  }
  return 'أرسلت لك الطلبات.';
}

export async function clanButton(i, { client, db, save, canPlay, GAMES }) {
  const [, act, guildId, applicant] = i.customId.split(':');
  const reply = content => i.reply({ content, flags: MessageFlags.Ephemeral, allowedMentions: { parse: [] } });
  return inGuild(guildId, async () => {
    const team = led(db, guildId, i.user.id);
    if (!team || !pending(team).includes(applicant)) return reply('الطلب انتهى، أو أنت مو قائد هذي العشيرة.');
    if (act === 'stats') return reply(userStats(db, guildId, applicant, key => GAMES[key]?.name ?? key));
    await i.deferUpdate();
    const guild = await client.guilds.fetch(guildId).catch(() => null);
    const member = await guild?.members.fetch(applicant).catch(() => null);
    const done = text => i.editReply({ content: text, components: [] });
    if (act === 'yes' && (!member || !canPlay(guildId, member))) {
      delete team.requests[applicant];
      save();
      return done('اللاعب طلع من السيرفر أو ما عاد عنده رتبة اللعب.');
    }
    const result = decide(db, guildId, i.user.id, applicant, act === 'yes');
    save();
    await done(`${result.text} (<@${applicant}>)`);
    if (result.ok) await member?.send(`طلبك لعشيرة ${result.team.name} في ${guild.name}: ${act === 'yes' ? 'انقبل' : 'انرفض'}.`).catch(() => {});
  });
}
