import * as esbuild from "esbuild";

await esbuild.build({
  entryPoints: ["src/index.ts"],
  bundle: true,
  platform: "node",
  target: "node22",
  format: "esm",
  outfile: "dist/index.mjs",
  sourcemap: true,
  external: [
    "drizzle-orm",
    "pg",
    "discord.js",
    "pino",
    "pino-pretty",
    "zod",
  ],
});

console.log("Build complete");
