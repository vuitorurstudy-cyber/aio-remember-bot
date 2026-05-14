import {
  SlashCommandBuilder,
  ChatInputCommandInteraction,
  ActionRowBuilder,
  StringSelectMenuBuilder,
  ComponentType,
  EmbedBuilder,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  TextChannel,
} from "discord.js";
import {
  getOrCreateUser,
  getSubjects,
  getSubjectById,
  getTopics,
  getTopicById,
} from "../lib/db-helpers.js";
import { db, topicsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { t } from "../i18n/index.js";
import { successEmbed, errorEmbed, Colors } from "../lib/embeds.js";

export const data = new SlashCommandBuilder()
  .setName("editar")
  .setDescription("Editar um tópico existente / Edit an existing topic");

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

  const subjects = await getSubjects(guildId, user.id);
  if (subjects.length === 0) {
    await interaction.reply({ embeds: [errorEmbed(tr.subjectListEmpty)], ephemeral: true });
    return;
  }

  // Step 1: Select subject
  const subjectSelect = new StringSelectMenuBuilder()
    .setCustomId("edit_select_subject")
    .setPlaceholder(lang === "pt" ? "1️⃣ Selecione a matéria..." : "1️⃣ Select subject...")
    .addOptions(subjects.map((s) => ({ label: s.name, value: String(s.id), emoji: s.emoji })));

  const reply = await interaction.reply({
    embeds: [
      new EmbedBuilder()
        .setColor(Colors.primary)
        .setTitle(lang === "pt" ? "✏️ Editar Tópico" : "✏️ Edit Topic")
        .setDescription(lang === "pt" ? "Selecione a **matéria** do tópico que quer editar:" : "Select the **subject** of the topic you want to edit:")
        .setFooter({ text: lang === "pt" ? "Passo 1 de 2" : "Step 1 of 2" }),
    ],
    components: [new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(subjectSelect)],
    ephemeral: true,
  });

  let subjectSel;
  try {
    subjectSel = await reply.awaitMessageComponent({ componentType: ComponentType.StringSelect, time: 30_000 });
  } catch {
    await interaction.editReply({ embeds: [errorEmbed(tr.cancelled)], components: [] });
    return;
  }

  const subjectId = parseInt(subjectSel.values[0]!, 10);
  const subject = await getSubjectById(subjectId, user.id);
  if (!subject) {
    await subjectSel.update({ embeds: [errorEmbed(tr.subjectNotFound)], components: [] });
    return;
  }

  const topics = await getTopics(subjectId, user.id);
  if (topics.length === 0) {
    await subjectSel.update({ embeds: [errorEmbed(tr.topicListEmpty)], components: [] });
    return;
  }

  // Step 2: Select topic
  const topicSelect = new StringSelectMenuBuilder()
    .setCustomId("edit_select_topic")
    .setPlaceholder(lang === "pt" ? "2️⃣ Selecione o tópico..." : "2️⃣ Select topic...")
    .addOptions(topics.slice(0, 25).map((tp) => ({ label: tp.title, value: String(tp.id) })));

  await subjectSel.update({
    embeds: [
      new EmbedBuilder()
        .setColor(Colors.primary)
        .setTitle(`✏️ ${subject.emoji} ${subject.name}`)
        .setDescription(lang === "pt" ? "Agora selecione o **tópico** que quer editar:" : "Now select the **topic** you want to edit:")
        .setFooter({ text: lang === "pt" ? "Passo 2 de 2" : "Step 2 of 2" }),
    ],
    components: [new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(topicSelect)],
  });

  let topicSel;
  try {
    topicSel = await reply.awaitMessageComponent({ componentType: ComponentType.StringSelect, time: 30_000 });
  } catch {
    await interaction.editReply({ embeds: [errorEmbed(tr.cancelled)], components: [] });
    return;
  }

  const topicId = parseInt(topicSel.values[0]!, 10);
  const topic = await getTopicById(topicId, user.id);
  if (!topic) {
    await topicSel.update({ embeds: [errorEmbed(tr.topicNotFound)], components: [] });
    return;
  }

  // Step 3: Show modal for editing
  const modal = new ModalBuilder()
    .setCustomId(`edit_topic_modal_${topic.id}`)
    .setTitle(lang === "pt" ? `✏️ Editar: ${topic.title.slice(0, 30)}` : `✏️ Edit: ${topic.title.slice(0, 30)}`);

  const titleInput = new TextInputBuilder()
    .setCustomId("edit_title")
    .setLabel(lang === "pt" ? "Título do tópico" : "Topic title")
    .setStyle(TextInputStyle.Short)
    .setValue(topic.title)
    .setMaxLength(100)
    .setRequired(true);

  const notesInput = new TextInputBuilder()
    .setCustomId("edit_notes")
    .setLabel(lang === "pt" ? "Anotações (opcional)" : "Notes (optional)")
    .setStyle(TextInputStyle.Paragraph)
    .setValue(topic.notes ?? "")
    .setMaxLength(2000)
    .setRequired(false)
    .setPlaceholder(lang === "pt" ? "Escreva suas anotações aqui..." : "Write your notes here...");

  modal.addComponents(
    new ActionRowBuilder<TextInputBuilder>().addComponents(titleInput),
    new ActionRowBuilder<TextInputBuilder>().addComponents(notesInput),
  );

  await topicSel.showModal(modal);

  let modalSubmit;
  try {
    modalSubmit = await topicSel.awaitModalSubmit({ time: 300_000 });
  } catch {
    return;
  }

  const newTitle = modalSubmit.fields.getTextInputValue("edit_title").trim();
  const newNotes = modalSubmit.fields.getTextInputValue("edit_notes").trim() || null;

  // Update DB
  await db
    .update(topicsTable)
    .set({ title: newTitle, notes: newNotes })
    .where(eq(topicsTable.id, topicId));

  // Update thread message if exists
  if (topic.discordThreadId && topic.discordMessageId) {
    try {
      const thread = await guild.channels.fetch(topic.discordThreadId) as TextChannel | null;
      if (thread?.isTextBased()) {
        const msg = await thread.messages.fetch(topic.discordMessageId).catch(() => null);
        if (msg) {
          const { EmbedBuilder: EB } = await import("discord.js");
          const updatedEmbed = new EmbedBuilder()
            .setColor(0x5865f2)
            .setTitle(`📝 ${newTitle}`)
            .setDescription(newNotes ?? (lang === "pt" ? "*Nenhuma anotação ainda.*" : "*No notes yet.*"))
            .addFields([
              { name: lang === "pt" ? "📅 Próxima revisão" : "📅 Next review", value: topic.nextReviewAt.toLocaleDateString(lang === "pt" ? "pt-BR" : "en-US"), inline: true },
              { name: "🧠 SM-2", value: `Intervalo: ${topic.interval}d`, inline: true },
            ])
            .setFooter({ text: lang === "pt" ? "Editado via /editar" : "Edited via /editar" })
            .setTimestamp();
          await msg.edit({ embeds: [updatedEmbed] });
        }

        // Rename thread if title changed
        if (newTitle !== topic.title) {
          await (thread as any).setName(newTitle).catch(() => {});
        }
      }
    } catch {
      // Thread might be archived or deleted — silently ignore
    }
  }

  await modalSubmit.reply({
    embeds: [
      successEmbed(
        lang === "pt" ? `✅ Tópico atualizado!` : `✅ Topic updated!`,
        lang === "pt"
          ? `**${newTitle}** foi atualizado com sucesso.${topic.discordThreadId ? `\n💬 Thread <#${topic.discordThreadId}> também atualizada!` : ""}`
          : `**${newTitle}** has been updated.${topic.discordThreadId ? `\n💬 Thread <#${topic.discordThreadId}> also updated!` : ""}`,
      ),
    ],
    ephemeral: true,
  });
}
