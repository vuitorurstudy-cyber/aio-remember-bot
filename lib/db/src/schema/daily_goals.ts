import { pgTable, text, serial, timestamp, integer, date } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const dailyGoalsTable = pgTable("daily_goals", {
  id: serial("id").primaryKey(),
  userId: text("user_id").notNull(),
  guildId: text("guild_id").notNull(),
  date: date("date").notNull(),
  goal: integer("goal").notNull().default(10),
  completed: integer("completed").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertDailyGoalSchema = createInsertSchema(dailyGoalsTable).omit({ id: true, createdAt: true });
export type InsertDailyGoal = z.infer<typeof insertDailyGoalSchema>;
export type DailyGoal = typeof dailyGoalsTable.$inferSelect;
