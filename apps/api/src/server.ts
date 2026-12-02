import { buildApp } from "./app.js";
import { config } from "./config.js";
import { closePool } from "./db.js";

const app = await buildApp();
let shuttingDown = false;

async function shutdown(): Promise<void> {
  if (shuttingDown) {
    return;
  }
  shuttingDown = true;
  try {
    await app.close();
    await closePool();
    process.exit(0);
  } catch {
    process.exit(1);
  }
}

process.on("SIGINT", () => void shutdown());
process.on("SIGTERM", () => void shutdown());

try {
  await app.listen({ host: config.host, port: config.port });
} catch {
  await closePool();
  process.exit(1);
}
