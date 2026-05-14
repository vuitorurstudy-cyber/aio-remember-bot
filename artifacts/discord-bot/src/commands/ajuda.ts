import { SlashCommandBuilder, ChatInputCommandInteraction, EmbedBuilder } from "discord.js";
import { getOrCreateUser } from "../lib/db-helpers.js";
import { Colors } from "../lib/embeds.js";

export const data = new SlashCommandBuilder()
  .setName("ajuda")
  .setDescription("Ver todos os comandos / View all commands");

export async function execute(interaction: ChatInputCommandInteraction) {
  const user = await getOrCreateUser(interaction.user.id, interaction.user.username);
  const lang = user.language as "pt" | "en";

  const embed = new EmbedBuilder()
    .setColor(Colors.primary)
    .setTitle("📖 AIO Remember — Guia Completo")
    .setDescription(
      lang === "pt"
        ? "Sistema de revisão espaçada com **SM-2** (estilo Anki). Organize seus estudos, e o bot agenda as revisões automaticamente!\n\n💡 **Dica:** comece por `/materia criar`, depois `/topico criar`, e use `/revisar` todo dia!"
        : "Spaced repetition system with **SM-2** (Anki-style). Organize your studies and the bot schedules reviews automatically!\n\n💡 **Tip:** start with `/materia criar`, then `/topico criar`, and use `/revisar` every day!",
    )
    .addFields([
      {
        name: "🚀 " + (lang === "pt" ? "Por onde começar" : "Getting started"),
        value:
          "1️⃣ `/materia criar` — " + (lang === "pt" ? "criar uma matéria (cria canal no servidor)" : "create a subject (creates server channel)") + "\n" +
          "2️⃣ `/topico criar` — " + (lang === "pt" ? "criar tópico (abre thread no canal)" : "create topic (opens thread in channel)") + "\n" +
          "3️⃣ `/revisar` — " + (lang === "pt" ? "fazer revisões do dia" : "do today's reviews") + "\n" +
          "4️⃣ `/stats` — " + (lang === "pt" ? "ver seu progresso" : "view your progress"),
      },
      {
        name: "📚 " + (lang === "pt" ? "Matérias & Tópicos" : "Subjects & Topics"),
        value:
          "`/materia criar/listar/excluir`\n" +
          "`/topico criar/listar/excluir`\n" +
          "`/editar` — " + (lang === "pt" ? "editar título ou anotações de um tópico" : "edit a topic's title or notes"),
      },
      {
        name: "🔁 " + (lang === "pt" ? "Estudo & Revisão" : "Study & Review"),
        value:
          "`/revisar` — " + (lang === "pt" ? "revisão pendente uma por uma" : "one-by-one pending review") + "\n" +
          "`/estudar` — " + (lang === "pt" ? "sessão completa com barra de progresso" : "full session with progress bar") + "\n" +
          "`/cronograma` — " + (lang === "pt" ? "calendário de revisões da semana" : "weekly review calendar") + "\n" +
          "`/progresso` — " + (lang === "pt" ? "maturidade dos tópicos por matéria" : "topic maturity by subject"),
      },
      {
        name: "📊 " + (lang === "pt" ? "Acompanhamento" : "Tracking"),
        value:
          "`/stats` — " + (lang === "pt" ? "suas estatísticas pessoais" : "your personal stats") + "\n" +
          "`/ranking` — " + (lang === "pt" ? "leaderboard do servidor" : "server leaderboard") + "\n" +
          "`/meta` — " + (lang === "pt" ? "definir meta diária de revisões" : "set daily review goal"),
      },
      {
        name: "🤝 " + (lang === "pt" ? "Desafios" : "Challenges"),
        value:
          "`/desafio criar @usuario` — " + (lang === "pt" ? "duelo de 7 dias com outro membro" : "7-day duel with another member") + "\n" +
          "`/desafio ver` — " + (lang === "pt" ? "ver desafios ativos" : "view active challenges"),
      },
      {
        name: "⚙️ " + (lang === "pt" ? "Configurações" : "Settings"),
        value:
          "`/idioma` — " + (lang === "pt" ? "trocar idioma (pt/en)" : "change language (pt/en)") + "\n" +
          "`/dm` — " + (lang === "pt" ? "ativar/desativar lembretes por DM" : "toggle DM reminders") + "\n" +
          "`/pausar` — " + (lang === "pt" ? "pausar lembretes por X dias (férias...)" : "pause reminders for X days (vacation...)") + "\n" +
          "`/retomar` — " + (lang === "pt" ? "retomar lembretes antes do prazo" : "resume reminders early") + "\n" +
          "`/settings` — " + (lang === "pt" ? "configurar o servidor (só admins)" : "configure the server (admins only)"),
      },
      {
        name: "🧠 " + (lang === "pt" ? "Como funciona o SM-2?" : "How does SM-2 work?"),
        value:
          lang === "pt"
            ? "Após cada revisão você avalia como foi:\n😊 **Fácil** → intervalo aumenta bastante\n😐 **Ok** → intervalo aumenta normalmente\n😰 **Difícil** → intervalo reseta para 1 dia\n\nQuanto mais você acerta, mais espaçadas ficam as revisões. Tópicos com muitas revisões ficam **Maduros** e aparecem raramente!"
            : "After each review you rate how it went:\n😊 **Easy** → interval increases a lot\n😐 **Ok** → interval increases normally\n😰 **Hard** → interval resets to 1 day\n\nThe more you get right, the more spaced your reviews become. Topics with many reviews become **Mature** and appear rarely!",
      },
    ])
    .setFooter({ text: "AIO Remember • Spaced Repetition Bot" })
    .setTimestamp();

  await interaction.reply({ embeds: [embed], ephemeral: true });
}
