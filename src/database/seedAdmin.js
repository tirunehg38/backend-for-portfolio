import path from "node:path";
import { fileURLToPath } from "node:url";
import bcrypt from "bcryptjs";
import { getEnv } from "../config/env.js";
import { closePool, query } from "./pool.js";
import { runMigrations } from "./migrate.js";

const BCRYPT_ROUNDS = 12;

export async function seedAdminFromEnv({ optional = false } = {}) {
  const env = getEnv();
  const email = env.adminEmail.trim().toLowerCase();
  const password = env.adminPassword;
  const name = env.adminName.trim() || "Administrator";

  if (!email || !password) {
    if (optional) {
      return { seeded: false, reason: "ADMIN_EMAIL or ADMIN_PASSWORD not set" };
    }
    throw new Error(
      "ADMIN_EMAIL and ADMIN_PASSWORD must be set in server/.env to seed the initial admin."
    );
  }

  if (password.length < 10) {
    throw new Error("ADMIN_PASSWORD must be at least 10 characters long.");
  }

  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);

  const { rows } = await query(
    `INSERT INTO admin_users (email, password_hash, name, role)
     VALUES ($1, $2, $3, 'admin')
     ON CONFLICT (email) DO NOTHING
     RETURNING id, email, name, role, created_at`,
    [email, passwordHash, name]
  );

  if (rows.length === 0) {
    return { seeded: false, reason: "Admin already exists", email };
  }

  return { seeded: true, admin: rows[0] };
}

const isDirectRun =
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectRun) {
  runMigrations()
    .then(() => seedAdminFromEnv({ optional: false }))
    .then((result) => {
      if (result.seeded) {
        console.log(`Initial admin created: ${result.admin.email}`);
      } else {
        console.log(`Admin seed skipped: ${result.reason}`);
      }
    })
    .catch((err) => {
      console.error("Admin seed error:", err.message);
      process.exitCode = 1;
    })
    .finally(() => closePool());
}
