import { Events, Interaction } from "discord.js";
import { logger } from "../lib/logger.js";

export const name = Events.InteractionCreate;
export const once = false;

// Commands are injected from index.ts
type CommandModule = { data: { toJSON: () => object }; execute: (interaction: any) => Promise<void> };

let commandsMap: Map<string, CommandModule>;

export function setCommands(map: Map<string, CommandModule>) {
  commandsMap = map;
}

export async function execute(interaction: Interaction) {
  if (!interaction.isChatInputCommand()) return;

  const command = commandsMap?.get(interaction.commandName);

  if (!command) {
    logger.warn({ commandName: interaction.commandName }, "Unknown command");
    await interaction.reply({
      content: "❌ Comando não reconhecido.",
      ephemeral: true,
    });
    return;
  }

  try {
    await command.execute(interaction);
  } catch (err) {
    logger.error({ err, commandName: interaction.commandName }, "Error executing command");

    const errorMsg = { content: "❌ Ocorreu um erro ao executar este comando.", ephemeral: true };

    if (interaction.replied || interaction.deferred) {
      await interaction.followUp(errorMsg).catch(() => {});
    } else {
      await interaction.reply(errorMsg).catch(() => {});
    }
  }
}
