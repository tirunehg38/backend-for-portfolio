import { Router } from "express";
import { contactController } from "../controllers/contact.controller.js";
import { journeyController } from "../controllers/journey.controller.js";
import { overviewController } from "../controllers/overview.controller.js";
import { profileController } from "../controllers/profile.controller.js";
import { projectController } from "../controllers/project.controller.js";
import { settingsController } from "../controllers/settings.controller.js";
import { skillController } from "../controllers/skill.controller.js";
import { requireAdmin } from "../middleware/auth.middleware.js";
import {
  uploadImageMiddleware,
  uploadPdfMiddleware,
} from "../middleware/upload.middleware.js";
import { validate } from "../middleware/validate.middleware.js";
import { asyncHandler } from "../utils/AppError.js";
import { uuidParamSchema } from "../validators/common.validator.js";
import { messageStatusSchema } from "../validators/contact.validator.js";
import {
  journeyPayloadSchema,
  reorderJourneySchema,
} from "../validators/journey.validator.js";
import {
  profileUpdateSchema,
  resumeUpdateSchema,
} from "../validators/profile.validator.js";
import {
  featureProjectSchema,
  projectImageParamsSchema,
  projectPayloadSchema,
  publishProjectSchema,
  reorderProjectsSchema,
  updateProjectImageSchema,
} from "../validators/project.validator.js";
import {
  siteSettingsUpdateSchema,
  socialLinkPayloadSchema,
} from "../validators/settings.validator.js";
import {
  reorderSkillsSchema,
  skillPayloadSchema,
} from "../validators/skill.validator.js";

const router = Router();

// Every admin route requires a valid HTTP-only session cookie & admin role
router.use(requireAdmin);

// Overview module
router.get("/overview", asyncHandler(overviewController.getOverview));

// Projects module
router.get("/projects", asyncHandler(projectController.list));
router.patch(
  "/projects/reorder",
  validate(reorderProjectsSchema),
  asyncHandler(projectController.reorder)
);
router.get(
  "/projects/:id",
  validate(uuidParamSchema, "params"),
  asyncHandler(projectController.getById)
);
router.post(
  "/projects",
  validate(projectPayloadSchema),
  asyncHandler(projectController.create)
);
router.put(
  "/projects/:id",
  validate(uuidParamSchema, "params"),
  validate(projectPayloadSchema),
  asyncHandler(projectController.update)
);
router.delete(
  "/projects/:id",
  validate(uuidParamSchema, "params"),
  asyncHandler(projectController.remove)
);
router.patch(
  "/projects/:id/publish",
  validate(uuidParamSchema, "params"),
  validate(publishProjectSchema),
  asyncHandler(projectController.togglePublish)
);
router.patch(
  "/projects/:id/feature",
  validate(uuidParamSchema, "params"),
  validate(featureProjectSchema),
  asyncHandler(projectController.toggleFeature)
);
router.post(
  "/projects/:id/images",
  validate(uuidParamSchema, "params"),
  uploadImageMiddleware.single("image"),
  asyncHandler(projectController.uploadImage)
);
router.patch(
  "/projects/:id/images/:imageId",
  validate(projectImageParamsSchema, "params"),
  validate(updateProjectImageSchema),
  asyncHandler(projectController.updateImage)
);
router.delete(
  "/projects/:id/images/:imageId",
  validate(projectImageParamsSchema, "params"),
  asyncHandler(projectController.removeImage)
);

// Skills module
router.get("/skills", asyncHandler(skillController.list));
router.patch(
  "/skills/reorder",
  validate(reorderSkillsSchema),
  asyncHandler(skillController.reorder)
);
router.post(
  "/skills",
  validate(skillPayloadSchema),
  asyncHandler(skillController.create)
);
router.put(
  "/skills/:id",
  validate(uuidParamSchema, "params"),
  validate(skillPayloadSchema),
  asyncHandler(skillController.update)
);
router.delete(
  "/skills/:id",
  validate(uuidParamSchema, "params"),
  asyncHandler(skillController.remove)
);

// Journey module
router.get("/journey", asyncHandler(journeyController.list));
router.patch(
  "/journey/reorder",
  validate(reorderJourneySchema),
  asyncHandler(journeyController.reorder)
);
router.post(
  "/journey",
  validate(journeyPayloadSchema),
  asyncHandler(journeyController.create)
);
router.put(
  "/journey/:id",
  validate(uuidParamSchema, "params"),
  validate(journeyPayloadSchema),
  asyncHandler(journeyController.update)
);
router.delete(
  "/journey/:id",
  validate(uuidParamSchema, "params"),
  asyncHandler(journeyController.remove)
);

// Profile & Hero module
router.get("/profile", asyncHandler(profileController.getProfile));
router.put(
  "/profile",
  validate(profileUpdateSchema),
  asyncHandler(profileController.updateProfile)
);
router.post(
  "/profile/photo",
  uploadImageMiddleware.single("photo"),
  asyncHandler(profileController.uploadPhoto)
);

// Resume module
router.get("/resume", asyncHandler(profileController.getResume));
router.put(
  "/resume",
  validate(resumeUpdateSchema),
  asyncHandler(profileController.updateResume)
);
router.post(
  "/resume/upload",
  uploadPdfMiddleware.single("resume"),
  asyncHandler(profileController.uploadResume)
);
router.delete("/resume/file", asyncHandler(profileController.removeResumeFile));

// Contact Messages module
router.get("/messages", asyncHandler(contactController.list));
router.patch(
  "/messages/:id/status",
  validate(uuidParamSchema, "params"),
  validate(messageStatusSchema),
  asyncHandler(contactController.updateStatus)
);
router.delete(
  "/messages/:id",
  validate(uuidParamSchema, "params"),
  asyncHandler(contactController.remove)
);

// Site Settings & Social Links module
router.get("/settings", asyncHandler(settingsController.getSettings));
router.put(
  "/settings",
  validate(siteSettingsUpdateSchema),
  asyncHandler(settingsController.updateSettings)
);
router.post(
  "/social-links",
  validate(socialLinkPayloadSchema),
  asyncHandler(settingsController.createSocialLink)
);
router.put(
  "/social-links/:id",
  validate(uuidParamSchema, "params"),
  validate(socialLinkPayloadSchema),
  asyncHandler(settingsController.updateSocialLink)
);
router.delete(
  "/social-links/:id",
  validate(uuidParamSchema, "params"),
  asyncHandler(settingsController.deleteSocialLink)
);

export default router;
