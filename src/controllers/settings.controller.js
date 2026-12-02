import * as settingsService from "../services/settings.service.js";

export function createSettingsController(service = settingsService) {
  return {
    async getSettings(_req, res) {
      const bundle = await service.getAdminSettingsBundle();
      res.status(200).json({ ok: true, ...bundle });
    },

    async updateSettings(req, res) {
      const settings = await service.updateSiteSettings(req.body);
      res.status(200).json({ ok: true, settings });
    },

    async createSocialLink(req, res) {
      const socialLink = await service.createSocialLink(req.body);
      res.status(201).json({ ok: true, socialLink });
    },

    async updateSocialLink(req, res) {
      const socialLink = await service.updateSocialLink(
        req.params.id,
        req.body
      );
      res.status(200).json({ ok: true, socialLink });
    },

    async deleteSocialLink(req, res) {
      const result = await service.deleteSocialLink(req.params.id);
      res.status(200).json({ ok: true, ...result });
    },
  };
}

export const settingsController = createSettingsController();
