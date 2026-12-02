import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { getMigrations } from "better-auth/db/migration";
import { auth } from "../auth.js";
import { pool } from "../db.js";

const appMigrationPath = fileURLToPath(
  new URL("../../../../db/migrations/0001_app.sql", import.meta.url),
);

try {
  const migration = await getMigrations(auth.options);
  await migration.runMigrations();
  const sql = await readFile(appMigrationPath, "utf8");
  await pool.query(sql);
  process.stdout.write("Migrations applied\n");
} catch {
  process.stderr.write("Migration failed\n");
  process.exitCode = 1;
} finally {
  await pool.end();
}
