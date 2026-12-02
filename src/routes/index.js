import { Router } from "express";
import { getHealth } from "../controllers/health.controller.js";
import { asyncHandler } from "../utils/AppError.js";
import adminRoutes from "./admin.routes.js";
import authRoutes from "./auth.routes.js";
import publicRoutes from "./public.routes.js";

const router = Router();

router.get("/health", asyncHandler(getHealth));
router.use("/public", publicRoutes);
router.use("/auth", authRoutes);
router.use("/admin", adminRoutes);

export default router;
