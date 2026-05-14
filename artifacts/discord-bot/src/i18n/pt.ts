export const pt = {
  // General
  error: "❌ Ocorreu um erro. Tente novamente.",
  noPermission: "❌ Você não tem permissão para fazer isso.",
  notFound: "❌ Não encontrado.",

  // User setup
  welcomeTitle: "🎓 Bem-vindo ao AIO Remember!",
  welcomeDesc:
    "Seu sistema de revisão espaçada no Discord. Use `/materia criar` para começar sua primeira matéria!",
  alreadyRegistered: "✅ Você já está registrado!",

  // Subjects
  subjectCreated: (name: string) => `✅ Matéria **${name}** criada com sucesso!`,
  subjectDeleted: (name: string) => `✅ Matéria **${name}** excluída.`,
  subjectNotFound: "❌ Matéria não encontrada.",
  subjectExists: "❌ Você já tem uma matéria com esse nome.",
  subjectListEmpty: "📚 Você ainda não tem matérias. Use `/materia criar` para começar!",
  subjectListTitle: "📚 Suas Matérias",
  subjectNoTopics: "Nenhum tópico ainda",
  subjectTopicsCount: (n: number) => `${n} tópico${n !== 1 ? "s" : ""}`,
  subjectSelectPrompt: "Selecione uma matéria:",

  // Topics
  topicCreated: (title: string, subject: string) =>
    `✅ Tópico **${title}** criado em **${subject}**!`,
  topicDeleted: (title: string) => `✅ Tópico **${title}** excluído.`,
  topicNotFound: "❌ Tópico não encontrado.",
  topicExists: "❌ Já existe um tópico com esse nome nessa matéria.",
  topicListEmpty: "📝 Nenhum tópico nessa matéria ainda.",
  topicListTitle: (subject: string) => `📝 Tópicos — ${subject}`,
  topicNextReview: (date: string) => `Próxima revisão: ${date}`,
  topicOverdue: "⚠️ Em atraso!",

  // Reviews
  reviewTitle: (title: string) => `🔁 Revisão: ${title}`,
  reviewSubject: (name: string) => `Matéria: ${name}`,
  reviewNotes: "Anotações:",
  reviewRate: "Como foi essa revisão?",
  reviewEasy: "😊 Fácil",
  reviewOk: "😐 Ok",
  reviewHard: "😰 Difícil",
  reviewDone: (title: string, rating: string, next: string) =>
    `✅ **${title}** marcado como **${rating}**!\nPróxima revisão: **${next}**`,
  reviewLate: (title: string) => `⏰ Revisão atrasada: **${title}**`,
  reviewLateDesc: (days: number) =>
    `Estava agendada há ${days} dia${days !== 1 ? "s" : ""}. Faça agora!`,
  noReviewsDue: "✅ Nenhuma revisão pendente para hoje! Continue assim.",
  reviewsDueTitle: "🔁 Revisões Pendentes",
  reviewsDueDesc: (n: number) =>
    `Você tem **${n}** revisão${n !== 1 ? "ões" : ""} pendente${n !== 1 ? "s" : ""}!`,

  // Session
  sessionStart: (n: number) => `🎯 Sessão de estudo iniciada! **${n}** tópico${n !== 1 ? "s" : ""} para revisar.`,
  sessionComplete: "🎉 Sessão concluída! Todos os tópicos revisados.",
  sessionSkipped: "⏭️ Tópico pulado.",
  sessionProgress: (current: number, total: number) => `Progresso: ${current}/${total}`,

  // Stats
  statsTitle: (username: string) => `📊 Estatísticas — ${username}`,
  statsStreak: (n: number) => `🔥 Streak: **${n} dia${n !== 1 ? "s" : ""}**`,
  statsBestStreak: (n: number) => `🏆 Melhor streak: **${n} dia${n !== 1 ? "s" : ""}**`,
  statsTotalReviewed: (n: number) => `📖 Total revisado: **${n}**`,
  statsAccuracy: (pct: number) => `🎯 Precisão: **${pct}%**`,
  statsGoalToday: (done: number, goal: number) => `📅 Meta hoje: **${done}/${goal}**`,
  statsSubjects: (n: number) => `📚 Matérias: **${n}**`,
  statsTopics: (n: number) => `📝 Tópicos: **${n}**`,

  // Streak
  streakBroken: "💔 Seu streak foi quebrado. Comece um novo hoje!",
  streakContinued: (n: number) => `🔥 Streak continuado! **${n} dia${n !== 1 ? "s" : ""}** seguidos!`,
  streakNew: "🌟 Novo streak começado! Continue assim!",
  streakMilestone: (n: number) => `🏆 Incrível! **${n} dias** de streak!`,

  // Goals
  goalSet: (n: number) => `🎯 Meta diária definida: **${n} revisões por dia**.`,
  goalReached: (n: number) => `🎉 Meta diária atingida! **${n}** revisões hoje. Excelente!`,
  goalRemaining: (n: number) => `📌 Faltam **${n}** revisões para a meta de hoje.`,

  // Leaderboard
  leaderboardTitle: "🏆 Ranking do Servidor",
  leaderboardEmpty: "Nenhum dado ainda. Seja o primeiro!",
  leaderboardPosition: (pos: number) => `#${pos}`,

  // Language
  languageChanged: (lang: string) => `🌐 Idioma alterado para **${lang}**.`,

  // DM reminder
  dmReminderTitle: "⏰ Hora de revisar!",
  dmReminderDesc: (n: number, guild: string) =>
    `Você tem **${n}** revisão${n !== 1 ? "ões" : ""} pendente${n !== 1 ? "s" : ""} no servidor **${guild}**.`,
  dmReminderLate: (title: string) => `⚠️ Em atraso: **${title}**`,
  dmEnabled: "🔔 Lembretes por DM ativados!",
  dmDisabled: "🔕 Lembretes por DM desativados.",

  // Weekly report
  weeklyReportTitle: "📅 Relatório Semanal",
  weeklyReportReviewed: (n: number) => `Revisões feitas: **${n}**`,
  weeklyReportStreak: (n: number) => `Streak atual: **${n} dias**`,
  weeklyReportBest: (title: string) => `Matéria mais estudada: **${title}**`,
  weeklyReportGoal: (pct: number) => `Meta cumprida: **${pct}%** dos dias`,

  // Help
  helpTitle: "📖 AIO Remember — Ajuda",
  helpDesc: "Sistema de revisão espaçada com algoritmo SM-2 (estilo Anki)",

  // Ratings display
  ratingEasy: "Fácil",
  ratingOk: "Ok",
  ratingHard: "Difícil",
  ratingSkipped: "Pulado",

  // Confirm
  confirmYes: "✅ Confirmar",
  confirmNo: "❌ Cancelar",
  cancelled: "❌ Operação cancelada.",
  confirmed: "✅ Confirmado!",
};

export type Translations = typeof pt;
