import { readFile, readdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { getMigrations } from "better-auth/db/migration";
import { auth } from "../auth.js";
import { pool } from "../db.js";

const migrationsDir = fileURLToPath(new URL("../../../../db/migrations", import.meta.url));

try {
  const migration = await getMigrations(auth.options);
  await migration.runMigrations();
  const files = (await readdir(migrationsDir)).filter((name) => name.endsWith(".sql")).sort();
  for (const file of files) {
    await pool.query(await readFile(`${migrationsDir}/${file}`, "utf8"));
    process.stdout.write(`Migration applied: ${file}\n`);
  }
} catch {
  process.stderr.write("Migration failed\n");
  process.exitCode = 1;
} finally {
  await pool.end();
}
