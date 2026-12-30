import { access, readdir } from "node:fs/promises";
import { constants } from "node:fs";
import { resolve } from "node:path";

const root = process.cwd();
const requiredFiles = [
  "package.json",
  ".env.example",
  ".github/workflows/ci.yml",
  ".github/workflows/android.yml",
  "capacitor.config.ts",
  "workers/game-runtime/index.mjs",
  "workers/lib/ai-provider.mjs",
  "workers/lib/plan-entitlements.mjs",
  "src/app/api/ai/generate/route.ts",
  "src/app/api/ai/edit/route.ts",
  "src/app/api/ai/file-assist/route.ts",
  "docs/STAGE_42_SUPABASE_RLS_AUDIT.md",
  "docs/STAGE_49_ANDROID_APP_INTEGRATION_TESTING.md",
];

async function exists(path) {
  try { await access(resolve(root, path), constants.R_OK); return true; }
  catch { return false; }
}

const failures = [];
for (const path of requiredFiles) {
  if (await exists(path)) console.log(`PASS required file: ${path}`);
  else { console.error(`FAIL missing required file: ${path}`); failures.push(path); }
}

const pkg = JSON.parse(await (await import("node:fs/promises")).readFile(resolve(root, "package.json"), "utf8"));
for (const command of ["lint", "typecheck", "test", "build"]) {
  if (typeof pkg.scripts?.[command] === "string") console.log(`PASS npm script: ${command}`);
  else { console.error(`FAIL missing npm script: ${command}`); failures.push(`npm run ${command}`); }
}

const migrationDir = resolve(root, "database/migrations");
const migrationFiles = (await readdir(migrationDir)).filter((name) => /^\d{4}_.+\.sql$/.test(name));
const expected = Array.from({ length: 18 }, (_, index) => String(index + 1).padStart(4, "0"));
const present = new Set(migrationFiles.map((name) => name.slice(0, 4)));
for (const version of expected) {
  if (present.has(version)) console.log(`PASS migration file: ${version}`);
  else { console.error(`FAIL missing migration file: ${version}`); failures.push(`migration ${version}`); }
}

if (failures.length) {
  console.error(`\nRelease repository gate failed: ${failures.length} missing requirement(s).`);
  process.exitCode = 1;
} else {
  console.log("\nPASS repository structure checks completed.");
  console.log("NOTICE: this is not a production certification; external service and device checks remain manual.");
}
