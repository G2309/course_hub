import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { pool } from "../db.js";

const seedPath = fileURLToPath(
  new URL("../../../../db/seed.sql", import.meta.url),
);

try {
  const sql = await readFile(seedPath, "utf8");
  await pool.query(sql);
  process.stdout.write("Datos de prueba aplicados\n");
} catch {
  process.stderr.write("No se pudieron aplicar los datos de prueba\n");
  process.exitCode = 1;
} finally {
  await pool.end();
}
