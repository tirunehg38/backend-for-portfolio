import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const serverRoot = path.resolve(__dirname, "../..");

dotenv.config({ path: path.join(serverRoot, ".env") });

function parseBoolean(value, fallback = false) {
  if (value === undefined || value === null || value === "") return fallback;
  return String(value).toLowerCase() === "true" || value === "1";
}

function parsePort(value, fallback = 5000) {
  const num = Number(value);
  return Number.isInteger(num) && num > 0 && num < 65536 ? num : fallback;
}

export function getEnv() {
  const nodeEnv = process.env.NODE_ENV || "development";
  const isProd = nodeEnv === "production";

  return {
    nodeEnv,
    isProd,
    isTest: nodeEnv === "test",
    port: parsePort(process.env.PORT, 5000),
    frontendUrl: process.env.FRONTEND_URL || "http://localhost:5173",
    trustProxy:
      process.env.TRUST_PROXY !== undefined && process.env.TRUST_PROXY !== ""
        ? Number(process.env.TRUST_PROXY)
        : isProd
          ? 1
          : 0,
    databaseUrl: process.env.DATABASE_URL || "",
    databaseSsl: parseBoolean(process.env.DATABASE_SSL, isProd),
    supabaseUrl: process.env.SUPABASE_URL || "",
    supabaseServiceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY || "",
    supabaseStorageBucket:
      process.env.SUPABASE_STORAGE_BUCKET || "portfolio-assets",
    jwtSecret: process.env.JWT_SECRET || "",
    jwtExpiresIn: process.env.JWT_EXPIRES_IN || "7d",
    cookieName: process.env.COOKIE_NAME || "portfolio_admin_session",
    cookieSameSite:
      process.env.COOKIE_SAME_SITE || (isProd ? "none" : "lax"),
    cookieSecure: parseBoolean(process.env.COOKIE_SECURE, isProd),
    adminEmail: process.env.ADMIN_EMAIL || "",
    adminPassword: process.env.ADMIN_PASSWORD || "",
    adminName: process.env.ADMIN_NAME || "Administrator",
    resendApiKey: process.env.RESEND_API_KEY || "",
    resendFromEmail:
      process.env.RESEND_FROM_EMAIL ||
      "Portfolio Contact <onboarding@resend.dev>",
    contactNotifyEmail:
      process.env.CONTACT_NOTIFY_EMAIL || process.env.ADMIN_EMAIL || "",
  };
}

export function assertDatabaseEnv(env = getEnv()) {
  if (!env.databaseUrl) {
    throw new Error(
      "Missing DATABASE_URL environment variable. Add your Supabase PostgreSQL connection string to server/.env."
    );
  }
}

export function assertAuthEnv(env = getEnv()) {
  if (!env.jwtSecret || env.jwtSecret.length < 32) {
    throw new Error(
      "JWT_SECRET must be configured and at least 32 characters long."
    );
  }
}
