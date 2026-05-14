import {
  SlashCommandBuilder,
  ChatInputCommandInteraction,
} from "discord.js";
import { getOrCreateUser, updateUser } from "../lib/db-helpers.js";
import { t } from "../i18n/index.js";
import { successEmbed } from "../lib/embeds.js";

export const data = new SlashCommandBuilder()
  .setName("idioma")
  .setDescription("Trocar idioma do bot / Change bot language")
  .addStringOption((opt) =>
    opt
      .setName("lang")
      .setDescription("Idioma / Language")
      .setRequired(true)
      .addChoices(
        { name: "🇧🇷 Português (pt-BR)", value: "pt" },
        { name: "🇺🇸 English (en-US)", value: "en" },
      ),
  );

export async function execute(interaction: ChatInputCommandInteraction) {
  const user = await getOrCreateUser(interaction.user.id, interaction.user.username);
  const newLang = interaction.options.getString("lang", true) as "pt" | "en";

  await updateUser(interaction.user.id, { language: newLang });

  const tr = t(newLang);
  const langName = newLang === "pt" ? "Português (pt-BR)" : "English (en-US)";

  await interaction.reply({
    embeds: [successEmbed(tr.languageChanged(langName))],
    ephemeral: true,
  });
}
