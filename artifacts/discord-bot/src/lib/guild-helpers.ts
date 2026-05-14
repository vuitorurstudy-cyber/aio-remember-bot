import {
  Guild,
  ChannelType,
  OverwriteType,
  PermissionFlagsBits,
  TextChannel,
  CategoryChannel,
  ThreadChannel,
  EmbedBuilder,
  Colors as DjsColors,
} from "discord.js";
import { db, serverSettingsTable, subjectsTable, topicsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { logger } from "./logger.js";
import { Colors } from "./embeds.js";

// ── Server Settings ────────────────────────────────────────────────────────

export async function getServerSettings(guildId: string) {
  const [settings] = await db
    .select()
    .from(serverSettingsTable)
    .where(eq(serverSettingsTable.guildId, guildId));
  return settings ?? null;
}

export async function upsertServerSettings(
  guildId: string,
  data: Partial<Omit<typeof serverSettingsTable.$inferInsert, "guildId">>,
) {
  const [settings] = await db
    .insert(serverSettingsTable)
    .values({ guildId, ...data })
    .onConflictDoUpdate({ target: serverSettingsTable.guildId, set: data })
    .returning();
  return settings;
}

// ── Channel Creation ───────────────────────────────────────────────────────

export async function createSubjectChannel(
  guild: Guild,
  subjectName: string,
  subjectEmoji: string,
  categoryId: string | null | undefined,
  userId: string,
) {
  try {
    const channelName = subjectName
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9\s-]/g, "")
      .trim()
      .replace(/\s+/g, "-");

    const channel = await guild.channels.create({
      name: `${subjectEmoji}-${channelName}`,
      type: ChannelType.GuildText,
      parent: categoryId ?? undefined,
      topic: `📚 Matéria: ${subjectName} | AIO Remember`,
      permissionOverwrites: [],
    });

    return channel;
  } catch (err) {
    logger.error({ err }, "Failed to create subject channel");
    return null;
  }
}

export async function sendSubjectWelcomeMessage(
  channel: TextChannel,
  subjectName: string,
  subjectEmoji: string,
  username: string,
  lang: "pt" | "en",
) {
  const embed = new EmbedBuilder()
    .setColor(Colors.primary)
    .setTitle(`${subjectEmoji} ${subjectName}`)
    .setDescription(
      lang === "pt"
        ? `📌 Este canal é dedicado à matéria **${subjectName}**.\n\nCada tópico que você criar aqui vai abrir uma **thread** neste canal para você registrar seu conteúdo de estudo.\n\nUse \`/topico criar\` para adicionar o primeiro tópico!`
        : `📌 This channel is dedicated to the subject **${subjectName}**.\n\nEach topic you create here will open a **thread** in this channel for you to record your study content.\n\nUse \`/topico criar\` to add the first topic!`,
    )
    .addFields([
      {
        name: lang === "pt" ? "🎯 Como usar" : "🎯 How to use",
        value:
          lang === "pt"
            ? "1. `/topico criar` — adicionar tópicos\n2. `/revisar` — fazer revisões pendentes\n3. `/stats` — ver seu progresso"
            : "1. `/topico criar` — add topics\n2. `/revisar` — do pending reviews\n3. `/stats` — view your progress",
      },
    ])
    .setFooter({ text: `AIO Remember • Criado por ${username}` })
    .setTimestamp();

  return channel.send({ embeds: [embed] });
}

export async function createTopicThread(
  channel: TextChannel,
  topicTitle: string,
  notes: string | null | undefined,
  username: string,
  lang: "pt" | "en",
) {
  try {
    const thread = await channel.threads.create({
      name: topicTitle,
      autoArchiveDuration: 10080, // 7 days
      reason: `Tópico criado por ${username}`,
    });

    // Send initial message in thread
    const embed = new EmbedBuilder()
      .setColor(Colors.info)
      .setTitle(`📝 ${topicTitle}`)
      .setDescription(
        notes
          ? notes
          : lang === "pt"
          ? "*Nenhuma anotação ainda. Edite esta mensagem ou envie suas notas aqui!*"
          : "*No notes yet. Edit this message or send your notes here!*",
      )
      .addFields([
        {
          name: lang === "pt" ? "📅 Primeira revisão" : "📅 First review",
          value: lang === "pt" ? "**Hoje** — use `/revisar` para começar!" : "**Today** — use `/revisar` to start!",
          inline: true,
        },
        {
          name: lang === "pt" ? "🧠 Algoritmo" : "🧠 Algorithm",
          value: "SM-2",
          inline: true,
        },
      ])
      .setFooter({
        text: lang === "pt"
          ? "💡 Use esta thread para guardar anotações, links e materiais do tópico"
          : "💡 Use this thread to save notes, links and materials for this topic",
      })
      .setTimestamp();

    const msg = await thread.send({ embeds: [embed] });
    return { thread, messageId: msg.id };
  } catch (err) {
    logger.error({ err }, "Failed to create topic thread");
    return null;
  }
}

export async function updateSubjectChannelId(subjectId: number, channelId: string) {
  await db
    .update(subjectsTable)
    .set({ discordChannelId: channelId })
    .where(eq(subjectsTable.id, subjectId));
}

export async function updateTopicThreadId(topicId: number, threadId: string, messageId: string) {
  await db
    .update(topicsTable)
    .set({ discordThreadId: threadId, discordMessageId: messageId })
    .where(eq(topicsTable.id, topicId));
}
