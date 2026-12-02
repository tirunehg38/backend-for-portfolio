import * as skillService from "../services/skill.service.js";

export function createSkillController(service = skillService) {
  return {
    async list(req, res) {
      const category = req.query.category ? String(req.query.category) : "";
      const skills = await service.listSkills({ category });
      res.status(200).json({ ok: true, skills });
    },

    async create(req, res) {
      const skill = await service.createSkill(req.body);
      res.status(201).json({ ok: true, skill });
    },

    async update(req, res) {
      const skill = await service.updateSkill(req.params.id, req.body);
      res.status(200).json({ ok: true, skill });
    },

    async remove(req, res) {
      const result = await service.deleteSkill(req.params.id);
      res.status(200).json({ ok: true, ...result });
    },

    async reorder(req, res) {
      const skills = await service.reorderSkills(req.body.orderedIds);
      res.status(200).json({ ok: true, skills });
    },
  };
}

export const skillController = createSkillController();
