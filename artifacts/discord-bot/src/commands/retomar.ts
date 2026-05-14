import { SlashCommandBuilder, ChatInputCommandInteraction, EmbedBuilder } from "discord.js";
import { getOrCreateUser, updateUser } from "../lib/db-helpers.js";
import { successEmbed, infoEmbed, Colors } from "../lib/embeds.js";

export const data = new SlashCommandBuilder()
  .setName("retomar")
  .setDescription("Retomar lembretes (cancelar pausa) / Resume reminders (cancel pause)");

export async function execute(interaction: ChatInputCommandInteraction) {
  const user = await getOrCreateUser(interaction.user.id, interaction.user.username);
  const lang = user.language as "pt" | "en";

  if (!user.pauseUntil || new Date() >= user.pauseUntil) {
    await interaction.reply({
      embeds: [
        new EmbedBuilder()
          .setColor(Colors.info)
          .setTitle(lang === "pt" ? "▶️ Seus lembretes já estão ativos!" : "▶️ Your reminders are already active!")
          .setDescription(lang === "pt" ? "Você não tem nenhuma pausa ativa no momento." : "You don't have any active pause right now."),
      ],
      ephemeral: true,
    });
    return;
  }

  await updateUser(interaction.user.id, { pauseUntil: null });

  await interaction.reply({
    embeds: [
      successEmbed(
        lang === "pt" ? "▶️ Lembretes retomados!" : "▶️ Reminders resumed!",
        lang === "pt"
          ? "Você voltará a receber lembretes normalmente. Confira suas revisões pendentes com `/revisar`!"
          : "You will receive reminders normally again. Check your pending reviews with `/revisar`!",
      ),
    ],
    ephemeral: true,
  });
}
