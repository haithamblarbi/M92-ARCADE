// معالج الإعداد: خطوة خطوة لأصحاب السيرفرات
import { ActionRowBuilder, ButtonBuilder, ButtonStyle, ChannelSelectMenuBuilder, ChannelType, MessageFlags, RoleSelectMenuBuilder } from 'discord.js';
import { e, emojiData } from './emojis.js';

const STEPS = [
  ['play', 'اختر **رتب اللعب** (بدونها ما يلعب إلا الأدمنستريتر)'],
  ['manage', 'اختر **رتب التشغيل** (اللي يبدأون ويوقفون الألعاب)'],
  ['channel', 'اختر **روم الألعاب** (تخطي = كل الرومات)'],
];

export async function setup(i, set, save, prefix) {
  let step = 0;
  const screen = () => {
    if (step === STEPS.length) return { content: `${e('check')} **خلص الإعداد**\nاللعب: ${set.play.map(id => `<@&${id}>`).join(' ') || 'الأدمن فقط'}\nالتشغيل: ${set.manage.map(id => `<@&${id}>`).join(' ') || 'الأدمن فقط'}\nالروم: ${set.channel ? `<#${set.channel}>` : 'الكل'}\n\nجرب \`${prefix}مساعدة\`، وباقي الإعدادات في /panel`, components: [], allowedMentions: { parse: [] } };
    const [key, text] = STEPS[step];
    const select = key === 'channel'
      ? new ChannelSelectMenuBuilder().setCustomId('channel').setChannelTypes(ChannelType.GuildText)
      : new RoleSelectMenuBuilder().setCustomId(key).setMinValues(1).setMaxValues(10);
    return { content: `${e(key==="channel"?"channel":key==="play"?"games":"gear")} **الإعداد ${step + 1}/${STEPS.length}**\n${text}`, allowedMentions: { parse: [] }, components: [
      new ActionRowBuilder().addComponents(select.setPlaceholder('اختر')),
      new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('skip').setEmoji(emojiData('skip')).setLabel('تخطي').setStyle(ButtonStyle.Secondary))] };
  };
  const sent = await i.reply({ ...screen(), flags: i.prefix ? undefined : MessageFlags.Ephemeral });
  const message = i.prefix ? sent : await i.fetchReply();
  const col = message.createMessageComponentCollector({ time: 180_000 });
  col.on('collect', async c => {
    if (c.user.id !== i.user.id) return c.reply({ content: e('warn')+' الإعداد لصاحب الأمر.', flags: MessageFlags.Ephemeral }).catch(console.error);
    if (c.customId !== 'skip') {
      if (c.customId === 'channel') set.channel = c.values[0];
      else set[c.customId] = [...c.values];
      save();
    } else if (STEPS[step][0] === 'channel') { set.channel = null; save(); }
    step++;
    if (step === STEPS.length) col.stop();
    await c.update(screen()).catch(console.error);
  });
}
