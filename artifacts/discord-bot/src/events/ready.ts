import { Client, Events, ActivityType } from "discord.js";
import { logger } from "../lib/logger.js";
import { startScheduler } from "../lib/scheduler.js";

export const name = Events.ClientReady;
export const once = true;

export async function execute(client: Client) {
  logger.info({ tag: client.user?.tag }, "AIO Remember bot is online!");

  client.user?.setPresence({
    activities: [
      {
        name: "revisões espaçadas 📚",
        type: ActivityType.Watching,
      },
    ],
    status: "online",
  });

  startScheduler(client);
}
