import { getEnv } from "./config/env.js";
import { createApp } from "./app.js";
import { closePool } from "./database/pool.js";

const env = getEnv();
const app = createApp();

const server = app.listen(env.port, () => {
  console.log(
    `Portfolio CMS API listening on port ${env.port} (${env.nodeEnv})`
  );
});

async function shutdown(signal) {
  console.log(`Received ${signal}. Shutting down gracefully...`);
  server.close(async () => {
    await closePool();
    process.exit(0);
  });
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
