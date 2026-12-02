import * as profileService from "../services/profile.service.js";

export function createProfileController(service = profileService) {
  return {
    async getProfile(_req, res) {
      const profile = await service.getProfile();
      res.status(200).json({ ok: true, profile });
    },

    async updateProfile(req, res) {
      const profile = await service.updateProfile(req.body);
      res.status(200).json({ ok: true, profile });
    },

    async uploadPhoto(req, res) {
      const profile = await service.uploadProfilePhoto(req.file);
      res.status(200).json({ ok: true, profile });
    },

    async getResume(_req, res) {
      const resume = await service.getResume();
      res.status(200).json({ ok: true, resume });
    },

    async updateResume(req, res) {
      const profile = await service.updateResume(req.body);
      res.status(200).json({ ok: true, profile });
    },

    async uploadResume(req, res) {
      const profile = await service.uploadResumeFile(req.file);
      res.status(200).json({ ok: true, profile });
    },

    async removeResumeFile(_req, res) {
      const profile = await service.removeResumeFile();
      res.status(200).json({ ok: true, profile });
    },
  };
}

export const profileController = createProfileController();
