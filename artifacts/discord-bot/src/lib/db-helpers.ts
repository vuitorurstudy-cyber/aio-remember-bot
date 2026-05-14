import { db, usersTable, subjectsTable, topicsTable, reviewsTable, dailyGoalsTable } from "@workspace/db";
import { eq, and, lte, sql, desc, asc } from "drizzle-orm";
import type { Language } from "../i18n/index.js";

// ── Users ──────────────────────────────────────────────────────────────────

export async function getOrCreateUser(discordId: string, username: string) {
  let [user] = await db.select().from(usersTable).where(eq(usersTable.discordId, discordId));
  if (!user) {
    const id = `user_${discordId}`;
    [user] = await db.insert(usersTable).values({ id, discordId, username }).returning();
  }
  return user;
}

export async function getUserByDiscordId(discordId: string) {
  const [user] = await db.select().from(usersTable).where(eq(usersTable.discordId, discordId));
  return user ?? null;
}

export async function updateUser(discordId: string, data: Partial<typeof usersTable.$inferInsert>) {
  const [user] = await db.update(usersTable).set(data).where(eq(usersTable.discordId, discordId)).returning();
  return user;
}

export async function updateStreak(discordId: string) {
  const user = await getUserByDiscordId(discordId);
  if (!user) return null;

  const now = new Date();
  const lastStudied = user.lastStudiedAt;

  let newStreak = user.streak;
  let isNewDay = false;

  if (!lastStudied) {
    newStreak = 1;
    isNewDay = true;
  } else {
    const diffMs = now.getTime() - lastStudied.getTime();
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

    if (diffDays === 0) {
      // Same day, no streak change
    } else if (diffDays === 1) {
      newStreak = user.streak + 1;
      isNewDay = true;
    } else {
      // Streak broken
      newStreak = 1;
      isNewDay = true;
    }
  }

  const longestStreak = Math.max(user.longestStreak, newStreak);

  const updated = await db
    .update(usersTable)
    .set({ streak: newStreak, longestStreak, lastStudiedAt: now })
    .where(eq(usersTable.discordId, discordId))
    .returning();

  return { user: updated[0], isNewDay, streakBroken: isNewDay && newStreak === 1 && (user.streak ?? 0) > 1 };
}

// ── Subjects ───────────────────────────────────────────────────────────────

export async function getSubjects(guildId: string, userId: string) {
  return db
    .select()
    .from(subjectsTable)
    .where(and(eq(subjectsTable.guildId, guildId), eq(subjectsTable.userId, userId)))
    .orderBy(asc(subjectsTable.name));
}

export async function getSubjectById(id: number, userId: string) {
  const [subject] = await db
    .select()
    .from(subjectsTable)
    .where(and(eq(subjectsTable.id, id), eq(subjectsTable.userId, userId)));
  return subject ?? null;
}

export async function getSubjectByName(guildId: string, userId: string, name: string) {
  const [subject] = await db
    .select()
    .from(subjectsTable)
    .where(
      and(
        eq(subjectsTable.guildId, guildId),
        eq(subjectsTable.userId, userId),
        eq(sql`lower(${subjectsTable.name})`, name.toLowerCase()),
      ),
    );
  return subject ?? null;
}

export async function createSubject(guildId: string, userId: string, name: string, emoji = "📚") {
  const [subject] = await db
    .insert(subjectsTable)
    .values({ guildId, userId, name, emoji })
    .returning();
  return subject;
}

export async function deleteSubject(id: number, userId: string) {
  const [subject] = await db
    .delete(subjectsTable)
    .where(and(eq(subjectsTable.id, id), eq(subjectsTable.userId, userId)))
    .returning();
  return subject ?? null;
}

// ── Topics ─────────────────────────────────────────────────────────────────

export async function getTopics(subjectId: number, userId: string) {
  return db
    .select()
    .from(topicsTable)
    .where(and(eq(topicsTable.subjectId, subjectId), eq(topicsTable.userId, userId)))
    .orderBy(asc(topicsTable.nextReviewAt));
}

export async function getTopicById(id: number, userId: string) {
  const [topic] = await db
    .select()
    .from(topicsTable)
    .where(and(eq(topicsTable.id, id), eq(topicsTable.userId, userId)));
  return topic ?? null;
}

export async function getDueTopics(guildId: string, userId: string) {
  return db
    .select({ topic: topicsTable, subject: subjectsTable })
    .from(topicsTable)
    .innerJoin(subjectsTable, eq(topicsTable.subjectId, subjectsTable.id))
    .where(
      and(
        eq(topicsTable.guildId, guildId),
        eq(topicsTable.userId, userId),
        lte(topicsTable.nextReviewAt, new Date()),
      ),
    )
    .orderBy(asc(topicsTable.nextReviewAt));
}

export async function getAllDueTopicsForUser(discordId: string) {
  const user = await getUserByDiscordId(discordId);
  if (!user) return [];
  return db
    .select({ topic: topicsTable, subject: subjectsTable })
    .from(topicsTable)
    .innerJoin(subjectsTable, eq(topicsTable.subjectId, subjectsTable.id))
    .where(and(eq(topicsTable.userId, user.id), lte(topicsTable.nextReviewAt, new Date())))
    .orderBy(asc(topicsTable.nextReviewAt));
}

export async function createTopic(
  subjectId: number,
  guildId: string,
  userId: string,
  title: string,
  notes?: string,
) {
  const [topic] = await db
    .insert(topicsTable)
    .values({ subjectId, guildId, userId, title, notes })
    .returning();

  await db
    .update(subjectsTable)
    .set({ totalTopics: sql`${subjectsTable.totalTopics} + 1` })
    .where(eq(subjectsTable.id, subjectId));

  return topic;
}

export async function deleteTopic(id: number, userId: string) {
  const topic = await getTopicById(id, userId);
  if (!topic) return null;

  const [deleted] = await db
    .delete(topicsTable)
    .where(and(eq(topicsTable.id, id), eq(topicsTable.userId, userId)))
    .returning();

  if (deleted) {
    await db
      .update(subjectsTable)
      .set({ totalTopics: sql`GREATEST(${subjectsTable.totalTopics} - 1, 0)` })
      .where(eq(subjectsTable.id, topic.subjectId));
  }

  return deleted ?? null;
}

export async function updateTopicSM2(
  topicId: number,
  easeFactor: number,
  interval: number,
  repetitions: number,
  nextReviewAt: Date,
  rating: string,
) {
  const [topic] = await db
    .update(topicsTable)
    .set({
      easeFactor,
      interval,
      repetitions,
      nextReviewAt,
      lastReviewAt: new Date(),
      lastRating: rating,
      totalReviews: sql`${topicsTable.totalReviews} + 1`,
    })
    .where(eq(topicsTable.id, topicId))
    .returning();
  return topic;
}

// ── Reviews ────────────────────────────────────────────────────────────────

export async function recordReview(
  topicId: number,
  userId: string,
  guildId: string,
  rating: string,
  easeFactorBefore: number,
  easeFactorAfter: number,
  intervalBefore: number,
  intervalAfter: number,
  nextReviewAt: Date,
) {
  const [review] = await db
    .insert(reviewsTable)
    .values({
      topicId,
      userId,
      guildId,
      rating,
      easeFactorBefore,
      easeFactorAfter,
      intervalBefore,
      intervalAfter,
      nextReviewAt,
    })
    .returning();

  await db
    .update(usersTable)
    .set({
      totalReviewed: sql`${usersTable.totalReviewed} + 1`,
      totalCorrect: rating !== "hard"
        ? sql`${usersTable.totalCorrect} + 1`
        : usersTable.totalCorrect,
    })
    .where(eq(usersTable.id, userId));

  return review;
}

export async function getWeeklyStats(userId: string) {
  const weekAgo = new Date();
  weekAgo.setDate(weekAgo.getDate() - 7);

  return db
    .select()
    .from(reviewsTable)
    .where(and(eq(reviewsTable.userId, userId), sql`${reviewsTable.reviewedAt} >= ${weekAgo}`));
}

// ── Daily Goals ────────────────────────────────────────────────────────────

export async function getTodayGoal(userId: string, guildId: string) {
  const today = new Date().toISOString().split("T")[0];
  const [goal] = await db
    .select()
    .from(dailyGoalsTable)
    .where(
      and(
        eq(dailyGoalsTable.userId, userId),
        eq(dailyGoalsTable.guildId, guildId),
        eq(dailyGoalsTable.date, today!),
      ),
    );
  return goal ?? null;
}

export async function incrementDailyGoal(userId: string, guildId: string, userGoal: number) {
  const today = new Date().toISOString().split("T")[0];
  const existing = await getTodayGoal(userId, guildId);

  if (existing) {
    const [updated] = await db
      .update(dailyGoalsTable)
      .set({ completed: sql`${dailyGoalsTable.completed} + 1` })
      .where(eq(dailyGoalsTable.id, existing.id))
      .returning();
    return updated;
  } else {
    const [created] = await db
      .insert(dailyGoalsTable)
      .values({ userId, guildId, date: today!, goal: userGoal, completed: 1 })
      .returning();
    return created;
  }
}

// ── Leaderboard ────────────────────────────────────────────────────────────

export async function getLeaderboard(guildId: string, limit = 10) {
  const users = await db
    .select({
      user: usersTable,
      topicCount: sql<number>`count(distinct ${topicsTable.id})`,
    })
    .from(usersTable)
    .leftJoin(subjectsTable, and(eq(subjectsTable.userId, usersTable.id), eq(subjectsTable.guildId, guildId)))
    .leftJoin(topicsTable, eq(topicsTable.subjectId, subjectsTable.id))
    .groupBy(usersTable.id)
    .orderBy(desc(usersTable.totalReviewed))
    .limit(limit);

  return users;
}

export async function getUserStats(userId: string, guildId: string) {
  const subjectCount = await db
    .select({ count: sql<number>`count(*)` })
    .from(subjectsTable)
    .where(and(eq(subjectsTable.userId, userId), eq(subjectsTable.guildId, guildId)));

  const topicCount = await db
    .select({ count: sql<number>`count(*)` })
    .from(topicsTable)
    .where(and(eq(topicsTable.userId, userId), eq(topicsTable.guildId, guildId)));

  return {
    subjects: Number(subjectCount[0]?.count ?? 0),
    topics: Number(topicCount[0]?.count ?? 0),
  };
}

export { type Language };
