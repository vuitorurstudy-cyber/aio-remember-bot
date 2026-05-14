import { pgTable, text, serial, timestamp, integer } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const challengesTable = pgTable("challenges", {
  id: serial("id").primaryKey(),
  guildId: text("guild_id").notNull(),
  challengerId: text("challenger_id").notNull(),
  challengedId: text("challenged_id").notNull(),
  challengerDiscordId: text("challenger_discord_id").notNull(),
  challengedDiscordId: text("challenged_discord_id").notNull(),
  challengerUsername: text("challenger_username").notNull(),
  challengedUsername: text("challenged_username").notNull(),
  challengerCount: integer("challenger_count").notNull().default(0),
  challengedCount: integer("challenged_count").notNull().default(0),
  status: text("status").notNull().default("pending"), // pending | active | completed | declined
  channelId: text("channel_id"),
  messageId: text("message_id"),
  startAt: timestamp("start_at", { withTimezone: true }),
  endAt: timestamp("end_at", { withTimezone: true }),
  winnerId: text("winner_id"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertChallengeSchema = createInsertSchema(challengesTable).omit({ id: true, createdAt: true });
export type InsertChallenge = z.infer<typeof insertChallengeSchema>;
export type Challenge = typeof challengesTable.$inferSelect;
