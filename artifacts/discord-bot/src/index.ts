import { Client, GatewayIntentBits, Collection } from "discord.js";
import { logger } from "./lib/logger.js";
import { setCommands } from "./events/interactionCreate.js";

// Commands
import * as materiaCmd from "./commands/materia.js";
import * as topicoCmd from "./commands/topico.js";
import * as revisarCmd from "./commands/revisar.js";
import * as estudarCmd from "./commands/estudar.js";
import * as statsCmd from "./commands/stats.js";
import * as rankingCmd from "./commands/ranking.js";
import * as metaCmd from "./commands/meta.js";
import * as idiomaCmd from "./commands/idioma.js";
import * as dmCmd from "./commands/dm.js";
import * as ajudaCmd from "./commands/ajuda.js";
import * as settingsCmd from "./commands/settings.js";
import * as editarCmd from "./commands/topico-editar.js";
import * as progressoCmd from "./commands/progresso.js";
import * as cronogramaCmd from "./commands/cronograma.js";
import * as pausarCmd from "./commands/pausar.js";
import * as retomarCmd from "./commands/retomar.js";
import * as desafioCmd from "./commands/desafio.js";

const token = process.env.DISCORD_BOT_TOKEN;
if (!token) {
  throw new Error("DISCORD_BOT_TOKEN environment variable is required");
}

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.DirectMessages,
  ],
});

type CommandModule = { data: { toJSON: () => object }; execute: (interaction: any) => Promise<void> };

// Build commands map
const commands = new Map<string, CommandModule>([
  ["materia", materiaCmd],
  ["topico", topicoCmd],
  ["revisar", revisarCmd],
  ["estudar", estudarCmd],
  ["stats", statsCmd],
  ["ranking", rankingCmd],
  ["meta", metaCmd],
  ["idioma", idiomaCmd],
  ["dm", dmCmd],
  ["ajuda", ajudaCmd],
  ["settings", settingsCmd],
  ["editar", editarCmd],
  ["progresso", progressoCmd],
  ["cronograma", cronogramaCmd],
  ["pausar", pausarCmd],
  ["retomar", retomarCmd],
  ["desafio", desafioCmd],
]);

setCommands(commands);

// Events
import { name as readyName, once as readyOnce, execute as readyExecute } from "./events/ready.js";
import { name as interactionName, once as interactionOnce, execute as interactionExecute } from "./events/interactionCreate.js";

client.on(readyName, (...args) => readyExecute(client));
client[interactionOnce ? "once" : "on"](interactionName, (...args) => interactionExecute(args[0] as any));

// Error handling
client.on("error", (err) => {
  logger.error({ err }, "Discord client error");
});

process.on("unhandledRejection", (err) => {
  logger.error({ err }, "Unhandled rejection");
});

process.on("SIGTERM", async () => {
  logger.info("Shutting down...");
  client.destroy();
  process.exit(0);
});

logger.info("Starting AIO Remember bot...");
client.login(token);
