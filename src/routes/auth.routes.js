import { Router } from "express";
import { authController } from "../controllers/auth.controller.js";
import { requireAdmin } from "../middleware/auth.middleware.js";
import { loginRateLimiter } from "../middleware/rateLimit.middleware.js";
import { validate } from "../middleware/validate.middleware.js";
import { asyncHandler } from "../utils/AppError.js";
import { loginSchema } from "../validators/auth.validator.js";

const router = Router();

// Strict private login only — no public registration endpoint
router.post(
  "/login",
  loginRateLimiter,
  validate(loginSchema),
  asyncHandler(authController.login)
);

router.post("/logout", asyncHandler(authController.logout));
router.get("/me", requireAdmin, asyncHandler(authController.me));

export default router;
