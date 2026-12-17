// Abre o Prisma Studio (visualizador do banco) em http://localhost:5555.
// O Studio do Prisma 7 só aceita o SQLite com caminho absoluto no formato file://,
// então este atalho monta esse caminho a partir do DATABASE_URL do .env.
import "dotenv/config";
import { spawn } from "node:child_process";
import { resolve } from "node:path";

const url = process.env.DATABASE_URL ?? "file:./prisma/dev.db";
let studioUrl = url;
if (url.startsWith("file:") && !url.startsWith("file://")) {
  const abs = resolve(url.slice("file:".length)).replace(/\\/g, "/");
  studioUrl = `file://${abs.startsWith("/") ? "" : "/"}${abs}`;
}
const args = ["prisma", "studio", "--url", studioUrl, ...process.argv.slice(2)];
spawn("npx", args, { stdio: "inherit", shell: process.platform === "win32" }).on("exit", (c) => process.exit(c ?? 0));
