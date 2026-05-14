// SM-2 Spaced Repetition Algorithm
// Based on the algorithm used by Anki
// Rating: 0 = hard, 3 = ok, 5 = easy

export type Rating = "hard" | "ok" | "easy";

export interface SM2Result {
  easeFactor: number;
  interval: number;
  repetitions: number;
  nextReviewAt: Date;
}

const RATING_MAP: Record<Rating, number> = {
  hard: 1,
  ok: 3,
  easy: 5,
};

export function calculateSM2(
  rating: Rating,
  easeFactor: number,
  interval: number,
  repetitions: number,
): SM2Result {
  const q = RATING_MAP[rating];

  let newEaseFactor = easeFactor + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02));
  if (newEaseFactor < 1.3) newEaseFactor = 1.3;

  let newInterval: number;
  let newRepetitions: number;

  if (q < 3) {
    // Hard — reset
    newRepetitions = 0;
    newInterval = 1;
  } else {
    newRepetitions = repetitions + 1;
    if (newRepetitions === 1) {
      newInterval = 1;
    } else if (newRepetitions === 2) {
      newInterval = 6;
    } else {
      newInterval = Math.round(interval * newEaseFactor);
    }
  }

  const nextReviewAt = new Date();
  nextReviewAt.setDate(nextReviewAt.getDate() + newInterval);
  nextReviewAt.setHours(9, 0, 0, 0); // Schedule for 9am

  return {
    easeFactor: Math.round(newEaseFactor * 100) / 100,
    interval: newInterval,
    repetitions: newRepetitions,
    nextReviewAt,
  };
}

export function getDaysUntilReview(nextReviewAt: Date): number {
  const now = new Date();
  const diff = nextReviewAt.getTime() - now.getTime();
  return Math.ceil(diff / (1000 * 60 * 60 * 24));
}

export function isDueForReview(nextReviewAt: Date): boolean {
  return new Date() >= nextReviewAt;
}

export function formatInterval(days: number, lang: "pt" | "en"): string {
  if (lang === "pt") {
    if (days === 1) return "amanhã";
    if (days < 7) return `em ${days} dias`;
    if (days < 30) return `em ${Math.round(days / 7)} semana(s)`;
    return `em ${Math.round(days / 30)} mês(es)`;
  } else {
    if (days === 1) return "tomorrow";
    if (days < 7) return `in ${days} days`;
    if (days < 30) return `in ${Math.round(days / 7)} week(s)`;
    return `in ${Math.round(days / 30)} month(s)`;
  }
}
