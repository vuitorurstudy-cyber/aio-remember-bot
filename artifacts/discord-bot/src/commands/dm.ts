import { SlashCommandBuilder, ChatInputCommandInteraction } from "discord.js";
import { getOrCreateUser, updateUser } from "../lib/db-helpers.js";
import { t } from "../i18n/index.js";
import { successEmbed } from "../lib/embeds.js";

export const data = new SlashCommandBuilder()
  .setName("dm")
  .setDescription("Ativar/desativar lembretes por DM / Toggle DM reminders")
  .addBooleanOption((opt) =>
    opt
      .setName("ativar")
      .setDescription("Ativar ou desativar / Enable or disable")
      .setRequired(true),
  );

export async function execute(interaction: ChatInputCommandInteraction) {
  const user = await getOrCreateUser(interaction.user.id, interaction.user.username);
  const lang = user.language as "pt" | "en";
  const tr = t(lang);
  const enable = interaction.options.getBoolean("ativar", true);

  await updateUser(interaction.user.id, { dmReminders: enable });

  const msg = enable ? tr.dmEnabled : tr.dmDisabled;
  await interaction.reply({ embeds: [successEmbed(msg)], ephemeral: true });
}
