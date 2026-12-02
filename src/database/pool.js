import pg from "pg";
import { assertDatabaseEnv, getEnv } from "../config/env.js";

const { Pool } = pg;

let poolInstance = null;

export function getPool() {
  if (poolInstance) return poolInstance;

  const env = getEnv();
  assertDatabaseEnv(env);

  poolInstance = new Pool({
    connectionString: env.databaseUrl,
    ssl: env.databaseSsl ? { rejectUnauthorized: false } : false,
    max: 10,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 10_000,
  });

  poolInstance.on("error", (err) => {
    console.error("Unexpected PostgreSQL pool error:", err.message);
  });

  return poolInstance;
}

export async function query(text, params = []) {
  return getPool().query(text, params);
}

export async function withTransaction(callback) {
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    const result = await callback(client);
    await client.query("COMMIT");
    return result;
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

export async function checkDatabaseHealth() {
  try {
    const env = getEnv();
    if (!env.databaseUrl) {
      return { connected: false, configured: false };
    }
    await query("SELECT 1");
    return { connected: true, configured: true };
  } catch (err) {
    return { connected: false, configured: true, error: err.message };
  }
}

export async function closePool() {
  if (poolInstance) {
    await poolInstance.end();
    poolInstance = null;
  }
}
