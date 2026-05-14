import {
  SlashCommandBuilder,
  ChatInputCommandInteraction,
  EmbedBuilder,
} from "discord.js";
import { getOrCreateUser, getSubjects } from "../lib/db-helpers.js";
import { db, topicsTable, subjectsTable } from "@workspace/db";
import { eq, and, between } from "drizzle-orm";
import { t, formatDate } from "../i18n/index.js";
import { Colors } from "../lib/embeds.js";

export const data = new SlashCommandBuilder()
  .setName("cronograma")
  .setDescription("Ver calendário de revisões da semana / View weekly review schedule");

const DAYS_PT = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
const DAYS_EN = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const TODAY_ICONS = ["📅", "📅", "📅", "📅", "📅", "📅", "📅"];

export async function execute(interaction: ChatInputCommandInteraction) {
  if (!interaction.guildId) {
    await interaction.reply({ content: "❌ Este comando só funciona em servidores!", ephemeral: true });
    return;
  }

  const user = await getOrCreateUser(interaction.user.id, interaction.user.username);
  const lang = user.language as "pt" | "en";
  const guildId = interaction.guildId;

  await interaction.deferReply();

  // Build 7-day window starting today
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const weekEnd = new Date(today);
  weekEnd.setDate(weekEnd.getDate() + 7);
  weekEnd.setHours(23, 59, 59, 999);

  // Get all topics with their subjects
  const rows = await db
    .select({ topic: topicsTable, subject: subjectsTable })
    .from(topicsTable)
    .innerJoin(subjectsTable, eq(topicsTable.subjectId, subjectsTable.id))
    .where(
      and(
        eq(topicsTable.userId, user.id),
        eq(topicsTable.guildId, guildId),
      ),
    );

  // Bucket by day
  const dayBuckets: { date: Date; dayLabel: string; items: typeof rows }[] = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(today);
    d.setDate(d.getDate() + i);
    dayBuckets.push({ date: d, dayLabel: (lang === "pt" ? DAYS_PT : DAYS_EN)[d.getDay()]!, items: [] });
  }

  // Overdue bucket
  const overdueItems: typeof rows = [];

  for (const row of rows) {
    const reviewDate = new Date(row.topic.nextReviewAt);
    reviewDate.setHours(0, 0, 0, 0);

    if (reviewDate < today) {
      overdueItems.push(row);
      continue;
    }

    for (const bucket of dayBuckets) {
      const bucketDate = new Date(bucket.date);
      bucketDate.setHours(0, 0, 0, 0);
      if (reviewDate.toDateString() === bucketDate.toDateString()) {
        bucket.items.push(row);
        break;
      }
    }
  }

  const embed = new EmbedBuilder()
    .setColor(Colors.primary)
    .setTitle(`🗓️ ${lang === "pt" ? "Cronograma de Revisões" : "Review Schedule"} — ${lang === "pt" ? "Próximos 7 Dias" : "Next 7 Days"}`)
    .setTimestamp();

  // Overdue section
  if (overdueItems.length > 0) {
    embed.addFields([
      {
        name: `🔴 ${lang === "pt" ? "Em Atraso" : "Overdue"} (${overdueItems.length})`,
        value: overdueItems
          .slice(0, 8)
          .map((r) => `• **${r.topic.title}** — ${r.subject.emoji} ${r.subject.name}`)
          .join("\n") + (overdueItems.length > 8 ? `\n*+${overdueItems.length - 8} mais...*` : ""),
        inline: false,
      },
    ]);
  }

  // Week days
  for (let i = 0; i < 7; i++) {
    const bucket = dayBuckets[i]!;
    const isToday = i === 0;
    const dayName = bucket.dayLabel;
    const dateStr = bucket.date.toLocaleDateString(lang === "pt" ? "pt-BR" : "en-US", { day: "numeric", month: "short" });
    const icon = isToday ? "⭐" : "📅";
    const count = bucket.items.length;

    let value: string;
    if (count === 0) {
      value = lang === "pt" ? "✅ Livre!" : "✅ Free!";
    } else {
      const topItems = bucket.items.slice(0, 5).map((r) => `• **${r.topic.title}** — ${r.subject.emoji} ${r.subject.name}`);
      if (count > 5) topItems.push(`*+${count - 5} ${lang === "pt" ? "mais" : "more"}...*`);
      value = topItems.join("\n");
    }

    embed.addFields([
      {
        name: `${icon} ${dayName} (${dateStr})${isToday ? (lang === "pt" ? " — Hoje" : " — Today") : ""}${count > 0 ? ` • ${count} ${lang === "pt" ? "revisão" : "review"}${count !== 1 ? "ões" : ""}` : ""}`,
        value,
        inline: false,
      },
    ]);
  }

  // Summary
  const totalThisWeek = dayBuckets.reduce((acc, b) => acc + b.items.length, 0);
  const busiestDay = dayBuckets.reduce((a, b) => (b.items.length > a.items.length ? b : a), dayBuckets[0]!);

  embed.addFields([
    {
      name: lang === "pt" ? "📊 Resumo da Semana" : "📊 Week Summary",
      value:
        `${lang === "pt" ? "Total agendado" : "Total scheduled"}: **${totalThisWeek + overdueItems.length}**` +
        (overdueItems.length > 0 ? ` (${overdueItems.length} ${lang === "pt" ? "em atraso" : "overdue"})` : "") +
        (busiestDay.items.length > 0 ? `\n${lang === "pt" ? "Dia mais cheio" : "Busiest day"}: **${busiestDay.dayLabel}** (${busiestDay.items.length})` : ""),
      inline: false,
    },
  ]);

  if (overdueItems.length > 0 || dayBuckets[0]!.items.length > 0) {
    embed.setFooter({ text: lang === "pt" ? "💡 Use /revisar para começar as revisões de hoje!" : "💡 Use /revisar to start today's reviews!" });
  }

  await interaction.editReply({ embeds: [embed] });
}
