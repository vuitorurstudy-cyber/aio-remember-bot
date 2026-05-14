import { SlashCommandBuilder, ChatInputCommandInteraction, EmbedBuilder } from "discord.js";
import { getOrCreateUser, updateUser, getTodayGoal } from "../lib/db-helpers.js";
import { t } from "../i18n/index.js";
import { successEmbed, Colors } from "../lib/embeds.js";

export const data = new SlashCommandBuilder()
  .setName("meta")
  .setDescription("Definir meta diária de revisões / Set daily review goal")
  .addIntegerOption((opt) =>
    opt
      .setName("quantidade")
      .setDescription("Número de revisões por dia / Number of reviews per day")
      .setRequired(true)
      .setMinValue(1)
      .setMaxValue(100),
  );

export async function execute(interaction: ChatInputCommandInteraction) {
  if (!interaction.guildId) {
    await interaction.reply({ content: "❌ Este comando só funciona em servidores!", ephemeral: true });
    return;
  }

  const user = await getOrCreateUser(interaction.user.id, interaction.user.username);
  const lang = user.language as "pt" | "en";
  const tr = t(lang);
  const guildId = interaction.guildId;
  const quantidade = interaction.options.getInteger("quantidade", true);

  await updateUser(interaction.user.id, { dailyGoal: quantidade });

  const todayGoal = await getTodayGoal(user.id, guildId);
  const todayDone = todayGoal?.completed ?? 0;

  const embed = successEmbed(tr.goalSet(quantidade));
  embed.addFields([
    {
      name: lang === "pt" ? "📅 Progresso de Hoje" : "📅 Today's Progress",
      value: `${todayDone}/${quantidade}`,
      inline: true,
    },
  ]);

  if (todayDone >= quantidade) {
    embed.addFields([{ name: "🎉", value: tr.goalReached(todayDone), inline: false }]);
  } else {
    embed.addFields([{ name: "📌", value: tr.goalRemaining(quantidade - todayDone), inline: false }]);
  }

  await interaction.reply({ embeds: [embed] });
}
