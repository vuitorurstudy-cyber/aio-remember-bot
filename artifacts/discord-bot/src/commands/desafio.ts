import {
  SlashCommandBuilder,
  ChatInputCommandInteraction,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ComponentType,
} from "discord.js";
import {
  getOrCreateUser,
  getUserByDiscordId,
  getLeaderboard,
} from "../lib/db-helpers.js";
import { db, challengesTable } from "@workspace/db";
import { eq, and, or, sql } from "drizzle-orm";
import { t } from "../i18n/index.js";
import { successEmbed, errorEmbed, infoEmbed, Colors } from "../lib/embeds.js";

export const data = new SlashCommandBuilder()
  .setName("desafio")
  .setDescription("Desafiar um membro do servidor / Challenge a server member")
  .addSubcommand((sub) =>
    sub
      .setName("criar")
      .setDescription("Criar um desafio de 7 dias / Create a 7-day challenge")
      .addUserOption((opt) =>
        opt.setName("usuario").setDescription("Quem você quer desafiar / Who to challenge").setRequired(true),
      ),
  )
  .addSubcommand((sub) =>
    sub.setName("ver").setDescription("Ver seus desafios ativos / View active challenges"),
  );

export async function execute(interaction: ChatInputCommandInteraction) {
  if (!interaction.guildId || !interaction.guild) {
    await interaction.reply({ content: "❌ Este comando só funciona em servidores!", ephemeral: true });
    return;
  }

  const user = await getOrCreateUser(interaction.user.id, interaction.user.username);
  const lang = user.language as "pt" | "en";
  const guildId = interaction.guildId;
  const sub = interaction.options.getSubcommand();

  // ── VER ────────────────────────────────────────────────────────────────

  if (sub === "ver") {
    const challenges = await db
      .select()
      .from(challengesTable)
      .where(
        and(
          eq(challengesTable.guildId, guildId),
          or(
            eq(challengesTable.challengerId, user.id),
            eq(challengesTable.challengedId, user.id),
          ),
          or(
            eq(challengesTable.status, "active"),
            eq(challengesTable.status, "pending"),
          ),
        ),
      );

    if (challenges.length === 0) {
      await interaction.reply({
        embeds: [
          infoEmbed(
            lang === "pt" ? "🤝 Nenhum desafio ativo" : "🤝 No active challenges",
            lang === "pt"
              ? "Use `/desafio criar @usuario` para desafiar alguém!"
              : "Use `/desafio criar @usuario` to challenge someone!",
          ),
        ],
        ephemeral: true,
      });
      return;
    }

    const embed = new EmbedBuilder()
      .setColor(Colors.primary)
      .setTitle(lang === "pt" ? "🤝 Seus Desafios" : "🤝 Your Challenges")
      .setTimestamp();

    for (const ch of challenges) {
      const isChallenger = ch.challengerId === user.id;
      const opponentName = isChallenger ? ch.challengedUsername : ch.challengerUsername;
      const myCount = isChallenger ? ch.challengerCount : ch.challengedCount;
      const opponentCount = isChallenger ? ch.challengedCount : ch.challengerCount;
      const daysLeft = ch.endAt ? Math.max(0, Math.ceil((ch.endAt.getTime() - Date.now()) / (1000 * 60 * 60 * 24))) : 7;

      const statusIcon = ch.status === "pending" ? "⏳" : myCount > opponentCount ? "🏆" : myCount < opponentCount ? "📉" : "🤝";

      embed.addFields([
        {
          name: `${statusIcon} ${lang === "pt" ? "vs" : "vs"} **${opponentName}**`,
          value:
            ch.status === "pending"
              ? lang === "pt" ? "⏳ Aguardando aceitação..." : "⏳ Waiting for acceptance..."
              : `${lang === "pt" ? "Você" : "You"}: **${myCount}** × ${opponentName}: **${opponentCount}**\n⏱️ ${daysLeft} ${lang === "pt" ? "dias restantes" : "days left"}`,
          inline: false,
        },
      ]);
    }

    await interaction.reply({ embeds: [embed], ephemeral: true });
    return;
  }

  // ── CRIAR ──────────────────────────────────────────────────────────────

  const targetDiscordUser = interaction.options.getUser("usuario", true);

  if (targetDiscordUser.id === interaction.user.id) {
    await interaction.reply({ embeds: [errorEmbed(lang === "pt" ? "❌ Você não pode se desafiar!" : "❌ You can't challenge yourself!")], ephemeral: true });
    return;
  }

  if (targetDiscordUser.bot) {
    await interaction.reply({ embeds: [errorEmbed(lang === "pt" ? "❌ Você não pode desafiar bots!" : "❌ You can't challenge bots!")], ephemeral: true });
    return;
  }

  const targetUser = await getUserByDiscordId(targetDiscordUser.id);
  if (!targetUser) {
    await interaction.reply({
      embeds: [errorEmbed(
        lang === "pt"
          ? `❌ **${targetDiscordUser.username}** ainda não usa o AIO Remember! Peça para ele usar \`/materia criar\` primeiro.`
          : `❌ **${targetDiscordUser.username}** doesn't use AIO Remember yet! Ask them to use \`/materia criar\` first.`,
      )],
      ephemeral: true,
    });
    return;
  }

  // Check for existing active challenge between these two
  const existing = await db
    .select()
    .from(challengesTable)
    .where(
      and(
        eq(challengesTable.guildId, guildId),
        or(
          and(eq(challengesTable.challengerId, user.id), eq(challengesTable.challengedId, targetUser.id)),
          and(eq(challengesTable.challengerId, targetUser.id), eq(challengesTable.challengedId, user.id)),
        ),
        or(eq(challengesTable.status, "active"), eq(challengesTable.status, "pending")),
      ),
    );

  if (existing.length > 0) {
    await interaction.reply({
      embeds: [errorEmbed(
        lang === "pt"
          ? `❌ Já existe um desafio ativo com **${targetDiscordUser.username}**!`
          : `❌ There's already an active challenge with **${targetDiscordUser.username}**!`,
      )],
      ephemeral: true,
    });
    return;
  }

  // Create challenge embed in channel (public)
  const challengeEmbed = new EmbedBuilder()
    .setColor(Colors.warning)
    .setTitle(lang === "pt" ? "⚔️ Desafio Lançado!" : "⚔️ Challenge Issued!")
    .setDescription(
      lang === "pt"
        ? `<@${interaction.user.id}> está desafiando <@${targetDiscordUser.id}> para um **duelo de estudos de 7 dias**!\n\nQuem revisar mais tópicos vence! 🏆`
        : `<@${interaction.user.id}> is challenging <@${targetDiscordUser.id}> for a **7-day study duel**!\n\nWhoever reviews more topics wins! 🏆`,
    )
    .addFields([
      { name: "⚔️ " + (lang === "pt" ? "Desafiante" : "Challenger"), value: `<@${interaction.user.id}>`, inline: true },
      { name: "🛡️ " + (lang === "pt" ? "Desafiado" : "Challenged"), value: `<@${targetDiscordUser.id}>`, inline: true },
      { name: "⏱️ " + (lang === "pt" ? "Duração" : "Duration"), value: "7 " + (lang === "pt" ? "dias" : "days"), inline: true },
    ])
    .setFooter({
      text: lang === "pt"
        ? `${targetDiscordUser.username}, você tem 10 minutos para aceitar!`
        : `${targetDiscordUser.username}, you have 10 minutes to accept!`,
    })
    .setTimestamp();

  const acceptBtn = new ButtonBuilder()
    .setCustomId("challenge_accept")
    .setLabel(lang === "pt" ? "✅ Aceitar Desafio" : "✅ Accept Challenge")
    .setStyle(ButtonStyle.Success);

  const declineBtn = new ButtonBuilder()
    .setCustomId("challenge_decline")
    .setLabel(lang === "pt" ? "❌ Recusar" : "❌ Decline")
    .setStyle(ButtonStyle.Danger);

  const row = new ActionRowBuilder<ButtonBuilder>().addComponents(acceptBtn, declineBtn);

  // Post publicly in channel
  const msg = await interaction.reply({ embeds: [challengeEmbed], components: [row], fetchReply: true });

  // Create pending challenge in DB
  const [challenge] = await db
    .insert(challengesTable)
    .values({
      guildId,
      challengerId: user.id,
      challengedId: targetUser.id,
      challengerDiscordId: interaction.user.id,
      challengedDiscordId: targetDiscordUser.id,
      challengerUsername: interaction.user.username,
      challengedUsername: targetDiscordUser.username,
      status: "pending",
      channelId: interaction.channelId,
      messageId: msg.id,
    })
    .returning();

  // Wait for acceptance (only target user can respond)
  try {
    const btn = await msg.awaitMessageComponent({
      componentType: ComponentType.Button,
      time: 600_000,
      filter: (i) => i.user.id === targetDiscordUser.id || i.user.id === interaction.user.id,
    });

    // Only target can accept
    if (btn.user.id !== targetDiscordUser.id) {
      await btn.reply({
        content: lang === "pt" ? "❌ Só o desafiado pode responder!" : "❌ Only the challenged user can respond!",
        ephemeral: true,
      });
      return;
    }

    if (btn.customId === "challenge_decline") {
      await db.update(challengesTable).set({ status: "declined" }).where(eq(challengesTable.id, challenge.id));

      const declinedEmbed = new EmbedBuilder()
        .setColor(Colors.error)
        .setTitle(lang === "pt" ? "❌ Desafio Recusado" : "❌ Challenge Declined")
        .setDescription(
          lang === "pt"
            ? `**${targetDiscordUser.username}** recusou o desafio.`
            : `**${targetDiscordUser.username}** declined the challenge.`,
        );

      await btn.update({ embeds: [declinedEmbed], components: [] });
      return;
    }

    // Accepted!
    const startAt = new Date();
    const endAt = new Date();
    endAt.setDate(endAt.getDate() + 7);

    await db
      .update(challengesTable)
      .set({ status: "active", startAt, endAt })
      .where(eq(challengesTable.id, challenge.id));

    const acceptedEmbed = new EmbedBuilder()
      .setColor(Colors.success)
      .setTitle(lang === "pt" ? "⚔️ Desafio Aceito! Que comecem os estudos!" : "⚔️ Challenge Accepted! Let the studying begin!")
      .setDescription(
        lang === "pt"
          ? `<@${interaction.user.id}> vs <@${targetDiscordUser.id}> — **7 dias** de duelo!\n\nAmbos os jogadores precisam usar \`/revisar\` ou \`/estudar\` para marcar pontos.\n\n🏁 **Fim:** ${endAt.toLocaleDateString("pt-BR")}`
          : `<@${interaction.user.id}> vs <@${targetDiscordUser.id}> — **7 days** duel!\n\nBoth players need to use \`/revisar\` or \`/estudar\` to score points.\n\n🏁 **End:** ${endAt.toLocaleDateString("en-US")}`,
      )
      .addFields([
        { name: `⚔️ ${interaction.user.username}`, value: "**0** " + (lang === "pt" ? "revisões" : "reviews"), inline: true },
        { name: "🆚", value: "⚡", inline: true },
        { name: `🛡️ ${targetDiscordUser.username}`, value: "**0** " + (lang === "pt" ? "revisões" : "reviews"), inline: true },
      ])
      .setTimestamp();

    await btn.update({ embeds: [acceptedEmbed], components: [] });
  } catch {
    // Timeout
    await db.update(challengesTable).set({ status: "declined" }).where(eq(challengesTable.id, challenge.id));

    const timeoutEmbed = new EmbedBuilder()
      .setColor(Colors.error)
      .setTitle(lang === "pt" ? "⏰ Desafio Expirado" : "⏰ Challenge Expired")
      .setDescription(
        lang === "pt"
          ? `**${targetDiscordUser.username}** não respondeu a tempo.`
          : `**${targetDiscordUser.username}** didn't respond in time.`,
      );

    await interaction.editReply({ embeds: [timeoutEmbed], components: [] });
  }
}
