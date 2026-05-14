import type { Translations } from "./pt";

export const en: Translations = {
  error: "❌ An error occurred. Please try again.",
  noPermission: "❌ You don't have permission to do that.",
  notFound: "❌ Not found.",

  welcomeTitle: "🎓 Welcome to AIO Remember!",
  welcomeDesc:
    "Your spaced repetition system on Discord. Use `/subject create` to start your first subject!",
  alreadyRegistered: "✅ You are already registered!",

  subjectCreated: (name: string) => `✅ Subject **${name}** created successfully!`,
  subjectDeleted: (name: string) => `✅ Subject **${name}** deleted.`,
  subjectNotFound: "❌ Subject not found.",
  subjectExists: "❌ You already have a subject with that name.",
  subjectListEmpty: "📚 You have no subjects yet. Use `/subject create` to start!",
  subjectListTitle: "📚 Your Subjects",
  subjectNoTopics: "No topics yet",
  subjectTopicsCount: (n: number) => `${n} topic${n !== 1 ? "s" : ""}`,
  subjectSelectPrompt: "Select a subject:",

  topicCreated: (title: string, subject: string) =>
    `✅ Topic **${title}** created in **${subject}**!`,
  topicDeleted: (title: string) => `✅ Topic **${title}** deleted.`,
  topicNotFound: "❌ Topic not found.",
  topicExists: "❌ A topic with that name already exists in this subject.",
  topicListEmpty: "📝 No topics in this subject yet.",
  topicListTitle: (subject: string) => `📝 Topics — ${subject}`,
  topicNextReview: (date: string) => `Next review: ${date}`,
  topicOverdue: "⚠️ Overdue!",

  reviewTitle: (title: string) => `🔁 Review: ${title}`,
  reviewSubject: (name: string) => `Subject: ${name}`,
  reviewNotes: "Notes:",
  reviewRate: "How did this review go?",
  reviewEasy: "😊 Easy",
  reviewOk: "😐 Ok",
  reviewHard: "😰 Hard",
  reviewDone: (title: string, rating: string, next: string) =>
    `✅ **${title}** marked as **${rating}**!\nNext review: **${next}**`,
  reviewLate: (title: string) => `⏰ Late review: **${title}**`,
  reviewLateDesc: (days: number) =>
    `Was scheduled ${days} day${days !== 1 ? "s" : ""} ago. Do it now!`,
  noReviewsDue: "✅ No reviews due today! Keep it up.",
  reviewsDueTitle: "🔁 Pending Reviews",
  reviewsDueDesc: (n: number) =>
    `You have **${n}** pending review${n !== 1 ? "s" : ""}!`,

  sessionStart: (n: number) => `🎯 Study session started! **${n}** topic${n !== 1 ? "s" : ""} to review.`,
  sessionComplete: "🎉 Session complete! All topics reviewed.",
  sessionSkipped: "⏭️ Topic skipped.",
  sessionProgress: (current: number, total: number) => `Progress: ${current}/${total}`,

  statsTitle: (username: string) => `📊 Stats — ${username}`,
  statsStreak: (n: number) => `🔥 Streak: **${n} day${n !== 1 ? "s" : ""}**`,
  statsBestStreak: (n: number) => `🏆 Best streak: **${n} day${n !== 1 ? "s" : ""}**`,
  statsTotalReviewed: (n: number) => `📖 Total reviewed: **${n}**`,
  statsAccuracy: (pct: number) => `🎯 Accuracy: **${pct}%**`,
  statsGoalToday: (done: number, goal: number) => `📅 Today's goal: **${done}/${goal}**`,
  statsSubjects: (n: number) => `📚 Subjects: **${n}**`,
  statsTopics: (n: number) => `📝 Topics: **${n}**`,

  streakBroken: "💔 Your streak was broken. Start a new one today!",
  streakContinued: (n: number) => `🔥 Streak continued! **${n} day${n !== 1 ? "s" : ""}** in a row!`,
  streakNew: "🌟 New streak started! Keep it up!",
  streakMilestone: (n: number) => `🏆 Amazing! **${n} days** streak!`,

  goalSet: (n: number) => `🎯 Daily goal set: **${n} reviews per day**.`,
  goalReached: (n: number) => `🎉 Daily goal reached! **${n}** reviews today. Excellent!`,
  goalRemaining: (n: number) => `📌 **${n}** more reviews to reach today's goal.`,

  leaderboardTitle: "🏆 Server Leaderboard",
  leaderboardEmpty: "No data yet. Be the first!",
  leaderboardPosition: (pos: number) => `#${pos}`,

  languageChanged: (lang: string) => `🌐 Language changed to **${lang}**.`,

  dmReminderTitle: "⏰ Time to review!",
  dmReminderDesc: (n: number, guild: string) =>
    `You have **${n}** pending review${n !== 1 ? "s" : ""} in server **${guild}**.`,
  dmReminderLate: (title: string) => `⚠️ Overdue: **${title}**`,
  dmEnabled: "🔔 DM reminders enabled!",
  dmDisabled: "🔕 DM reminders disabled.",

  weeklyReportTitle: "📅 Weekly Report",
  weeklyReportReviewed: (n: number) => `Reviews done: **${n}**`,
  weeklyReportStreak: (n: number) => `Current streak: **${n} days**`,
  weeklyReportBest: (title: string) => `Most studied subject: **${title}**`,
  weeklyReportGoal: (pct: number) => `Goal met: **${pct}%** of days`,

  helpTitle: "📖 AIO Remember — Help",
  helpDesc: "Spaced repetition system with SM-2 algorithm (Anki-style)",

  ratingEasy: "Easy",
  ratingOk: "Ok",
  ratingHard: "Hard",
  ratingSkipped: "Skipped",

  confirmYes: "✅ Confirm",
  confirmNo: "❌ Cancel",
  cancelled: "❌ Operation cancelled.",
  confirmed: "✅ Confirmed!",
};
