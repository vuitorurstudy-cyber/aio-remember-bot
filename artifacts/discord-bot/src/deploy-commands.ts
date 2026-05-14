import { REST, Routes } from "discord.js";
import { logger } from "./lib/logger.js";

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
if (!token) throw new Error("DISCORD_BOT_TOKEN is required");

const commands = [
  materiaCmd.data,
  topicoCmd.data,
  revisarCmd.data,
  estudarCmd.data,
  statsCmd.data,
  rankingCmd.data,
  metaCmd.data,
  idiomaCmd.data,
  dmCmd.data,
  ajudaCmd.data,
  settingsCmd.data,
  editarCmd.data,
  progressoCmd.data,
  cronogramaCmd.data,
  pausarCmd.data,
  retomarCmd.data,
  desafioCmd.data,
].map((cmd) => cmd.toJSON());

const rest = new REST().setToken(token);

async function deploy() {
  try {
    logger.info({ count: commands.length }, "Deploying slash commands globally...");

    // Get bot application ID
    const app = await rest.get(Routes.currentApplication()) as { id: string };
    const data = await rest.put(Routes.applicationCommands(app.id), { body: commands }) as unknown[];

    logger.info({ count: data.length }, "Successfully deployed slash commands!");
  } catch (err) {
    logger.error({ err }, "Failed to deploy commands");
    process.exit(1);
  }
}

deploy();
