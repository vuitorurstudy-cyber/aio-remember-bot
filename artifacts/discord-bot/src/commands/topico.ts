import {
  SlashCommandBuilder,
  ChatInputCommandInteraction,
  ActionRowBuilder,
  StringSelectMenuBuilder,
  ComponentType,
  EmbedBuilder,
  TextChannel,
  PermissionFlagsBits,
} from "discord.js";
import {
  getOrCreateUser,
  getSubjects,
  getSubjectById,
  getTopics,
  getTopicById,
  createTopic,
  deleteTopic,
} from "../lib/db-helpers.js";
import {
  createTopicThread,
  updateTopicThreadId,
} from "../lib/guild-helpers.js";
import { t, formatDate } from "../i18n/index.js";
import { successEmbed, errorEmbed, infoEmbed, Colors } from "../lib/embeds.js";
import { getDaysUntilReview, isDueForReview } from "../lib/sm2.js";

export const data = new SlashCommandBuilder()
  .setName("topico")
  .setDescription("Gerenciar tópicos / Manage topics")
  .addSubcommand((sub) =>
    sub
      .setName("criar")
      .setDescription("Criar um novo tópico (abre thread automaticamente) / Create a new topic")
      .addStringOption((opt) =>
        opt.setName("titulo").setDescription("Título do tópico / Topic title").setRequired(true),
      )
      .addStringOption((opt) =>
        opt.setName("anotacoes").setDescription("Anotações / Notes (optional)").setRequired(false),
      ),
  )
  .addSubcommand((sub) =>
    sub.setName("listar").setDescription("Listar tópicos de uma matéria / List topics"),
  )
  .addSubcommand((sub) =>
    sub.setName("excluir").setDescription("Excluir um tópico / Delete a topic"),
  );

export async function execute(interaction: ChatInputCommandInteraction) {
  if (!interaction.guildId || !interaction.guild) {
    await interaction.reply({ content: "❌ Este comando só funciona em servidores!", ephemeral: true });
    return;
  }

  const user = await getOrCreateUser(interaction.user.id, interaction.user.username);
  const lang = user.language as "pt" | "en";
  const tr = t(lang);
  const guildId = interaction.guildId;
  const guild = interaction.guild;
  const sub = interaction.options.getSubcommand();

  const subjects = await getSubjects(guildId, user.id);
  if (subjects.length === 0) {
    await interaction.reply({
      embeds: [errorEmbed(
        lang === "pt"
          ? "❌ Crie uma matéria primeiro com `/materia criar`!"
          : "❌ Create a subject first with `/materia criar`!",
      )],
      ephemeral: true,
    });
    return;
  }

  // Subject selection
  const subjectSelect = new StringSelectMenuBuilder()
    .setCustomId("select_subject")
    .setPlaceholder(tr.subjectSelectPrompt)
    .addOptions(
      subjects.map((s) => ({
        label: s.name,
        value: String(s.id),
        emoji: s.emoji,
        description: s.discordChannelId
          ? (lang === "pt" ? `Canal vinculado` : "Linked channel")
          : undefined,
      })),
    );

  const subjectRow = new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(subjectSelect);

  const subjectReply = await interaction.reply({
    embeds: [
      new EmbedBuilder()
        .setColor(Colors.primary)
        .setTitle(tr.subjectSelectPrompt)
        .setDescription(
          lang === "pt"
            ? "Selecione a matéria onde o tópico será criado:"
            : "Select the subject where the topic will be created:",
        ),
    ],
    components: [subjectRow],
    ephemeral: true,
  });

  let subjectSelection;
  try {
    subjectSelection = await subjectReply.awaitMessageComponent({
      componentType: ComponentType.StringSelect,
      time: 30_000,
    });
  } catch {
    await interaction.editReply({ embeds: [errorEmbed(tr.cancelled)], components: [] });
    return;
  }

  const subjectId = parseInt(subjectSelection.values[0]!, 10);
  const subject = await getSubjectById(subjectId, user.id);
  if (!subject) {
    await subjectSelection.update({ embeds: [errorEmbed(tr.subjectNotFound)], components: [] });
    return;
  }

  // ── CRIAR ──────────────────────────────────────────────────────────────

  if (sub === "criar") {
    const title = interaction.options.getString("titulo", true).trim();
    const notes = interaction.options.getString("anotacoes") ?? undefined;

    const existingTopics = await getTopics(subjectId, user.id);
    const exists = existingTopics.some((tp) => tp.title.toLowerCase() === title.toLowerCase());
    if (exists) {
      await subjectSelection.update({ embeds: [errorEmbed(tr.topicExists)], components: [] });
      return;
    }

    // Defer update while we create channel/thread
    await subjectSelection.update({
      embeds: [
        new EmbedBuilder()
          .setColor(Colors.primary)
          .setTitle(lang === "pt" ? "⏳ Criando tópico..." : "⏳ Creating topic...")
          .setDescription(lang === "pt" ? "Aguarde enquanto configuramos tudo!" : "Please wait while we set everything up!"),
      ],
      components: [],
    });

    const topic = await createTopic(subjectId, guildId, user.id, title, notes);

    // Try to create thread in the subject's channel
    let threadMention = "";
    const botMember = guild.members.me;
    const hasPerms = botMember?.permissions.has(PermissionFlagsBits.ManageThreads) &&
      botMember?.permissions.has(PermissionFlagsBits.SendMessagesInThreads);

    if (subject.discordChannelId) {
      const channel = guild.channels.cache.get(subject.discordChannelId) as TextChannel | undefined;

      if (channel && channel.isTextBased()) {
        const result = await createTopicThread(channel, title, notes, interaction.user.username, lang);
        if (result) {
          await updateTopicThreadId(topic.id, result.thread.id, result.messageId);
          threadMention = `\n${lang === "pt" ? "💬 Thread criada:" : "💬 Thread created:"} <#${result.thread.id}>`;
        }
      } else {
        threadMention = `\n⚠️ ${lang === "pt" ? `Canal <#${subject.discordChannelId}> não encontrado.` : `Channel <#${subject.discordChannelId}> not found.`}`;
      }
    } else {
      threadMention = `\n💡 ${lang === "pt" ? `A matéria **${subject.name}** não tem canal vinculado. Recrie-a com \`/materia criar\`!` : `Subject **${subject.name}** has no linked channel. Recreate it with \`/materia criar\`!`}`;
    }

    const embed = successEmbed(
      tr.topicCreated(title, subject.name),
      (lang === "pt"
        ? `Primeira revisão agendada para **hoje**! Use \`/revisar\` para começar.`
        : `First review scheduled for **today**! Use \`/revisar\` to start.`) + threadMention,
    );

    await interaction.editReply({ embeds: [embed], components: [] });
    return;
  }

  // ── LISTAR ─────────────────────────────────────────────────────────────

  if (sub === "listar") {
    const topics = await getTopics(subjectId, user.id);

    if (topics.length === 0) {
      await subjectSelection.update({
        embeds: [infoEmbed(`${subject.emoji} ${subject.name}`, tr.topicListEmpty)],
        components: [],
      });
      return;
    }

    const embed = new EmbedBuilder()
      .setColor(Colors.primary)
      .setTitle(tr.topicListTitle(`${subject.emoji} ${subject.name}`))
      .setTimestamp();

    if (subject.discordChannelId) {
      embed.setDescription(`📢 Canal: <#${subject.discordChannelId}>`);
    }

    for (const topic of topics.slice(0, 20)) {
      const due = isDueForReview(topic.nextReviewAt);
      const daysLeft = getDaysUntilReview(topic.nextReviewAt);
      const statusIcon = due ? "🔴" : daysLeft <= 3 ? "🟡" : "🟢";
      const threadRef = topic.discordThreadId ? ` • <#${topic.discordThreadId}>` : "";

      embed.addFields([
        {
          name: `${statusIcon} ${topic.title}`,
          value: due
            ? `⚠️ ${lang === "pt" ? "Pendente" : "Due now"}${threadRef}`
            : `${tr.topicNextReview(formatDate(topic.nextReviewAt, lang))}${threadRef}`,
          inline: false,
        },
      ]);
    }

    if (topics.length > 20) {
      embed.setFooter({ text: `+${topics.length - 20} ${lang === "pt" ? "mais tópicos" : "more topics"}` });
    }

    await subjectSelection.update({ embeds: [embed], components: [] });
    return;
  }

  // ── EXCLUIR ────────────────────────────────────────────────────────────

  if (sub === "excluir") {
    const topics = await getTopics(subjectId, user.id);

    if (topics.length === 0) {
      await subjectSelection.update({ embeds: [infoEmbed(tr.topicListEmpty)], components: [] });
      return;
    }

    const topicSelect = new StringSelectMenuBuilder()
      .setCustomId("select_topic_delete")
      .setPlaceholder(lang === "pt" ? "Selecione o tópico:" : "Select topic:")
      .addOptions(
        topics.slice(0, 25).map((tp) => ({
          label: tp.title,
          value: String(tp.id),
          description: tp.discordThreadId
            ? (lang === "pt" ? "Thread vinculada" : "Linked thread")
            : undefined,
        })),
      );

    const topicRow = new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(topicSelect);

    await subjectSelection.update({
      embeds: [
        new EmbedBuilder()
          .setColor(Colors.warning)
          .setTitle(lang === "pt" ? "⚠️ Selecione o tópico para excluir" : "⚠️ Select topic to delete")
          .setDescription(
            lang === "pt"
              ? "A thread no Discord **não** será deletada automaticamente."
              : "The Discord thread will **not** be automatically deleted.",
          ),
      ],
      components: [topicRow],
    });

    try {
      const topicReply = await subjectReply.awaitMessageComponent({
        componentType: ComponentType.StringSelect,
        time: 30_000,
      });

      const topicId = parseInt(topicReply.values[0]!, 10);
      const topic = await getTopicById(topicId, user.id);

      if (!topic) {
        await topicReply.update({ embeds: [errorEmbed(tr.topicNotFound)], components: [] });
        return;
      }

      await deleteTopic(topicId, user.id);

      const threadNote = topic.discordThreadId
        ? `\n💬 ${lang === "pt" ? `Thread <#${topic.discordThreadId}> mantida.` : `Thread <#${topic.discordThreadId}> kept.`}`
        : "";

      await topicReply.update({
        embeds: [successEmbed(tr.topicDeleted(topic.title), threadNote || undefined)],
        components: [],
      });
    } catch {
      await interaction.editReply({ embeds: [errorEmbed(tr.cancelled)], components: [] });
    }
  }
}
