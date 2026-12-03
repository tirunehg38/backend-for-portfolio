import { getEnv } from "../config/env.js";
import { extractAdminToken } from "../middleware/auth.middleware.js";
import {
  buildAuthCookieOptions,
  buildClearCookieOptions,
  loginAdmin,
  revokeAdminSession,
} from "../services/auth.service.js";

export function createAuthController({
  authService = { loginAdmin, revokeAdminSession },
} = {}) {
  return {
    async login(req, res) {
      const env = getEnv();
      const { token, user } = await authService.loginAdmin(req.body, { env });

      res.cookie(env.cookieName, token, buildAuthCookieOptions(env));
      res.status(200).json({
        ok: true,
        user,
        token,
      });
    },

    async logout(req, res) {
      const env = getEnv();
      const token = extractAdminToken(req, env);

      await authService.revokeAdminSession(token, { env });
      res.clearCookie(env.cookieName, buildClearCookieOptions(env));
      res.status(200).json({
        ok: true,
        message: "Signed out successfully",
      });
    },

    async me(req, res) {
      res.status(200).json({
        ok: true,
        user: req.admin,
      });
    },
  };
}

export const authController = createAuthController();
