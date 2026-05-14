import {
  SlashCommandBuilder,
  ChatInputCommandInteraction,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ComponentType,
  EmbedBuilder,
} from "discord.js";
import {
  getOrCreateUser,
  getDueTopics,
  updateTopicSM2,
  recordReview,
  updateStreak,
  incrementDailyGoal,
} from "../lib/db-helpers.js";
import { calculateSM2, formatInterval } from "../lib/sm2.js";
import type { Rating } from "../lib/sm2.js";
import { t, formatDate } from "../i18n/index.js";
import { updateChallengeProgress } from "../lib/scheduler.js";
import { Colors } from "../lib/embeds.js";

export const data = new SlashCommandBuilder()
  .setName("estudar")
  .setDescription("Iniciar sessão de estudo com todos os tópicos pendentes / Start a study session");

export async function execute(interaction: ChatInputCommandInteraction) {
  if (!interaction.guildId) {
    await interaction.reply({ content: "❌ Este comando só funciona em servidores!", ephemeral: true });
    return;
  }

  const user = await getOrCreateUser(interaction.user.id, interaction.user.username);
  const lang = user.language as "pt" | "en";
  const tr = t(lang);
  const guildId = interaction.guildId;

  const dueItems = await getDueTopics(guildId, user.id);

  if (dueItems.length === 0) {
    const embed = new EmbedBuilder()
      .setColor(Colors.success)
      .setTitle(tr.noReviewsDue)
      .setDescription(lang === "pt" ? "🎉 Você está em dia com todas as revisões!" : "🎉 You're all caught up!")
      .setTimestamp();
    await interaction.reply({ embeds: [embed] });
    return;
  }

  const sessionEmbed = new EmbedBuilder()
    .setColor(Colors.primary)
    .setTitle(tr.sessionStart(dueItems.length))
    .setDescription(
      lang === "pt"
        ? "Vamos revisar um por um. Responda como foi cada revisão!"
        : "Let's review them one by one. Rate each review as you go!",
    )
    .setTimestamp();

  await interaction.reply({ embeds: [sessionEmbed] });

  let completed = 0;
  let hardCount = 0;
  let easyCount = 0;

  for (let i = 0; i < dueItems.length; i++) {
    const item = dueItems[i]!;
    const topic = item.topic;
    const subject = item.subject;

    const reviewEmbed = new EmbedBuilder()
      .setColor(Colors.primary)
      .setTitle(`🔁 ${topic.title}`)
      .addFields([
        { name: lang === "pt" ? "📚 Matéria" : "📚 Subject", value: `${subject.emoji} ${subject.name}`, inline: true },
        { name: lang === "pt" ? "📊 Progresso" : "📊 Progress", value: `${i + 1}/${dueItems.length}`, inline: true },
        { name: lang === "pt" ? "🔄 Repetições" : "🔄 Repetitions", value: String(topic.repetitions), inline: true },
      ])
      .setFooter({ text: tr.sessionProgress(i + 1, dueItems.length) })
      .setTimestamp();

    if (topic.notes) {
      reviewEmbed.addFields([
        { name: lang === "pt" ? "📝 Anotações" : "📝 Notes", value: topic.notes.slice(0, 1024) },
      ]);
    }

    // Progress bar
    const progress = Math.round((i / dueItems.length) * 10);
    const bar = "█".repeat(progress) + "░".repeat(10 - progress);
    reviewEmbed.addFields([{ name: "Progress", value: `\`${bar}\` ${Math.round((i / dueItems.length) * 100)}%` }]);

    const easyBtn = new ButtonBuilder()
      .setCustomId(`session_easy_${topic.id}`)
      .setLabel(tr.reviewEasy)
      .setStyle(ButtonStyle.Success);
    const okBtn = new ButtonBuilder()
      .setCustomId(`session_ok_${topic.id}`)
      .setLabel(tr.reviewOk)
      .setStyle(ButtonStyle.Primary);
    const hardBtn = new ButtonBuilder()
      .setCustomId(`session_hard_${topic.id}`)
      .setLabel(tr.reviewHard)
      .setStyle(ButtonStyle.Danger);
    const skipBtn = new ButtonBuilder()
      .setCustomId(`session_skip_${topic.id}`)
      .setLabel(lang === "pt" ? "⏭️ Pular" : "⏭️ Skip")
      .setStyle(ButtonStyle.Secondary);

    const row = new ActionRowBuilder<ButtonBuilder>().addComponents(easyBtn, okBtn, hardBtn, skipBtn);
    const msg = await interaction.editReply({ embeds: [reviewEmbed], components: [row] });

    try {
      const ratingInteraction = await msg.awaitMessageComponent({
        componentType: ComponentType.Button,
        time: 180_000,
        filter: (i) => i.user.id === interaction.user.id,
      });

      const customId = ratingInteraction.customId;

      if (customId.startsWith("session_skip_")) {
        await ratingInteraction.update({ components: [] });
        continue;
      }

      const ratingMap: Record<string, Rating> = {
        [`session_easy_${topic.id}`]: "easy",
        [`session_ok_${topic.id}`]: "ok",
        [`session_hard_${topic.id}`]: "hard",
      };

      const rating = ratingMap[customId] as Rating;
      if (!rating) continue;

      if (rating === "easy") easyCount++;
      if (rating === "hard") hardCount++;

      const sm2 = calculateSM2(rating, topic.easeFactor, topic.interval, topic.repetitions);
      await updateTopicSM2(topic.id, sm2.easeFactor, sm2.interval, sm2.repetitions, sm2.nextReviewAt, rating);
      await recordReview(
        topic.id,
        user.id,
        guildId,
        rating,
        topic.easeFactor,
        sm2.easeFactor,
        topic.interval,
        sm2.interval,
        sm2.nextReviewAt,
      );

      await updateStreak(interaction.user.id);
      await incrementDailyGoal(user.id, guildId, user.dailyGoal);
      await updateChallengeProgress(user.id, guildId);
      completed++;

      const ratingLabels: Record<Rating, string> = { easy: tr.ratingEasy, ok: tr.ratingOk, hard: tr.ratingHard };
      const ratingColors: Record<Rating, number> = { easy: Colors.easy, ok: Colors.ok, hard: Colors.hard };

      const doneEmbed = new EmbedBuilder()
        .setColor(ratingColors[rating])
        .setTitle(`✅ ${topic.title} — ${ratingLabels[rating]}`)
        .setDescription(
          lang === "pt"
            ? `Próxima revisão: **${formatDate(sm2.nextReviewAt, lang)}** (${formatInterval(sm2.interval, lang)})`
            : `Next review: **${formatDate(sm2.nextReviewAt, lang)}** (${formatInterval(sm2.interval, lang)})`,
        )
        .setFooter({ text: tr.sessionProgress(i + 1, dueItems.length) });

      await ratingInteraction.update({ embeds: [doneEmbed], components: [] });

      // Small pause between cards
      await new Promise((r) => setTimeout(r, 1500));
    } catch {
      // Timeout — move on
      await interaction.editReply({ components: [] });
      break;
    }
  }

  // Session complete
  const summaryEmbed = new EmbedBuilder()
    .setColor(Colors.success)
    .setTitle(tr.sessionComplete)
    .addFields([
      { name: lang === "pt" ? "✅ Revisados" : "✅ Reviewed", value: String(completed), inline: true },
      { name: lang === "pt" ? "😊 Fáceis" : "😊 Easy", value: String(easyCount), inline: true },
      { name: lang === "pt" ? "😰 Difíceis" : "😰 Hard", value: String(hardCount), inline: true },
    ])
    .setTimestamp();

  await interaction.editReply({ embeds: [summaryEmbed], components: [] });
}
