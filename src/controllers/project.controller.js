import * as projectService from "../services/project.service.js";
import { projectImageUploadMetaSchema } from "../validators/project.validator.js";

export function createProjectController(service = projectService) {
  return {
    async list(req, res) {
      const { search = "", category = "", published } = req.query;
      const publishedFilter =
        published === "true" ? true : published === "false" ? false : null;

      const projects = await service.listProjects({
        search: String(search),
        category: String(category),
        published: publishedFilter,
      });

      res.status(200).json({
        ok: true,
        projects,
      });
    },

    async getById(req, res) {
      const project = await service.getProjectById(req.params.id);
      res.status(200).json({
        ok: true,
        project,
      });
    },

    async create(req, res) {
      const project = await service.createProject(req.body);
      res.status(201).json({
        ok: true,
        project,
      });
    },

    async update(req, res) {
      const project = await service.updateProject(req.params.id, req.body);
      res.status(200).json({
        ok: true,
        project,
      });
    },

    async remove(req, res) {
      const result = await service.deleteProject(req.params.id);
      res.status(200).json({
        ok: true,
        ...result,
      });
    },

    async togglePublish(req, res) {
      const project = await service.setProjectPublished(
        req.params.id,
        req.body.published
      );
      res.status(200).json({
        ok: true,
        project,
      });
    },

    async toggleFeature(req, res) {
      const project = await service.setProjectFeatured(
        req.params.id,
        req.body.featured
      );
      res.status(200).json({
        ok: true,
        project,
      });
    },

    async reorder(req, res) {
      const projects = await service.reorderProjects(req.body.orderedIds);
      res.status(200).json({
        ok: true,
        projects,
      });
    },

    async uploadImage(req, res) {
      const meta = projectImageUploadMetaSchema.parse(req.body || {});
      const image = await service.addProjectImage(req.params.id, req.file, meta);
      res.status(201).json({
        ok: true,
        image,
      });
    },

    async updateImage(req, res) {
      const image = await service.updateProjectImage(
        req.params.id,
        req.params.imageId,
        req.body
      );
      res.status(200).json({
        ok: true,
        image,
      });
    },

    async removeImage(req, res) {
      const result = await service.deleteProjectImage(
        req.params.id,
        req.params.imageId
      );
      res.status(200).json({
        ok: true,
        ...result,
      });
    },
  };
}

export const projectController = createProjectController();
