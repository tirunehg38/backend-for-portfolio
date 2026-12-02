import * as journeyService from "../services/journey.service.js";

export function createJourneyController(service = journeyService) {
  return {
    async list(_req, res) {
      const milestones = await service.listJourney();
      res.status(200).json({ ok: true, milestones });
    },

    async create(req, res) {
      const milestone = await service.createJourneyMilestone(req.body);
      res.status(201).json({ ok: true, milestone });
    },

    async update(req, res) {
      const milestone = await service.updateJourneyMilestone(
        req.params.id,
        req.body
      );
      res.status(200).json({ ok: true, milestone });
    },

    async remove(req, res) {
      const result = await service.deleteJourneyMilestone(req.params.id);
      res.status(200).json({ ok: true, ...result });
    },

    async reorder(req, res) {
      const milestones = await service.reorderJourneyMilestones(
        req.body.orderedIds
      );
      res.status(200).json({ ok: true, milestones });
    },
  };
}

export const journeyController = createJourneyController();
