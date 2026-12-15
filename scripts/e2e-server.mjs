// Starts the built app for the Playwright tests on a brand-new, empty PGlite database
// in a temporary folder, so the tests never touch the real data in .data/.
// Used by playwright.config.ts (run `npm run e2e`, which builds first).
import { spawn, spawnSync } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const dir = mkdtempSync(join(tmpdir(), "allons-y-e2e-"));
const env = { ...process.env, PGLITE_DIR: dir, COOKIE_SECURE: "false", NEXT_TELEMETRY_DISABLED: "1" };
// Empty, not deleted: `next start` reads .env.local itself and only skips variables that are
// already set, so a deleted DATABASE_URL would come back from there (e.g. a real Neon URL).
// Empty means "use PGlite" for both the app and the migrate script.
env.DATABASE_URL = "";

const migrated = spawnSync(process.execPath, ["scripts/migrate.mjs"], { env, stdio: "inherit" });
if (migrated.status !== 0) process.exit(migrated.status ?? 1);

const port = process.env.E2E_PORT || "3100";
const server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", port, "-H", "127.0.0.1"], {
  env,
  stdio: "inherit",
});
for (const sig of ["SIGINT", "SIGTERM"]) process.on(sig, () => server.kill(sig));
server.on("exit", (code) => process.exit(code ?? 0));
