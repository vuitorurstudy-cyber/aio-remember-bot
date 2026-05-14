import { pt } from "./pt";
import { en } from "./en";
import type { Translations } from "./pt";

export type Language = "pt" | "en";

export const translations: Record<Language, Translations> = { pt, en };

export function t(lang: Language = "pt"): Translations {
  return translations[lang] ?? translations.pt;
}

export function formatDate(date: Date, lang: Language): string {
  return date.toLocaleDateString(lang === "pt" ? "pt-BR" : "en-US", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

export { type Translations };
