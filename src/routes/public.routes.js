import { Router } from "express";
import { contactController } from "../controllers/contact.controller.js";
import { publicController } from "../controllers/public.controller.js";
import { contactRateLimiter } from "../middleware/rateLimit.middleware.js";
import { validate } from "../middleware/validate.middleware.js";
import { asyncHandler } from "../utils/AppError.js";
import { contactSubmitSchema } from "../validators/contact.validator.js";

const router = Router();

router.get("/bootstrap", asyncHandler(publicController.bootstrap));
router.get("/projects", asyncHandler(publicController.projects));
router.get("/skills", asyncHandler(publicController.skills));
router.get("/journey", asyncHandler(publicController.journey));
router.get("/profile", asyncHandler(publicController.profile));
router.get("/resume", asyncHandler(publicController.resume));
router.get("/settings", asyncHandler(publicController.settings));

router.post(
  "/contact",
  contactRateLimiter,
  validate(contactSubmitSchema),
  asyncHandler(contactController.submit)
);

export default router;
