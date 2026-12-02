import { listJourney } from "../services/journey.service.js";
import { getProfile, getResume } from "../services/profile.service.js";
import { listProjects } from "../services/project.service.js";
import {
  getPublicBootstrap,
  getPublicSettings,
  listPublicSocialLinks,
} from "../services/public.service.js";
import { listSkills } from "../services/skill.service.js";

export function createPublicController({
  publicService = {
    getPublicBootstrap,
    getPublicSettings,
    listPublicSocialLinks,
  },
  projectService = { listProjects },
  skillService = { listSkills },
  journeyService = { listJourney },
  profileService = { getProfile, getResume },
} = {}) {
  return {
    async bootstrap(_req, res) {
      const data = await publicService.getPublicBootstrap();
      res.setHeader("Cache-Control", "public, max-age=30, stale-while-revalidate=60");
      res.status(200).json({ ok: true, ...data });
    },

    async projects(req, res) {
      const category = req.query.category ? String(req.query.category) : "";
      const projects = await projectService.listProjects({
        published: true,
        category,
      });
      res.setHeader("Cache-Control", "public, max-age=30, stale-while-revalidate=60");
      res.status(200).json({ ok: true, projects });
    },

    async skills(_req, res) {
      const skills = await skillService.listSkills({ onlyVisible: true });
      res.setHeader("Cache-Control", "public, max-age=30, stale-while-revalidate=60");
      res.status(200).json({ ok: true, skills });
    },

    async journey(_req, res) {
      const milestones = await journeyService.listJourney({ onlyVisible: true });
      res.setHeader("Cache-Control", "public, max-age=30, stale-while-revalidate=60");
      res.status(200).json({ ok: true, milestones });
    },

    async profile(_req, res) {
      const [profile, socialLinks] = await Promise.all([
        profileService.getProfile(),
        publicService.listPublicSocialLinks(),
      ]);
      res.setHeader("Cache-Control", "public, max-age=30, stale-while-revalidate=60");
      res.status(200).json({ ok: true, profile, socialLinks });
    },

    async resume(_req, res) {
      const resume = await profileService.getResume();
      res.setHeader("Cache-Control", "public, max-age=30, stale-while-revalidate=60");
      res.status(200).json({ ok: true, resume });
    },

    async settings(_req, res) {
      const [settings, socialLinks] = await Promise.all([
        publicService.getPublicSettings(),
        publicService.listPublicSocialLinks(),
      ]);
      res.setHeader("Cache-Control", "public, max-age=30, stale-while-revalidate=60");
      res.status(200).json({ ok: true, settings, socialLinks });
    },
  };
}

export const publicController = createPublicController();
