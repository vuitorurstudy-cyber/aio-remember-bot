import {
  SlashCommandBuilder,
  ChatInputCommandInteraction,
  EmbedBuilder,
  ActionRowBuilder,
  StringSelectMenuBuilder,
  ComponentType,
} from "discord.js";
import {
  getOrCreateUser,
  getSubjects,
  getTopics,
  getDueTopics,
} from "../lib/db-helpers.js";
import { t } from "../i18n/index.js";
import { Colors } from "../lib/embeds.js";
import { isDueForReview, getDaysUntilReview } from "../lib/sm2.js";

// SM-2 maturity levels based on repetitions and interval
function getMaturityLevel(repetitions: number, interval: number, lang: "pt" | "en") {
  if (repetitions === 0) return { label: lang === "pt" ? "🔵 Novo" : "🔵 New", level: 0 };
  if (repetitions <= 2 || interval < 7) return { label: lang === "pt" ? "🟡 Aprendendo" : "🟡 Learning", level: 1 };
  if (repetitions <= 5 || interval < 21) return { label: lang === "pt" ? "🟠 Revisando" : "🟠 Reviewing", level: 2 };
  return { label: lang === "pt" ? "🟢 Maduro" : "🟢 Mature", level: 3 };
}

function makeProgressBar(value: number, total: number, width = 10): string {
  if (total === 0) return "`" + "░".repeat(width) + "` 0%";
  const filled = Math.round((value / total) * width);
  const pct = Math.round((value / total) * 100);
  return `\`${"█".repeat(filled)}${"░".repeat(width - filled)}\` ${pct}%`;
}

export const data = new SlashCommandBuilder()
  .setName("progresso")
  .setDescription("Ver maturidade dos tópicos por matéria / View topic maturity by subject");

export async function execute(interaction: ChatInputCommandInteraction) {
  if (!interaction.guildId) {
    await interaction.reply({ content: "❌ Este comando só funciona em servidores!", ephemeral: true });
    return;
  }

  const user = await getOrCreateUser(interaction.user.id, interaction.user.username);
  const lang = user.language as "pt" | "en";
  const tr = t(lang);
  const guildId = interaction.guildId;

  const subjects = await getSubjects(guildId, user.id);

  if (subjects.length === 0) {
    await interaction.reply({
      embeds: [
        new EmbedBuilder()
          .setColor(Colors.warning)
          .setTitle(lang === "pt" ? "📈 Progresso" : "📈 Progress")
          .setDescription(lang === "pt"
            ? "Você ainda não tem matérias! Use `/materia criar` para começar."
            : "You don't have any subjects yet! Use `/materia criar` to start.")
      ],
      ephemeral: true,
    });
    return;
  }

  // Aggregate data across all subjects
  let totalNew = 0, totalLearning = 0, totalReviewing = 0, totalMature = 0, totalDue = 0;
  const subjectSummaries: { name: string; emoji: string; new: number; learning: number; reviewing: number; mature: number; due: number; total: number; channelId?: string | null }[] = [];

  for (const subject of subjects) {
    const topics = await getTopics(subject.id, user.id);
    let sNew = 0, sLearn = 0, sReview = 0, sMature = 0, sDue = 0;

    for (const topic of topics) {
      const maturity = getMaturityLevel(topic.repetitions, topic.interval, lang);
      if (maturity.level === 0) sNew++;
      else if (maturity.level === 1) sLearn++;
      else if (maturity.level === 2) sReview++;
      else sMature++;

      if (isDueForReview(topic.nextReviewAt)) sDue++;
    }

    totalNew += sNew;
    totalLearning += sLearn;
    totalReviewing += sReview;
    totalMature += sMature;
    totalDue += sDue;

    subjectSummaries.push({
      name: subject.name,
      emoji: subject.emoji,
      new: sNew,
      learning: sLearn,
      reviewing: sReview,
      mature: sMature,
      due: sDue,
      total: topics.length,
      channelId: subject.discordChannelId,
    });
  }

  const totalTopics = totalNew + totalLearning + totalReviewing + totalMature;
  const maturityScore = totalTopics > 0
    ? Math.round(((totalLearning * 1 + totalReviewing * 2 + totalMature * 3) / (totalTopics * 3)) * 100)
    : 0;

  const embed = new EmbedBuilder()
    .setColor(Colors.primary)
    .setTitle(`📈 ${lang === "pt" ? "Progresso de Aprendizado" : "Learning Progress"} — ${interaction.user.username}`)
    .setTimestamp();

  // Overall summary
  embed.addFields([
    {
      name: lang === "pt" ? "🎯 Pontuação de Maturidade" : "🎯 Maturity Score",
      value: `${makeProgressBar(maturityScore, 100)} **${maturityScore}/100**`,
      inline: false,
    },
    {
      name: "🔵 " + (lang === "pt" ? "Novos" : "New"),
      value: `**${totalNew}** ${lang === "pt" ? "tópicos" : "topics"}`,
      inline: true,
    },
    {
      name: "🟡 " + (lang === "pt" ? "Aprendendo" : "Learning"),
      value: `**${totalLearning}** ${lang === "pt" ? "tópicos" : "topics"}`,
      inline: true,
    },
    {
      name: "🟠 " + (lang === "pt" ? "Revisando" : "Reviewing"),
      value: `**${totalReviewing}** ${lang === "pt" ? "tópicos" : "topics"}`,
      inline: true,
    },
    {
      name: "🟢 " + (lang === "pt" ? "Maduros" : "Mature"),
      value: `**${totalMature}** ${lang === "pt" ? "tópicos" : "topics"}`,
      inline: true,
    },
    {
      name: "⏰ " + (lang === "pt" ? "Pendentes" : "Due Now"),
      value: totalDue > 0 ? `**${totalDue}** ${lang === "pt" ? "— use /revisar!" : "— use /revisar!"}` : `✅ ${lang === "pt" ? "Nenhum" : "None"}`,
      inline: true,
    },
  ]);

  // Per-subject breakdown
  if (subjectSummaries.length > 0) {
    embed.addFields([{ name: "\u200b", value: lang === "pt" ? "**📚 Por Matéria:**" : "**📚 By Subject:**" }]);

    for (const s of subjectSummaries) {
      if (s.total === 0) {
        embed.addFields([{
          name: `${s.emoji} ${s.name}`,
          value: lang === "pt" ? "*Sem tópicos ainda*" : "*No topics yet*",
          inline: false,
        }]);
        continue;
      }

      const maturePct = Math.round((s.mature / s.total) * 100);
      const channelRef = s.channelId ? ` <#${s.channelId}>` : "";

      const parts = [];
      if (s.new > 0) parts.push(`🔵 ${s.new}`);
      if (s.learning > 0) parts.push(`🟡 ${s.learning}`);
      if (s.reviewing > 0) parts.push(`🟠 ${s.reviewing}`);
      if (s.mature > 0) parts.push(`🟢 ${s.mature}`);

      embed.addFields([{
        name: `${s.emoji} ${s.name}${channelRef}`,
        value: `${makeProgressBar(maturePct, 100, 8)} ${parts.join(" • ")}${s.due > 0 ? ` • ⏰ **${s.due}** ${lang === "pt" ? "pendente" : "due"}` : ""}`,
        inline: false,
      }]);
    }
  }

  embed.setFooter({
    text: lang === "pt"
      ? "🟢 Maduro = revisado 6+ vezes com intervalo >21 dias"
      : "🟢 Mature = reviewed 6+ times with interval >21 days",
  });

  await interaction.reply({ embeds: [embed] });
}
