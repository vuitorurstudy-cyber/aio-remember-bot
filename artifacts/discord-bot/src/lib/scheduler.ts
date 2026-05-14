import { Client, EmbedBuilder, TextChannel } from "discord.js";
import { db, usersTable, subjectsTable, topicsTable, reviewsTable, challengesTable } from "@workspace/db";
import { eq, and, lte, gte, or, sql } from "drizzle-orm";
import { logger } from "./logger.js";
import { getServerSettings } from "./guild-helpers.js";
import { Colors } from "./embeds.js";
import { t } from "../i18n/index.js";
import type { Language } from "../i18n/index.js";

const REVIEW_CHECK_INTERVAL_MS = 30 * 60 * 1000;
const WEEKLY_REPORT_HOUR = 20;

export function startScheduler(client: Client) {
  logger.info("Scheduler started");
  setInterval(() => checkDueReviews(client), REVIEW_CHECK_INTERVAL_MS);
  setInterval(() => checkWeeklyReport(client), 60 * 60 * 1000);
  setInterval(() => checkChallengeEndings(client), 60 * 60 * 1000);
  setTimeout(() => checkDueReviews(client), 5000);
}

async function checkDueReviews(client: Client) {
  logger.info("Checking due reviews...");
  try {
    const now = new Date();

    // Users with DM reminders enabled and not paused
    const users = await db
      .select()
      .from(usersTable)
      .where(eq(usersTable.dmReminders, true));

    // Group users by guild to also post in server channel
    const guildUserMap = new Map<string, typeof users>();

    for (const user of users) {
      // Skip paused users
      if (user.pauseUntil && now < user.pauseUntil) continue;

      try {
        const dueTopics = await db
          .select({ topic: topicsTable, subject: subjectsTable })
          .from(topicsTable)
          .innerJoin(subjectsTable, eq(topicsTable.subjectId, subjectsTable.id))
          .where(and(eq(topicsTable.userId, user.id), lte(topicsTable.nextReviewAt, now)))
          .limit(10);

        if (dueTopics.length === 0) continue;

        const lang = (user.language ?? "pt") as Language;
        const tr = t(lang);

        // — DM reminder —
        const dmUser = await client.users.fetch(user.discordId).catch(() => null);
        if (dmUser) {
          const embed = new EmbedBuilder()
            .setColor(Colors.warning)
            .setTitle(tr.dmReminderTitle)
            .setDescription(tr.dmReminderDesc(dueTopics.length, "AIO Remember"))
            .setTimestamp();

          const overdue = dueTopics.filter((item) => {
            const diffMs = now.getTime() - item.topic.nextReviewAt.getTime();
            return diffMs > 24 * 60 * 60 * 1000;
          });

          if (overdue.length > 0) {
            embed.addFields([{
              name: "⚠️ " + (lang === "pt" ? "Em atraso" : "Overdue"),
              value: overdue.slice(0, 5).map((item) => tr.dmReminderLate(item.topic.title)).join("\n"),
            }]);
          }

          embed.addFields([{
            name: lang === "pt" ? "🚀 Como revisar" : "🚀 How to review",
            value: lang === "pt" ? "Use `/revisar` ou `/estudar` no servidor!" : "Use `/revisar` or `/estudar` in the server!",
          }]);

          await dmUser.send({ embeds: [embed] }).catch((err) => {
            logger.warn({ err, discordId: user.discordId }, "Failed to send DM");
          });
        }

        // Track for server channel notification (group by guild of subjects)
        const uniqueGuilds = [...new Set(dueTopics.map((d) => d.subject.guildId))];
        for (const gId of uniqueGuilds) {
          if (!guildUserMap.has(gId)) guildUserMap.set(gId, []);
          guildUserMap.get(gId)!.push(user);
        }
      } catch (err) {
        logger.error({ err, userId: user.id }, "Error processing user reminders");
      }
    }

    // — Server channel notifications —
    for (const [gId, gUsers] of guildUserMap.entries()) {
      try {
        const settings = await getServerSettings(gId);
        if (!settings?.reviewChannelId) continue;

        const guild = client.guilds.cache.get(gId);
        if (!guild) continue;

        const channel = guild.channels.cache.get(settings.reviewChannelId) as TextChannel | undefined;
        if (!channel?.isTextBased()) continue;

        const lang = (settings.language ?? "pt") as Language;

        // Count total due per user for this guild
        const mentions: string[] = [];
        for (const u of gUsers) {
          const due = await db
            .select({ count: sql<number>`count(*)` })
            .from(topicsTable)
            .innerJoin(subjectsTable, eq(topicsTable.subjectId, subjectsTable.id))
            .where(and(
              eq(topicsTable.userId, u.id),
              eq(subjectsTable.guildId, gId),
              lte(topicsTable.nextReviewAt, now),
            ));
          const count = Number(due[0]?.count ?? 0);
          if (count > 0) {
            mentions.push(`<@${u.discordId}> — **${count}** ${lang === "pt" ? "revisão" : "review"}${count !== 1 ? (lang === "pt" ? "ões" : "s") : ""}`);
          }
        }

        if (mentions.length === 0) continue;

        const roleRef = settings.reminderRoleId ? `<@&${settings.reminderRoleId}> ` : "";

        const embed = new EmbedBuilder()
          .setColor(Colors.warning)
          .setTitle("⏰ " + (lang === "pt" ? "Revisões Pendentes!" : "Pending Reviews!"))
          .setDescription(
            lang === "pt"
              ? `${roleRef}Hora de revisar! Use \`/revisar\` ou \`/estudar\` para começar.\n\n${mentions.join("\n")}`
              : `${roleRef}Time to review! Use \`/revisar\` or \`/estudar\` to start.\n\n${mentions.join("\n")}`,
          )
          .setTimestamp();

        await channel.send({
          content: settings.reminderRoleId ? `<@&${settings.reminderRoleId}>` : undefined,
          embeds: [embed],
          allowedMentions: { roles: settings.reminderRoleId ? [settings.reminderRoleId] : [] },
        }).catch((err) => logger.warn({ err, guildId: gId }, "Failed to post in server channel"));
      } catch (err) {
        logger.error({ err, guildId: gId }, "Error sending server channel reminder");
      }
    }
  } catch (err) {
    logger.error({ err }, "Error in checkDueReviews");
  }
}

async function checkWeeklyReport(client: Client) {
  const now = new Date();
  if (now.getDay() !== 0 || now.getHours() !== WEEKLY_REPORT_HOUR) return;

  logger.info("Sending weekly reports...");
  try {
    const users = await db.select().from(usersTable);
    const weekAgo = new Date();
    weekAgo.setDate(weekAgo.getDate() - 7);

    for (const user of users) {
      try {
        const lang = (user.language ?? "pt") as Language;
        const tr = t(lang);

        const weeklyReviews = await db
          .select()
          .from(reviewsTable)
          .where(and(eq(reviewsTable.userId, user.id), gte(reviewsTable.reviewedAt, weekAgo)));

        if (weeklyReviews.length === 0) continue;

        const reviewDays = new Set(weeklyReviews.map((r) => r.reviewedAt.toISOString().split("T")[0])).size;
        const goalPct = Math.round((reviewDays / 7) * 100);

        const subjectCounts: Record<string, number> = {};
        for (const review of weeklyReviews) {
          const [tp] = await db
            .select({ subject: subjectsTable })
            .from(topicsTable)
            .innerJoin(subjectsTable, eq(topicsTable.subjectId, subjectsTable.id))
            .where(eq(topicsTable.id, review.topicId));
          if (tp) {
            const name = tp.subject.name;
            subjectCounts[name] = (subjectCounts[name] ?? 0) + 1;
          }
        }

        const bestSubject = Object.entries(subjectCounts).sort((a, b) => b[1] - a[1])[0]?.[0] ?? "—";

        const embed = new EmbedBuilder()
          .setColor(Colors.primary)
          .setTitle(tr.weeklyReportTitle)
          .setDescription(lang === "pt" ? `Resumo da semana para **${user.username}**` : `Weekly summary for **${user.username}**`)
          .addFields([
            { name: "📖", value: tr.weeklyReportReviewed(weeklyReviews.length), inline: true },
            { name: "🔥", value: tr.weeklyReportStreak(user.streak), inline: true },
            { name: "📚", value: tr.weeklyReportBest(bestSubject), inline: true },
            { name: "🎯", value: tr.weeklyReportGoal(goalPct), inline: true },
          ])
          .setFooter({ text: "AIO Remember • Weekly Report" })
          .setTimestamp();

        const dmUser = await client.users.fetch(user.discordId).catch(() => null);
        if (dmUser) await dmUser.send({ embeds: [embed] }).catch(() => {});
      } catch (err) {
        logger.error({ err, userId: user.id }, "Error sending weekly report");
      }
    }
  } catch (err) {
    logger.error({ err }, "Error in checkWeeklyReport");
  }
}

async function checkChallengeEndings(client: Client) {
  try {
    const now = new Date();
    const endedChallenges = await db
      .select()
      .from(challengesTable)
      .where(and(eq(challengesTable.status, "active"), lte(challengesTable.endAt, now)));

    for (const ch of endedChallenges) {
      try {
        const lang = "pt" as Language;

        let winnerId: string | null = null;
        let winnerDiscordId: string | null = null;
        let winnerName: string;
        let resultDesc: string;

        if (ch.challengerCount > ch.challengedCount) {
          winnerId = ch.challengerId;
          winnerDiscordId = ch.challengerDiscordId;
          winnerName = ch.challengerUsername;
        } else if (ch.challengedCount > ch.challengerCount) {
          winnerId = ch.challengedId;
          winnerDiscordId = ch.challengedDiscordId;
          winnerName = ch.challengedUsername;
        } else {
          winnerName = "Empate";
        }

        const isTie = ch.challengerCount === ch.challengedCount;

        resultDesc = isTie
          ? `🤝 **Empate!** ${ch.challengerUsername}: ${ch.challengerCount} × ${ch.challengedUsername}: ${ch.challengedCount}`
          : `🏆 **${winnerName}** venceu!\n${ch.challengerUsername}: **${ch.challengerCount}** × ${ch.challengedUsername}: **${ch.challengedCount}**`;

        const embed = new EmbedBuilder()
          .setColor(isTie ? Colors.warning : Colors.success)
          .setTitle("⚔️ Desafio Encerrado!")
          .setDescription(resultDesc)
          .setTimestamp();

        // Update DB
        await db
          .update(challengesTable)
          .set({ status: "completed", winnerId })
          .where(eq(challengesTable.id, ch.id));

        // Post result in original channel
        if (ch.channelId) {
          const guild = client.guilds.cache.get(ch.guildId);
          const channel = guild?.channels.cache.get(ch.channelId) as TextChannel | undefined;
          if (channel) {
            await channel.send({
              content: `<@${ch.challengerDiscordId}> <@${ch.challengedDiscordId}>`,
              embeds: [embed],
            }).catch(() => {});
          }
        }

        // DM both
        for (const discordId of [ch.challengerDiscordId, ch.challengedDiscordId]) {
          const u = await client.users.fetch(discordId).catch(() => null);
          if (u) await u.send({ embeds: [embed] }).catch(() => {});
        }
      } catch (err) {
        logger.error({ err, challengeId: ch.id }, "Error ending challenge");
      }
    }
  } catch (err) {
    logger.error({ err }, "Error in checkChallengeEndings");
  }
}

// Export for use in review commands to update challenge counts
export async function updateChallengeProgress(userId: string, guildId: string, count = 1) {
  try {
    const active = await db
      .select()
      .from(challengesTable)
      .where(
        and(
          eq(challengesTable.guildId, guildId),
          or(eq(challengesTable.challengerId, userId), eq(challengesTable.challengedId, userId)),
          eq(challengesTable.status, "active"),
        ),
      );

    for (const ch of active) {
      if (ch.challengerId === userId) {
        await db
          .update(challengesTable)
          .set({ challengerCount: sql`${challengesTable.challengerCount} + ${count}` })
          .where(eq(challengesTable.id, ch.id));
      } else {
        await db
          .update(challengesTable)
          .set({ challengedCount: sql`${challengesTable.challengedCount} + ${count}` })
          .where(eq(challengesTable.id, ch.id));
      }
    }
  } catch (err) {
    logger.error({ err }, "Error updating challenge progress");
  }
}
