import { SlashCommandBuilder, ChatInputCommandInteraction } from "discord.js";
import {
  getOrCreateUser,
  getUserStats,
  getDueTopics,
  getTodayGoal,
} from "../lib/db-helpers.js";
import { t } from "../i18n/index.js";
import { statsEmbed } from "../lib/embeds.js";

export const data = new SlashCommandBuilder()
  .setName("stats")
  .setDescription("Ver suas estatísticas / View your statistics")
  .addUserOption((opt) =>
    opt
      .setName("usuario")
      .setDescription("Ver stats de outro usuário / View another user's stats")
      .setRequired(false),
  );

export async function execute(interaction: ChatInputCommandInteraction) {
  if (!interaction.guildId) {
    await interaction.reply({ content: "❌ Este comando só funciona em servidores!", ephemeral: true });
    return;
  }

  const self = await getOrCreateUser(interaction.user.id, interaction.user.username);
  const lang = self.language as "pt" | "en";
  const guildId = interaction.guildId;

  const targetDiscordUser = interaction.options.getUser("usuario");
  let user = self;

  if (targetDiscordUser && targetDiscordUser.id !== interaction.user.id) {
    const { getUserByDiscordId } = await import("../lib/db-helpers.js");
    const found = await getUserByDiscordId(targetDiscordUser.id);
    if (!found) {
      const tr = t(lang);
      const { errorEmbed } = await import("../lib/embeds.js");
      await interaction.reply({ embeds: [errorEmbed(tr.notFound)], ephemeral: true });
      return;
    }
    user = found;
  }

  const { subjects, topics } = await getUserStats(user.id, guildId);
  const todayGoal = await getTodayGoal(user.id, guildId);
  const todayDone = todayGoal?.completed ?? 0;

  const displayName =
    targetDiscordUser ? targetDiscordUser.username : interaction.user.username;

  const embed = statsEmbed(
    displayName,
    user.streak,
    user.longestStreak,
    user.totalReviewed,
    user.totalCorrect,
    subjects,
    topics,
    todayDone,
    user.dailyGoal,
    lang,
  );

  // Pending reviews info
  if (!targetDiscordUser) {
    const due = await getDueTopics(guildId, user.id);
    if (due.length > 0) {
      embed.addFields([
        {
          name: "⏰ " + (lang === "pt" ? "Revisões Pendentes" : "Pending Reviews"),
          value: `**${due.length}** ${lang === "pt" ? "tópico(s) aguardando revisão" : "topic(s) waiting for review"}`,
        },
      ]);
    }
  }

  await interaction.reply({ embeds: [embed] });
}
