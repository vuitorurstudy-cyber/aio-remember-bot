import {
  SlashCommandBuilder,
  ChatInputCommandInteraction,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ComponentType,
} from "discord.js";
import { getOrCreateUser, updateUser, getUserByDiscordId } from "../lib/db-helpers.js";
import { t } from "../i18n/index.js";
import { successEmbed, infoEmbed, errorEmbed, Colors } from "../lib/embeds.js";

export const data = new SlashCommandBuilder()
  .setName("pausar")
  .setDescription("Pausar lembretes por X dias (férias, provas...) / Pause reminders for X days")
  .addIntegerOption((opt) =>
    opt
      .setName("dias")
      .setDescription("Por quantos dias pausar (1-30) / How many days to pause (1-30)")
      .setRequired(true)
      .setMinValue(1)
      .setMaxValue(30),
  );

export async function execute(interaction: ChatInputCommandInteraction) {
  const user = await getOrCreateUser(interaction.user.id, interaction.user.username);
  const lang = user.language as "pt" | "en";
  const dias = interaction.options.getInteger("dias", true);

  // Check if already paused
  if (user.pauseUntil && new Date() < user.pauseUntil) {
    const daysLeft = Math.ceil((user.pauseUntil.getTime() - Date.now()) / (1000 * 60 * 60 * 24));

    const resumeBtn = new ButtonBuilder()
      .setCustomId("pause_resume_now")
      .setLabel(lang === "pt" ? "▶️ Retomar Agora" : "▶️ Resume Now")
      .setStyle(ButtonStyle.Success);

    const extendBtn = new ButtonBuilder()
      .setCustomId("pause_extend")
      .setLabel(lang === "pt" ? `⏸️ Pausar mais ${dias}d` : `⏸️ Pause ${dias} more days`)
      .setStyle(ButtonStyle.Secondary);

    const reply = await interaction.reply({
      embeds: [
        new EmbedBuilder()
          .setColor(Colors.warning)
          .setTitle(lang === "pt" ? "⏸️ Já está pausado!" : "⏸️ Already paused!")
          .setDescription(
            lang === "pt"
              ? `Seus lembretes estão pausados por mais **${daysLeft} dia${daysLeft !== 1 ? "s" : ""}**.\n\nO que deseja fazer?`
              : `Your reminders are paused for **${daysLeft} more day${daysLeft !== 1 ? "s" : ""}**.\n\nWhat would you like to do?`,
          ),
      ],
      components: [new ActionRowBuilder<ButtonBuilder>().addComponents(resumeBtn, extendBtn)],
      ephemeral: true,
    });

    try {
      const btn = await reply.awaitMessageComponent({ componentType: ComponentType.Button, time: 30_000 });

      if (btn.customId === "pause_resume_now") {
        await updateUser(interaction.user.id, { pauseUntil: null });
        await btn.update({
          embeds: [successEmbed(lang === "pt" ? "▶️ Lembretes retomados!" : "▶️ Reminders resumed!", lang === "pt" ? "Você voltará a receber notificações normalmente." : "You will receive notifications normally again.")],
          components: [],
        });
      } else {
        const pauseUntil = new Date();
        pauseUntil.setDate(pauseUntil.getDate() + dias);
        await updateUser(interaction.user.id, { pauseUntil });
        await btn.update({
          embeds: [
            new EmbedBuilder()
              .setColor(Colors.warning)
              .setTitle(lang === "pt" ? `⏸️ Pausado por mais ${dias} dias!` : `⏸️ Paused for ${dias} more days!`)
              .setDescription(
                lang === "pt"
                  ? `Seus lembretes estarão pausados até **${pauseUntil.toLocaleDateString("pt-BR")}**.\n\nUse \`/retomar\` a qualquer momento para voltar antes!`
                  : `Your reminders will be paused until **${pauseUntil.toLocaleDateString("en-US")}**.\n\nUse \`/retomar\` at any time to come back earlier!`,
              )
              .setFooter({ text: lang === "pt" ? "As revisões continuam acumulando — você pode fazer manualmente com /revisar" : "Reviews keep accumulating — you can do them manually with /revisar" }),
          ],
          components: [],
        });
      }
    } catch {
      await interaction.editReply({ components: [] });
    }
    return;
  }

  const pauseUntil = new Date();
  pauseUntil.setDate(pauseUntil.getDate() + dias);
  await updateUser(interaction.user.id, { pauseUntil });

  const embed = new EmbedBuilder()
    .setColor(Colors.warning)
    .setTitle(lang === "pt" ? `⏸️ Lembretes pausados por ${dias} dia${dias !== 1 ? "s" : ""}!` : `⏸️ Reminders paused for ${dias} day${dias !== 1 ? "s" : ""}!`)
    .setDescription(
      lang === "pt"
        ? `Você **não** receberá lembretes até **${pauseUntil.toLocaleDateString("pt-BR")}**.\n\n✅ Você ainda pode fazer revisões manualmente com \`/revisar\`!\n✅ Use \`/retomar\` a qualquer momento para voltar antes.`
        : `You will **not** receive reminders until **${pauseUntil.toLocaleDateString("en-US")}**.\n\n✅ You can still do reviews manually with \`/revisar\`!\n✅ Use \`/retomar\` at any time to come back early.`,
    )
    .addFields([
      {
        name: lang === "pt" ? "📅 Retomada automática em" : "📅 Auto-resume on",
        value: pauseUntil.toLocaleDateString(lang === "pt" ? "pt-BR" : "en-US", { weekday: "long", day: "numeric", month: "long" }),
        inline: false,
      },
    ])
    .setFooter({ text: lang === "pt" ? "💡 As revisões acumulam durante a pausa!" : "💡 Reviews accumulate during pause!" });

  await interaction.reply({ embeds: [embed], ephemeral: true });
}

