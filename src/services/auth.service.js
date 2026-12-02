import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { assertAuthEnv, getEnv } from "../config/env.js";
import { query } from "../database/pool.js";
import { AppError } from "../utils/AppError.js";

const DUMMY_BCRYPT_HASH =
  "$2a$12$C6UzMDM.H6dfI/f/IKxGhu6fW0l/X8c4M7k6yZ9U1aJ9dM0T5Y6hK";

export function parseDurationMs(value, fallbackMs = 7 * 24 * 60 * 60 * 1000) {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value * 1000;
  }
  const match = String(value || "")
    .trim()
    .match(/^(\d+)\s*(s|m|h|d)$/i);
  if (!match) return fallbackMs;

  const amount = Number(match[1]);
  const unit = match[2].toLowerCase();
  const multipliers = {
    s: 1000,
    m: 60 * 1000,
    h: 60 * 60 * 1000,
    d: 24 * 60 * 60 * 1000,
  };
  return amount * (multipliers[unit] ?? 1000);
}

export function buildAuthCookieOptions(env = getEnv()) {
  return {
    httpOnly: true,
    secure: env.cookieSecure,
    sameSite: env.cookieSameSite,
    path: "/",
    maxAge: parseDurationMs(env.jwtExpiresIn),
  };
}

export function buildClearCookieOptions(env = getEnv()) {
  return {
    httpOnly: true,
    secure: env.cookieSecure,
    sameSite: env.cookieSameSite,
    path: "/",
  };
}

export function sanitizeAdminUser(row) {
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    role: row.role,
    lastLoginAt: row.last_login_at ?? null,
    createdAt: row.created_at ?? null,
  };
}

export async function loginAdmin(
  { email, password },
  { dbQuery = query, env = getEnv() } = {}
) {
  assertAuthEnv(env);

  const normalizedEmail = email.trim().toLowerCase();
  const { rows } = await dbQuery(
    `SELECT id, email, password_hash, name, role, token_version, last_login_at, created_at
     FROM admin_users
     WHERE LOWER(email) = $1
     LIMIT 1`,
    [normalizedEmail]
  );

  const user = rows[0];
  const hashToCompare = user?.password_hash || DUMMY_BCRYPT_HASH;
  const passwordValid = await bcrypt.compare(password, hashToCompare);

  if (!user || !passwordValid) {
    throw new AppError(
      401,
      "Invalid email or password",
      null,
      "INVALID_CREDENTIALS"
    );
  }

  if (user.role !== "admin") {
    throw new AppError(403, "Admin access denied", null, "FORBIDDEN");
  }

  const { rows: updatedRows } = await dbQuery(
    `UPDATE admin_users
     SET last_login_at = NOW()
     WHERE id = $1
     RETURNING id, email, name, role, token_version, last_login_at, created_at`,
    [user.id]
  );

  const updatedUser = updatedRows[0] || user;

  const token = jwt.sign(
    {
      sub: updatedUser.id,
      email: updatedUser.email,
      role: updatedUser.role,
      tokenVersion: updatedUser.token_version,
    },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn }
  );

  return {
    token,
    user: sanitizeAdminUser(updatedUser),
  };
}

export async function verifyAdminToken(
  token,
  { dbQuery = query, env = getEnv() } = {}
) {
  if (!token) {
    throw new AppError(401, "Authentication required", null, "UNAUTHORIZED");
  }

  assertAuthEnv(env);

  let payload;
  try {
    payload = jwt.verify(token, env.jwtSecret);
  } catch (err) {
    if (err?.name === "TokenExpiredError") {
      throw new AppError(401, "Session expired. Please sign in again.", null, "SESSION_EXPIRED");
    }
    throw new AppError(401, "Invalid authentication session", null, "INVALID_SESSION");
  }

  if (!payload?.sub) {
    throw new AppError(401, "Invalid authentication session", null, "INVALID_SESSION");
  }

  const { rows } = await dbQuery(
    `SELECT id, email, name, role, token_version, last_login_at, created_at
     FROM admin_users
     WHERE id = $1
     LIMIT 1`,
    [payload.sub]
  );

  const user = rows[0];
  if (!user) {
    throw new AppError(401, "Authentication session no longer valid", null, "UNAUTHORIZED");
  }

  if (Number(user.token_version) !== Number(payload.tokenVersion)) {
    throw new AppError(401, "Session has been revoked. Please sign in again.", null, "SESSION_REVOKED");
  }

  if (user.role !== "admin") {
    throw new AppError(403, "Admin authorization required", null, "FORBIDDEN");
  }

  return sanitizeAdminUser(user);
}

export async function revokeAdminSession(
  token,
  { dbQuery = query, env = getEnv() } = {}
) {
  if (!token || !env.jwtSecret) return;

  try {
    const payload = jwt.verify(token, env.jwtSecret);
    if (payload?.sub) {
      await dbQuery(
        `UPDATE admin_users
         SET token_version = token_version + 1
         WHERE id = $1`,
        [payload.sub]
      );
    }
  } catch {
    // Clearing an expired or malformed cookie should still succeed cleanly
  }
}
