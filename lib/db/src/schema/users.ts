import { pgTable, text, integer, timestamp, boolean } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const usersTable = pgTable("users", {
  id: text("id").primaryKey(),
  discordId: text("discord_id").notNull().unique(),
  username: text("username").notNull(),
  language: text("language").notNull().default("pt"),
  timezone: text("timezone").notNull().default("America/Sao_Paulo"),
  dailyGoal: integer("daily_goal").notNull().default(10),
  streak: integer("streak").notNull().default(0),
  longestStreak: integer("longest_streak").notNull().default(0),
  lastStudiedAt: timestamp("last_studied_at", { withTimezone: true }),
  totalReviewed: integer("total_reviewed").notNull().default(0),
  totalCorrect: integer("total_correct").notNull().default(0),
  dmReminders: boolean("dm_reminders").notNull().default(true),
  pauseUntil: timestamp("pause_until", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const insertUserSchema = createInsertSchema(usersTable).omit({ createdAt: true, updatedAt: true });
export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof usersTable.$inferSelect;
