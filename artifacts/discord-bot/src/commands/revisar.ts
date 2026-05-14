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
import { calculateSM2, getDaysUntilReview, formatInterval } from "../lib/sm2.js";
import type { Rating } from "../lib/sm2.js";
import { t, formatDate } from "../i18n/index.js";
import { updateChallengeProgress } from "../lib/scheduler.js";
import { errorEmbed, Colors } from "../lib/embeds.js";

export const data = new SlashCommandBuilder()
  .setName("revisar")
  .setDescription("Ver e fazer revisões pendentes / See and do pending reviews");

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
      .setTimestamp();
    await interaction.reply({ embeds: [embed] });
    return;
  }

  const embed = new EmbedBuilder()
    .setColor(Colors.warning)
    .setTitle(tr.reviewsDueTitle)
    .setDescription(tr.reviewsDueDesc(dueItems.length))
    .setTimestamp();

  // Show first 5 due topics
  for (const item of dueItems.slice(0, 5)) {
    const daysOverdue = Math.abs(getDaysUntilReview(item.topic.nextReviewAt));
    embed.addFields([
      {
        name: `📝 ${item.topic.title}`,
        value: `${item.subject.emoji} ${item.subject.name} • ⚠️ ${daysOverdue}d`,
        inline: true,
      },
    ]);
  }

  if (dueItems.length > 5) {
    embed.setFooter({ text: `+${dueItems.length - 5} ${lang === "pt" ? "mais..." : "more..."}` });
  }

  const startButton = new ButtonBuilder()
    .setCustomId("start_review")
    .setLabel(lang === "pt" ? "🚀 Iniciar Revisão" : "🚀 Start Review")
    .setStyle(ButtonStyle.Primary);

  const row = new ActionRowBuilder<ButtonBuilder>().addComponents(startButton);
  const reply = await interaction.reply({ embeds: [embed], components: [row] });

  try {
    const startInteraction = await reply.awaitMessageComponent({
      componentType: ComponentType.Button,
      time: 60_000,
    });

    if (startInteraction.customId === "start_review") {
      await startInteraction.update({ components: [] });

      // Review first due item
      const item = dueItems[0]!;
      const topic = item.topic;
      const subject = item.subject;
      const daysOverdue = Math.abs(getDaysUntilReview(topic.nextReviewAt));
      const isOverdue = daysOverdue > 0;

      const reviewEmbed = new EmbedBuilder()
        .setColor(isOverdue ? Colors.warning : Colors.primary)
        .setTitle(`🔁 ${lang === "pt" ? "Revisão" : "Review"}: ${topic.title}`)
        .addFields([
          { name: lang === "pt" ? "📚 Matéria" : "📚 Subject", value: `${subject.emoji} ${subject.name}`, inline: true },
          { name: lang === "pt" ? "📊 Repetições" : "📊 Repetitions", value: String(topic.repetitions), inline: true },
          { name: lang === "pt" ? "📅 Total Revisões" : "📅 Total Reviews", value: String(topic.totalReviews), inline: true },
        ])
        .setFooter({ text: lang === "pt" ? "Como foi essa revisão?" : "How did this review go?" })
        .setTimestamp();

      if (topic.notes) {
        reviewEmbed.addFields([{ name: lang === "pt" ? "📝 Anotações" : "📝 Notes", value: topic.notes.slice(0, 1024) }]);
      }

      if (isOverdue) {
        reviewEmbed.addFields([
          {
            name: "⚠️",
            value: lang === "pt"
              ? `Em atraso há ${daysOverdue} dia${daysOverdue !== 1 ? "s" : ""}`
              : `${daysOverdue} day${daysOverdue !== 1 ? "s" : ""} overdue`,
            inline: false,
          },
        ]);
      }

      const easyBtn = new ButtonBuilder()
        .setCustomId("rating_easy")
        .setLabel(tr.reviewEasy)
        .setStyle(ButtonStyle.Success);
      const okBtn = new ButtonBuilder()
        .setCustomId("rating_ok")
        .setLabel(tr.reviewOk)
        .setStyle(ButtonStyle.Primary);
      const hardBtn = new ButtonBuilder()
        .setCustomId("rating_hard")
        .setLabel(tr.reviewHard)
        .setStyle(ButtonStyle.Danger);

      const ratingRow = new ActionRowBuilder<ButtonBuilder>().addComponents(easyBtn, okBtn, hardBtn);

      await interaction.editReply({ embeds: [reviewEmbed], components: [ratingRow] });

      try {
        const ratingInteraction = await reply.awaitMessageComponent({
          componentType: ComponentType.Button,
          time: 120_000,
        });

        const ratingMap: Record<string, Rating> = {
          rating_easy: "easy",
          rating_ok: "ok",
          rating_hard: "hard",
        };

        const rating = ratingMap[ratingInteraction.customId] as Rating;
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

        const streakResult = await updateStreak(interaction.user.id);
        const dailyProgress = await incrementDailyGoal(user.id, guildId, user.dailyGoal);
        await updateChallengeProgress(user.id, guildId);

        const ratingLabels: Record<Rating, string> = {
          easy: tr.ratingEasy,
          ok: tr.ratingOk,
          hard: tr.ratingHard,
        };

        const ratingColors: Record<Rating, number> = {
          easy: Colors.easy,
          ok: Colors.ok,
          hard: Colors.hard,
        };

        const doneEmbed = new EmbedBuilder()
          .setColor(ratingColors[rating])
          .setTitle(`✅ ${topic.title}`)
          .setDescription(
            lang === "pt"
              ? `Marcado como **${ratingLabels[rating]}**!\nPróxima revisão: **${formatDate(sm2.nextReviewAt, lang)}** (${formatInterval(sm2.interval, lang)})`
              : `Marked as **${ratingLabels[rating]}**!\nNext review: **${formatDate(sm2.nextReviewAt, lang)}** (${formatInterval(sm2.interval, lang)})`,
          )
          .addFields([
            {
              name: "📅 Meta",
              value: `${dailyProgress.completed}/${dailyProgress.goal}`,
              inline: true,
            },
            {
              name: "🔥 Streak",
              value: `${streakResult?.user.streak ?? user.streak} ${lang === "pt" ? "dias" : "days"}`,
              inline: true,
            },
            {
              name: "⏭️",
              value: dueItems.length > 1
                ? `${dueItems.length - 1} ${lang === "pt" ? "restante(s). Use `/revisar` novamente!" : "remaining. Use `/revisar` again!"}`
                : lang === "pt" ? "Todas as revisões concluídas! 🎉" : "All reviews done! 🎉",
              inline: false,
            },
          ])
          .setTimestamp();

        // Milestone streaks
        const streak = streakResult?.user.streak ?? 0;
        if ([7, 14, 30, 60, 100].includes(streak)) {
          doneEmbed.addFields([
            { name: tr.streakMilestone(streak), value: "🏆", inline: false },
          ]);
        }

        // Daily goal reached
        if (dailyProgress.completed === dailyProgress.goal) {
          doneEmbed.addFields([
            { name: tr.goalReached(dailyProgress.completed), value: "🎯", inline: false },
          ]);
        }

        await ratingInteraction.update({ embeds: [doneEmbed], components: [] });
      } catch {
        await interaction.editReply({ embeds: [errorEmbed(lang === "pt" ? "⏰ Tempo esgotado." : "⏰ Timed out.")], components: [] });
      }
    }
  } catch {
    await interaction.editReply({ components: [] });
  }
}
