import { getEnv } from "../config/env.js";
import { checkDatabaseHealth } from "../database/pool.js";
import { getSupabaseAdmin } from "../config/supabase.js";

export async function getHealth(_req, res) {
  const env = getEnv();
  const db = await checkDatabaseHealth();
  const storageConfigured = Boolean(getSupabaseAdmin());
  const emailConfigured = Boolean(env.resendApiKey && env.contactNotifyEmail);

  const statusCode = db.configured && !db.connected ? 503 : 200;

  res.status(statusCode).json({
    ok: statusCode === 200,
    service: "portfolio-cms-api",
    timestamp: new Date().toISOString(),
    database: db,
    storage: {
      configured: storageConfigured,
    },
    email: {
      configured: emailConfigured,
    },
  });
}
