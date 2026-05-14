import {
  SlashCommandBuilder,
  ChatInputCommandInteraction,
  EmbedBuilder,
} from "discord.js";
import { getOrCreateUser, getLeaderboard } from "../lib/db-helpers.js";
import { t } from "../i18n/index.js";
import { Colors } from "../lib/embeds.js";

export const data = new SlashCommandBuilder()
  .setName("ranking")
  .setDescription("Ver o ranking do servidor / View server leaderboard");

const MEDALS = ["🥇", "🥈", "🥉"];

export async function execute(interaction: ChatInputCommandInteraction) {
  if (!interaction.guildId) {
    await interaction.reply({ content: "❌ Este comando só funciona em servidores!", ephemeral: true });
    return;
  }

  const user = await getOrCreateUser(interaction.user.id, interaction.user.username);
  const lang = user.language as "pt" | "en";
  const tr = t(lang);
  const guildId = interaction.guildId;

  const leaderboard = await getLeaderboard(guildId);

  const embed = new EmbedBuilder()
    .setColor(Colors.primary)
    .setTitle(tr.leaderboardTitle)
    .setTimestamp();

  if (leaderboard.length === 0) {
    embed.setDescription(tr.leaderboardEmpty);
    await interaction.reply({ embeds: [embed] });
    return;
  }

  const lines: string[] = [];

  for (let i = 0; i < leaderboard.length; i++) {
    const entry = leaderboard[i]!;
    const medal = MEDALS[i] ?? `**${i + 1}.**`;
    const isMe = entry.user.discordId === interaction.user.id;
    const name = isMe ? `**${entry.user.username}** ← você` : entry.user.username;
    const streak = entry.user.streak;
    const reviewed = entry.user.totalReviewed;
    const accuracy =
      reviewed > 0 ? Math.round((entry.user.totalCorrect / reviewed) * 100) : 0;

    lines.push(
      `${medal} ${name}\n` +
        `　🔥 ${streak} ${lang === "pt" ? "dias" : "days"} • 📖 ${reviewed} ${lang === "pt" ? "revisões" : "reviews"} • 🎯 ${accuracy}%`,
    );
  }

  embed.setDescription(lines.join("\n\n"));

  // Highlight current user position if not in top 10
  const userPos = leaderboard.findIndex((e) => e.user.discordId === interaction.user.id);
  if (userPos === -1) {
    embed.setFooter({
      text: lang === "pt"
        ? "Você ainda não aparece no ranking. Comece a revisar!"
        : "You're not on the leaderboard yet. Start reviewing!",
    });
  }

  await interaction.reply({ embeds: [embed] });
}
