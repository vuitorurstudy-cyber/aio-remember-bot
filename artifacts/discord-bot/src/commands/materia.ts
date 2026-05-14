import {
  SlashCommandBuilder,
  ChatInputCommandInteraction,
  ActionRowBuilder,
  StringSelectMenuBuilder,
  ComponentType,
  EmbedBuilder,
  TextChannel,
  ButtonBuilder,
  ButtonStyle,
  PermissionFlagsBits,
} from "discord.js";
import {
  getOrCreateUser,
  getSubjects,
  getSubjectByName,
  createSubject,
  deleteSubject,
  getSubjectById,
  getTopics,
} from "../lib/db-helpers.js";
import {
  getServerSettings,
  createSubjectChannel,
  sendSubjectWelcomeMessage,
  updateSubjectChannelId,
} from "../lib/guild-helpers.js";
import { t } from "../i18n/index.js";
import { successEmbed, errorEmbed, infoEmbed, Colors } from "../lib/embeds.js";

export const data = new SlashCommandBuilder()
  .setName("materia")
  .setDescription("Gerenciar matérias / Manage subjects")
  .addSubcommand((sub) =>
    sub
      .setName("criar")
      .setDescription("Criar uma nova matéria (cria canal automaticamente) / Create a new subject")
      .addStringOption((opt) =>
        opt.setName("nome").setDescription("Nome da matéria / Subject name").setRequired(true),
      )
      .addStringOption((opt) =>
        opt.setName("emoji").setDescription("Emoji da matéria (ex: 📐)").setRequired(false),
      ),
  )
  .addSubcommand((sub) =>
    sub.setName("listar").setDescription("Listar suas matérias / List your subjects"),
  )
  .addSubcommand((sub) =>
    sub.setName("excluir").setDescription("Excluir uma matéria / Delete a subject"),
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

  // ── CRIAR ──────────────────────────────────────────────────────────────

  if (sub === "criar") {
    const name = interaction.options.getString("nome", true).trim();
    const emoji = interaction.options.getString("emoji") ?? "📚";

    const existing = await getSubjectByName(guildId, user.id, name);
    if (existing) {
      await interaction.reply({ embeds: [errorEmbed(tr.subjectExists)], ephemeral: true });
      return;
    }

    // Check bot permissions
    const botMember = guild.members.me;
    const hasManageChannels = botMember?.permissions.has(PermissionFlagsBits.ManageChannels);

    await interaction.deferReply();

    // Create in DB first
    const subject = await createSubject(guildId, user.id, name, emoji);

    // Create Discord channel
    const settings = await getServerSettings(guildId);
    let channelMention = "";

    if (hasManageChannels) {
      const channel = await createSubjectChannel(guild, name, emoji, settings?.categoryId, interaction.user.username);

      if (channel) {
        await updateSubjectChannelId(subject.id, channel.id);
        await sendSubjectWelcomeMessage(channel as TextChannel, name, emoji, interaction.user.username, lang);
        channelMention = `\n${lang === "pt" ? "📢 Canal criado:" : "📢 Channel created:"} <#${channel.id}>`;
      }
    } else {
      channelMention = `\n⚠️ ${lang === "pt" ? "Sem permissão para criar canais. Dê a permissão **Gerenciar Canais** ao bot!" : "Missing permission to create channels. Give the bot **Manage Channels** permission!"}`;
    }

    const embed = successEmbed(
      tr.subjectCreated(name),
      (lang === "pt"
        ? `Use \`/topico criar\` para adicionar tópicos a **${name}**!`
        : `Use \`/topico criar\` to add topics to **${name}**!`) + channelMention,
    );

    embed.addFields([
      {
        name: lang === "pt" ? "⚙️ Dica" : "⚙️ Tip",
        value: lang === "pt"
          ? "Use `/settings categoria` para definir onde os canais são criados!"
          : "Use `/settings categoria` to define where channels are created!",
        inline: false,
      },
    ]);

    await interaction.editReply({ embeds: [embed] });
    return;
  }

  // ── LISTAR ─────────────────────────────────────────────────────────────

  if (sub === "listar") {
    const subjects = await getSubjects(guildId, user.id);

    if (subjects.length === 0) {
      await interaction.reply({ embeds: [infoEmbed(tr.subjectListEmpty)], ephemeral: true });
      return;
    }

    const embed = new EmbedBuilder()
      .setColor(Colors.primary)
      .setTitle(tr.subjectListTitle)
      .setTimestamp();

    for (const subject of subjects) {
      const topics = await getTopics(subject.id, user.id);
      const due = topics.filter((tp) => new Date() >= tp.nextReviewAt).length;
      const channelRef = subject.discordChannelId ? ` • <#${subject.discordChannelId}>` : "";

      embed.addFields([
        {
          name: `${subject.emoji} ${subject.name}`,
          value:
            topics.length === 0
              ? tr.subjectNoTopics
              : `${tr.subjectTopicsCount(topics.length)}${due > 0 ? ` • ⏰ **${due}** ${lang === "pt" ? "pendente" : "due"}` : ""}${channelRef}`,
          inline: false,
        },
      ]);
    }

    await interaction.reply({ embeds: [embed] });
    return;
  }

  // ── EXCLUIR ────────────────────────────────────────────────────────────

  if (sub === "excluir") {
    const subjects = await getSubjects(guildId, user.id);

    if (subjects.length === 0) {
      await interaction.reply({ embeds: [errorEmbed(tr.subjectListEmpty)], ephemeral: true });
      return;
    }

    const selectMenu = new StringSelectMenuBuilder()
      .setCustomId("delete_subject")
      .setPlaceholder(tr.subjectSelectPrompt)
      .addOptions(
        subjects.map((s) => ({
          label: s.name,
          value: String(s.id),
          emoji: s.emoji,
          description: s.discordChannelId ? `Canal: #${s.name.toLowerCase()}` : undefined,
        })),
      );

    const row = new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(selectMenu);

    const response = await interaction.reply({
      embeds: [
        new EmbedBuilder()
          .setColor(Colors.warning)
          .setTitle(lang === "pt" ? "⚠️ Selecione a matéria para excluir" : "⚠️ Select subject to delete")
          .setDescription(
            lang === "pt"
              ? "⚠️ Isso irá excluir todos os tópicos da matéria do banco de dados. O canal do Discord **não** será deletado automaticamente."
              : "⚠️ This will delete all topics from this subject. The Discord channel will **not** be automatically deleted.",
          ),
      ],
      components: [row],
      ephemeral: true,
    });

    try {
      const selection = await response.awaitMessageComponent({
        componentType: ComponentType.StringSelect,
        time: 30_000,
      });

      const subjectId = parseInt(selection.values[0]!, 10);
      const subject = await getSubjectById(subjectId, user.id);

      if (!subject) {
        await selection.update({ embeds: [errorEmbed(tr.subjectNotFound)], components: [] });
        return;
      }

      await deleteSubject(subjectId, user.id);

      const channelNote = subject.discordChannelId
        ? `\n${lang === "pt" ? `📢 Canal <#${subject.discordChannelId}> mantido — delete manualmente se quiser.` : `📢 Channel <#${subject.discordChannelId}> kept — delete manually if needed.`}`
        : "";

      await selection.update({
        embeds: [successEmbed(tr.subjectDeleted(subject.name), channelNote || undefined)],
        components: [],
      });
    } catch {
      await interaction.editReply({ embeds: [errorEmbed(tr.cancelled)], components: [] });
    }
  }
}
