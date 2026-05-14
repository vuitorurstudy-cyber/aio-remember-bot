import {
  SlashCommandBuilder,
  ChatInputCommandInteraction,
  ActionRowBuilder,
  StringSelectMenuBuilder,
  ChannelSelectMenuBuilder,
  RoleSelectMenuBuilder,
  ComponentType,
  EmbedBuilder,
  PermissionFlagsBits,
  ChannelType,
  ButtonBuilder,
  ButtonStyle,
} from "discord.js";
import { getOrCreateUser } from "../lib/db-helpers.js";
import { getServerSettings, upsertServerSettings } from "../lib/guild-helpers.js";
import { t } from "../i18n/index.js";
import { successEmbed, errorEmbed, infoEmbed, Colors } from "../lib/embeds.js";

export const data = new SlashCommandBuilder()
  .setName("settings")
  .setDescription("Configurar o bot no servidor / Configure the bot")
  .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
  .addSubcommand((sub) =>
    sub.setName("ver").setDescription("Ver configurações atuais / View current settings"),
  )
  .addSubcommand((sub) =>
    sub
      .setName("categoria")
      .setDescription("Definir categoria onde canais de matérias serão criados / Set subject channel category"),
  )
  .addSubcommand((sub) =>
    sub
      .setName("canal-revisao")
      .setDescription("Canal para notificações de revisão / Channel for review notifications"),
  )
  .addSubcommand((sub) =>
    sub
      .setName("cargo-lembrete")
      .setDescription("Cargo que será mencionado nos lembretes / Role to mention in reminders"),
  )
  .addSubcommand((sub) =>
    sub
      .setName("idioma")
      .setDescription("Idioma padrão do servidor / Server default language")
      .addStringOption((opt) =>
        opt
          .setName("lang")
          .setDescription("Idioma / Language")
          .setRequired(true)
          .addChoices(
            { name: "🇧🇷 Português (pt-BR)", value: "pt" },
            { name: "🇺🇸 English (en-US)", value: "en" },
          ),
      ),
  )
  .addSubcommand((sub) =>
    sub.setName("reset").setDescription("Resetar todas as configurações / Reset all settings"),
  );

export async function execute(interaction: ChatInputCommandInteraction) {
  if (!interaction.guildId || !interaction.guild) {
    await interaction.reply({ content: "❌ Este comando só funciona em servidores!", ephemeral: true });
    return;
  }

  const user = await getOrCreateUser(interaction.user.id, interaction.user.username);
  const lang = user.language as "pt" | "en";
  const guildId = interaction.guildId;
  const guild = interaction.guild;
  const sub = interaction.options.getSubcommand();

  // ── VER ────────────────────────────────────────────────────────────────

  if (sub === "ver") {
    const settings = await getServerSettings(guildId);

    const embed = new EmbedBuilder()
      .setColor(Colors.primary)
      .setTitle(lang === "pt" ? "⚙️ Configurações do Servidor" : "⚙️ Server Settings")
      .setThumbnail(guild.iconURL())
      .setTimestamp();

    // Category
    const category = settings?.categoryId
      ? guild.channels.cache.get(settings.categoryId)
      : null;
    embed.addFields([
      {
        name: lang === "pt" ? "📁 Categoria de Matérias" : "📁 Subject Category",
        value: category ? `<#${category.id}> (${category.name})` : lang === "pt" ? "❌ Não configurado" : "❌ Not set",
        inline: true,
      },
    ]);

    // Review channel
    const reviewChannel = settings?.reviewChannelId
      ? guild.channels.cache.get(settings.reviewChannelId)
      : null;
    embed.addFields([
      {
        name: lang === "pt" ? "🔔 Canal de Revisões" : "🔔 Review Channel",
        value: reviewChannel ? `<#${reviewChannel.id}>` : lang === "pt" ? "❌ Não configurado" : "❌ Not set",
        inline: true,
      },
    ]);

    // Reminder role
    const role = settings?.reminderRoleId
      ? guild.roles.cache.get(settings.reminderRoleId)
      : null;
    embed.addFields([
      {
        name: lang === "pt" ? "🏷️ Cargo de Lembrete" : "🏷️ Reminder Role",
        value: role ? `<@&${role.id}>` : lang === "pt" ? "❌ Não configurado" : "❌ Not set",
        inline: true,
      },
    ]);

    // Language
    embed.addFields([
      {
        name: lang === "pt" ? "🌐 Idioma do Servidor" : "🌐 Server Language",
        value: settings?.language === "en" ? "🇺🇸 English" : "🇧🇷 Português",
        inline: true,
      },
    ]);

    // Status summary
    const configured = [settings?.categoryId, settings?.reviewChannelId].filter(Boolean).length;
    embed.addFields([
      {
        name: lang === "pt" ? "📊 Status" : "📊 Status",
        value: configured === 2
          ? lang === "pt" ? "✅ Totalmente configurado" : "✅ Fully configured"
          : lang === "pt" ? `⚠️ ${2 - configured} configuração(ões) pendente(s)` : `⚠️ ${2 - configured} setting(s) pending`,
        inline: false,
      },
    ]);

    embed.setFooter({
      text: lang === "pt"
        ? "Use /settings categoria, /settings canal-revisao para configurar"
        : "Use /settings categoria, /settings canal-revisao to configure",
    });

    await interaction.reply({ embeds: [embed], ephemeral: true });
    return;
  }

  // ── CATEGORIA ──────────────────────────────────────────────────────────

  if (sub === "categoria") {
    const embed = new EmbedBuilder()
      .setColor(Colors.primary)
      .setTitle(lang === "pt" ? "📁 Selecione a Categoria" : "📁 Select Category")
      .setDescription(
        lang === "pt"
          ? "Escolha a **categoria** do servidor onde os canais das matérias serão criados automaticamente.\n\n⚠️ Se não selecionar nenhuma categoria, os canais serão criados na raiz do servidor."
          : "Choose the **category** where subject channels will be created automatically.\n\n⚠️ If no category is selected, channels will be created at the root level.",
      );

    const channelSelect = new ChannelSelectMenuBuilder()
      .setCustomId("select_category")
      .setPlaceholder(lang === "pt" ? "Selecione uma categoria..." : "Select a category...")
      .setChannelTypes(ChannelType.GuildCategory);

    const noneBtn = new ButtonBuilder()
      .setCustomId("category_none")
      .setLabel(lang === "pt" ? "Sem categoria (raiz)" : "No category (root)")
      .setStyle(ButtonStyle.Secondary);

    const row1 = new ActionRowBuilder<ChannelSelectMenuBuilder>().addComponents(channelSelect);
    const row2 = new ActionRowBuilder<ButtonBuilder>().addComponents(noneBtn);

    const reply = await interaction.reply({ embeds: [embed], components: [row1, row2], ephemeral: true });

    try {
      const selection = await reply.awaitMessageComponent({ time: 60_000 });

      if (selection.customId === "category_none") {
        await upsertServerSettings(guildId, { categoryId: undefined });
        await selection.update({
          embeds: [successEmbed(lang === "pt" ? "✅ Categoria removida. Canais serão criados na raiz." : "✅ Category cleared. Channels will be created at root.")],
          components: [],
        });
        return;
      }

      if (selection.isChannelSelectMenu()) {
        const categoryId = selection.values[0]!;
        const category = guild.channels.cache.get(categoryId);
        await upsertServerSettings(guildId, { categoryId });
        await selection.update({
          embeds: [successEmbed(
            lang === "pt" ? `✅ Categoria definida: **${category?.name}**` : `✅ Category set: **${category?.name}**`,
            lang === "pt"
              ? "Novos canais de matérias serão criados nesta categoria!"
              : "New subject channels will be created in this category!",
          )],
          components: [],
        });
      }
    } catch {
      await interaction.editReply({ embeds: [errorEmbed(lang === "pt" ? "⏰ Tempo esgotado." : "⏰ Timed out.")], components: [] });
    }
    return;
  }

  // ── CANAL-REVISAO ──────────────────────────────────────────────────────

  if (sub === "canal-revisao") {
    const embed = new EmbedBuilder()
      .setColor(Colors.primary)
      .setTitle(lang === "pt" ? "🔔 Canal de Notificações" : "🔔 Notification Channel")
      .setDescription(
        lang === "pt"
          ? "Selecione o canal onde o bot vai **postar lembretes de revisão** e relatórios semanais para os membros do servidor."
          : "Select the channel where the bot will **post review reminders** and weekly reports for server members.",
      );

    const channelSelect = new ChannelSelectMenuBuilder()
      .setCustomId("select_review_channel")
      .setPlaceholder(lang === "pt" ? "Selecione um canal de texto..." : "Select a text channel...")
      .setChannelTypes(ChannelType.GuildText);

    const row = new ActionRowBuilder<ChannelSelectMenuBuilder>().addComponents(channelSelect);
    const reply = await interaction.reply({ embeds: [embed], components: [row], ephemeral: true });

    try {
      const selection = await reply.awaitMessageComponent({
        componentType: ComponentType.ChannelSelect,
        time: 60_000,
      });

      const channelId = selection.values[0]!;
      const channel = guild.channels.cache.get(channelId);
      await upsertServerSettings(guildId, { reviewChannelId: channelId });

      await selection.update({
        embeds: [successEmbed(
          lang === "pt" ? `✅ Canal de revisões: <#${channelId}>` : `✅ Review channel: <#${channelId}>`,
          lang === "pt"
            ? "Lembretes e relatórios serão enviados neste canal!"
            : "Reminders and reports will be sent in this channel!",
        )],
        components: [],
      });
    } catch {
      await interaction.editReply({ embeds: [errorEmbed(lang === "pt" ? "⏰ Tempo esgotado." : "⏰ Timed out.")], components: [] });
    }
    return;
  }

  // ── CARGO-LEMBRETE ─────────────────────────────────────────────────────

  if (sub === "cargo-lembrete") {
    const embed = new EmbedBuilder()
      .setColor(Colors.primary)
      .setTitle(lang === "pt" ? "🏷️ Cargo de Lembrete" : "🏷️ Reminder Role")
      .setDescription(
        lang === "pt"
          ? "Selecione o cargo que será **mencionado** quando o bot postar lembretes de revisão no canal configurado."
          : "Select the role that will be **mentioned** when the bot posts review reminders in the configured channel.",
      );

    const roleSelect = new RoleSelectMenuBuilder()
      .setCustomId("select_reminder_role")
      .setPlaceholder(lang === "pt" ? "Selecione um cargo..." : "Select a role...");

    const noneBtn = new ButtonBuilder()
      .setCustomId("role_none")
      .setLabel(lang === "pt" ? "Remover cargo" : "Remove role")
      .setStyle(ButtonStyle.Danger);

    const row1 = new ActionRowBuilder<RoleSelectMenuBuilder>().addComponents(roleSelect);
    const row2 = new ActionRowBuilder<ButtonBuilder>().addComponents(noneBtn);

    const reply = await interaction.reply({ embeds: [embed], components: [row1, row2], ephemeral: true });

    try {
      const selection = await reply.awaitMessageComponent({ time: 60_000 });

      if (selection.customId === "role_none") {
        await upsertServerSettings(guildId, { reminderRoleId: undefined });
        await selection.update({
          embeds: [successEmbed(lang === "pt" ? "✅ Cargo removido." : "✅ Role removed.")],
          components: [],
        });
        return;
      }

      if (selection.isRoleSelectMenu()) {
        const roleId = selection.values[0]!;
        await upsertServerSettings(guildId, { reminderRoleId: roleId });
        await selection.update({
          embeds: [successEmbed(
            lang === "pt" ? `✅ Cargo definido: <@&${roleId}>` : `✅ Role set: <@&${roleId}>`,
          )],
          components: [],
        });
      }
    } catch {
      await interaction.editReply({ embeds: [errorEmbed(lang === "pt" ? "⏰ Tempo esgotado." : "⏰ Timed out.")], components: [] });
    }
    return;
  }

  // ── IDIOMA ─────────────────────────────────────────────────────────────

  if (sub === "idioma") {
    const newLang = interaction.options.getString("lang", true) as "pt" | "en";
    await upsertServerSettings(guildId, { language: newLang });
    const langName = newLang === "pt" ? "🇧🇷 Português (pt-BR)" : "🇺🇸 English (en-US)";
    await interaction.reply({
      embeds: [successEmbed(
        lang === "pt" ? `✅ Idioma do servidor: **${langName}**` : `✅ Server language: **${langName}**`,
      )],
      ephemeral: true,
    });
    return;
  }

  // ── RESET ──────────────────────────────────────────────────────────────

  if (sub === "reset") {
    const confirmBtn = new ButtonBuilder()
      .setCustomId("confirm_reset")
      .setLabel(lang === "pt" ? "✅ Confirmar Reset" : "✅ Confirm Reset")
      .setStyle(ButtonStyle.Danger);
    const cancelBtn = new ButtonBuilder()
      .setCustomId("cancel_reset")
      .setLabel(lang === "pt" ? "❌ Cancelar" : "❌ Cancel")
      .setStyle(ButtonStyle.Secondary);

    const row = new ActionRowBuilder<ButtonBuilder>().addComponents(confirmBtn, cancelBtn);

    const reply = await interaction.reply({
      embeds: [
        new EmbedBuilder()
          .setColor(Colors.error)
          .setTitle(lang === "pt" ? "⚠️ Resetar Configurações?" : "⚠️ Reset Settings?")
          .setDescription(
            lang === "pt"
              ? "Isso vai apagar **todas** as configurações do servidor (categoria, canal de revisão, cargo). Tem certeza?"
              : "This will clear **all** server settings (category, review channel, role). Are you sure?",
          ),
      ],
      components: [row],
      ephemeral: true,
    });

    try {
      const btn = await reply.awaitMessageComponent({ componentType: ComponentType.Button, time: 30_000 });
      if (btn.customId === "confirm_reset") {
        await upsertServerSettings(guildId, {
          categoryId: undefined,
          reviewChannelId: undefined,
          reminderRoleId: undefined,
          language: "pt",
        });
        await btn.update({
          embeds: [successEmbed(lang === "pt" ? "✅ Configurações resetadas." : "✅ Settings reset.")],
          components: [],
        });
      } else {
        await btn.update({
          embeds: [infoEmbed(lang === "pt" ? "❌ Operação cancelada." : "❌ Operation cancelled.")],
          components: [],
        });
      }
    } catch {
      await interaction.editReply({ components: [] });
    }
  }
}
