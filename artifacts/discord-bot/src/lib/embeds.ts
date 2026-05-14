import { EmbedBuilder, type ColorResolvable } from "discord.js";

export const Colors = {
  primary: 0x5865f2,
  success: 0x57f287,
  warning: 0xfee75c,
  error: 0xed4245,
  info: 0x5865f2,
  easy: 0x57f287,
  ok: 0xfee75c,
  hard: 0xed4245,
} as const;

export function successEmbed(title: string, description?: string) {
  const embed = new EmbedBuilder().setColor(Colors.success).setTitle(title);
  if (description) embed.setDescription(description);
  embed.setTimestamp();
  return embed;
}

export function errorEmbed(title: string, description?: string) {
  const embed = new EmbedBuilder().setColor(Colors.error).setTitle(title);
  if (description) embed.setDescription(description);
  return embed;
}

export function infoEmbed(title: string, description?: string) {
  const embed = new EmbedBuilder().setColor(Colors.primary).setTitle(title);
  if (description) embed.setDescription(description);
  embed.setTimestamp();
  return embed;
}

export function warningEmbed(title: string, description?: string) {
  const embed = new EmbedBuilder().setColor(Colors.warning).setTitle(title);
  if (description) embed.setDescription(description);
  return embed;
}

export function reviewEmbed(
  topicTitle: string,
  subjectName: string,
  notes: string | null | undefined,
  isOverdue: boolean,
  daysOverdue: number,
  lang: "pt" | "en",
) {
  const color: ColorResolvable = isOverdue ? Colors.warning : Colors.primary;
  const embed = new EmbedBuilder()
    .setColor(color)
    .setTitle(`🔁 ${lang === "pt" ? "Revisão" : "Review"}: ${topicTitle}`)
    .addFields([
      {
        name: lang === "pt" ? "📚 Matéria" : "📚 Subject",
        value: subjectName,
        inline: true,
      },
    ]);

  if (isOverdue && daysOverdue > 0) {
    embed.addFields([
      {
        name: "⚠️",
        value: lang === "pt"
          ? `Em atraso há ${daysOverdue} dia${daysOverdue !== 1 ? "s" : ""}`
          : `${daysOverdue} day${daysOverdue !== 1 ? "s" : ""} overdue`,
        inline: true,
      },
    ]);
  }

  if (notes) {
    embed.addFields([
      {
        name: lang === "pt" ? "📝 Anotações" : "📝 Notes",
        value: notes.length > 1024 ? notes.slice(0, 1021) + "..." : notes,
      },
    ]);
  }

  embed.setFooter({
    text: lang === "pt" ? "Como foi essa revisão?" : "How did this review go?",
  });

  embed.setTimestamp();
  return embed;
}

export function statsEmbed(
  username: string,
  streak: number,
  longestStreak: number,
  totalReviewed: number,
  totalCorrect: number,
  subjects: number,
  topics: number,
  todayDone: number,
  dailyGoal: number,
  lang: "pt" | "en",
) {
  const accuracy = totalReviewed > 0 ? Math.round((totalCorrect / totalReviewed) * 100) : 0;

  const embed = new EmbedBuilder()
    .setColor(Colors.primary)
    .setTitle(`📊 ${lang === "pt" ? "Estatísticas" : "Stats"} — ${username}`)
    .addFields([
      {
        name: "🔥 Streak",
        value: `**${streak}** ${lang === "pt" ? "dia" : "day"}${streak !== 1 ? "s" : ""}`,
        inline: true,
      },
      {
        name: `🏆 ${lang === "pt" ? "Melhor Streak" : "Best Streak"}`,
        value: `**${longestStreak}** ${lang === "pt" ? "dia" : "day"}${longestStreak !== 1 ? "s" : ""}`,
        inline: true,
      },
      {
        name: `📅 ${lang === "pt" ? "Meta Hoje" : "Today's Goal"}`,
        value: `**${todayDone}/${dailyGoal}**`,
        inline: true,
      },
      {
        name: `📖 ${lang === "pt" ? "Total Revisado" : "Total Reviewed"}`,
        value: `**${totalReviewed}**`,
        inline: true,
      },
      {
        name: `🎯 ${lang === "pt" ? "Precisão" : "Accuracy"}`,
        value: `**${accuracy}%**`,
        inline: true,
      },
      {
        name: `📚 ${lang === "pt" ? "Matérias" : "Subjects"}`,
        value: `**${subjects}**`,
        inline: true,
      },
      {
        name: `📝 ${lang === "pt" ? "Tópicos" : "Topics"}`,
        value: `**${topics}**`,
        inline: true,
      },
    ])
    .setTimestamp();

  // Progress bar for daily goal
  const progress = Math.min(Math.round((todayDone / dailyGoal) * 10), 10);
  const bar = "█".repeat(progress) + "░".repeat(10 - progress);
  embed.addFields([
    {
      name: `${lang === "pt" ? "Progresso de Hoje" : "Today's Progress"}`,
      value: `\`${bar}\` ${Math.round((todayDone / dailyGoal) * 100)}%`,
    },
  ]);

  return embed;
}
