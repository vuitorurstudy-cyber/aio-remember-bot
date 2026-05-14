import { pgTable, text, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const serverSettingsTable = pgTable("server_settings", {
  guildId: text("guild_id").primaryKey(),
  // Category where subject channels are created
  categoryId: text("category_id"),
  // Channel for review notifications/reminders
  reviewChannelId: text("review_channel_id"),
  // Role to ping on review reminders (optional)
  reminderRoleId: text("reminder_role_id"),
  // Server default language
  language: text("language").notNull().default("pt"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const insertServerSettingsSchema = createInsertSchema(serverSettingsTable).omit({ updatedAt: true });
export type InsertServerSettings = z.infer<typeof insertServerSettingsSchema>;
export type ServerSettings = typeof serverSettingsTable.$inferSelect;
