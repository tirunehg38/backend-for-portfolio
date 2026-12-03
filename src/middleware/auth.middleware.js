import { getEnv } from "../config/env.js";
import { verifyAdminToken } from "../services/auth.service.js";
import { AppError } from "../utils/AppError.js";

export function extractAdminToken(req, env = getEnv()) {
  const cookieToken = req.cookies?.[env.cookieName];
  if (cookieToken) return cookieToken;

  const authHeader = req.headers?.authorization;
  if (typeof authHeader === "string" && authHeader.startsWith("Bearer ")) {
    const bearerToken = authHeader.slice(7).trim();
    if (bearerToken) return bearerToken;
  }

  return null;
}

export function createRequireAdmin({ verifier = verifyAdminToken } = {}) {
  return async (req, _res, next) => {
    try {
      const env = getEnv();
      const token = extractAdminToken(req, env);

      if (!token) {
        throw new AppError(401, "Authentication required", null, "UNAUTHORIZED");
      }

      const adminUser = await verifier(token, { env });
      if (!adminUser || adminUser.role !== "admin") {
        throw new AppError(403, "Admin authorization required", null, "FORBIDDEN");
      }

      req.admin = adminUser;
      next();
    } catch (err) {
      next(err);
    }
  };
}

export const requireAdmin = createRequireAdmin();
