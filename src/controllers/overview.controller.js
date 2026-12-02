import { getOverviewStats } from "../services/overview.service.js";

export function createOverviewController({
  overviewService = { getOverviewStats },
} = {}) {
  return {
    async getOverview(_req, res) {
      const overview = await overviewService.getOverviewStats();
      res.status(200).json({
        ok: true,
        ...overview,
      });
    },
  };
}

export const overviewController = createOverviewController();
