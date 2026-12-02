import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { closePool, getPool } from "./pool.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const MIGRATIONS_DIR = path.resolve(__dirname, "../migrations");

export async function runMigrations() {
  const pool = getPool();

  await pool.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      id SERIAL PRIMARY KEY,
      filename VARCHAR(255) NOT NULL UNIQUE,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  const entries = await fs.readdir(MIGRATIONS_DIR);
  const sqlFiles = entries.filter((file) => file.endsWith(".sql")).sort();

  const { rows: appliedRows } = await pool.query(
    "SELECT filename FROM schema_migrations"
  );
  const appliedSet = new Set(appliedRows.map((row) => row.filename));

  const appliedNow = [];

  for (const filename of sqlFiles) {
    if (appliedSet.has(filename)) continue;

    const fullPath = path.join(MIGRATIONS_DIR, filename);
    const sql = await fs.readFile(fullPath, "utf8");

    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      await client.query(sql);
      await client.query(
        "INSERT INTO schema_migrations (filename) VALUES ($1)",
        [filename]
      );
      await client.query("COMMIT");
      appliedNow.push(filename);
    } catch (err) {
      await client.query("ROLLBACK");
      throw new Error(`Migration failed in ${filename}: ${err.message}`);
    } finally {
      client.release();
    }
  }

  return appliedNow;
}

const isDirectRun =
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectRun) {
  runMigrations()
    .then((applied) => {
      if (applied.length === 0) {
        console.log("Database schema is already up to date.");
      } else {
        console.log("Applied migrations:", applied.join(", "));
      }
    })
    .catch((err) => {
      console.error("Migration error:", err.message);
      process.exitCode = 1;
    })
    .finally(() => closePool());
}
