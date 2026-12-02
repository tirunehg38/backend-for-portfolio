import { getEnv } from "../config/env.js";
import { verifyAdminToken } from "../services/auth.service.js";
import { AppError } from "../utils/AppError.js";

export function createRequireAdmin({ verifier = verifyAdminToken } = {}) {
  return async (req, _res, next) => {
    try {
      const env = getEnv();
      const token = req.cookies?.[env.cookieName];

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
