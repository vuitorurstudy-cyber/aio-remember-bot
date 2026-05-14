# AIO Remember

Bot Discord de revisão espaçada com algoritmo SM-2 (estilo Anki), organizando lições por matérias e tópicos com agendamento automático de revisões.

## Run & Operate

- `pnpm --filter @workspace/discord-bot run dev` — rodar o bot Discord (modo dev, hot-reload)
- `pnpm --filter @workspace/discord-bot run deploy-commands` — registrar/atualizar os slash commands no Discord (rodar após adicionar comandos novos)
- `pnpm --filter @workspace/api-server run dev` — rodar o API server (porta 5000)
- `pnpm run typecheck` — typecheck completo em todos os pacotes
- `pnpm run build` — typecheck + build de todos os pacotes
- `pnpm --filter @workspace/db run push` — aplicar mudanças no schema do banco (dev only)
- Required env: `DATABASE_URL` — Postgres connection string
- Required secret: `DISCORD_BOT_TOKEN` — token do bot no Discord Developer Portal

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- Bot: discord.js v14
- API: Express 5
- DB: PostgreSQL + Drizzle ORM
- Algoritmo: SM-2 (spaced repetition, estilo Anki)
- Validação: Zod (`zod/v4`), `drizzle-zod`
- Build: esbuild (CJS bundle)

## Where things live

- `artifacts/discord-bot/src/` — código principal do bot
  - `commands/` — todos os slash commands (materia, topico, revisar, estudar, stats, ranking, meta, idioma, dm, ajuda)
  - `events/` — handlers de eventos Discord (ready, interactionCreate)
  - `lib/` — helpers (sm2.ts, db-helpers.ts, embeds.ts, logger.ts, scheduler.ts)
  - `i18n/` — traduções pt-BR e en-US
- `lib/db/src/schema/` — schema do banco (users, subjects, topics, reviews, daily_goals)
- `artifacts/api-server/` — API Express (healthcheck, extensível)

## Architecture decisions

- SM-2 puro: easy=5, ok=3, hard=1 no mapa de qualidade. Factor mínimo 1.3 para evitar intervalos infinitesimais.
- Lembretes via DM rodam a cada 30min via scheduler interno (sem cron externo).
- Relatório semanal dispara todo domingo às 20h via setInterval de 1h com verificação de hora/dia.
- Slash commands globais (não por guild) — propagação pode levar até 1h na primeira vez.
- i18n simples: objeto de tradução tipado, sem biblioteca externa, suporte pt/en por usuário.

## Product

- `/materia criar/listar/excluir` — organizar matérias
- `/topico criar/listar/excluir` — organizar tópicos dentro de matérias
- `/revisar` — ver e fazer revisões pendentes uma por uma
- `/estudar` — sessão completa de estudo com barra de progresso
- `/stats` — estatísticas pessoais (streak, precisão, progresso)
- `/ranking` — leaderboard do servidor
- `/meta` — definir meta diária de revisões
- `/idioma` — trocar idioma (pt-BR / en-US)
- `/dm` — ativar/desativar lembretes por DM
- `/ajuda` — explicação do SM-2 e todos os comandos

## User preferences

- Idioma: suporte a pt-BR e en-US com troca por comando
- Algoritmo SM-2 (estilo Anki) para cálculo de intervalos
- Sistema de streak, estatísticas, ranking e metas diárias

## Gotchas

- Sempre rodar `deploy-commands` após adicionar/modificar slash commands
- Slash commands globais: primeira propagação leva até 1h
- O bot precisa de `SERVER MEMBERS INTENT` e `MESSAGE CONTENT INTENT` ativados no Discord Developer Portal
- Para adicionar o bot a um servidor: https://discord.com/api/oauth2/authorize?client_id=SEU_APP_ID&permissions=2147483648&scope=bot%20applications.commands

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
- SM-2 algorithm: `artifacts/discord-bot/src/lib/sm2.ts`
- DB schema: `lib/db/src/schema/`
- i18n: `artifacts/discord-bot/src/i18n/`
