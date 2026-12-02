import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import request from "supertest";
import { createApp } from "../src/app.js";
import { createPublicController } from "../src/controllers/public.controller.js";
import { errorHandler } from "../src/middleware/error.middleware.js";
import {
  formatFileSize,
  uploadProfilePhoto,
  uploadResumeFile,
} from "../src/services/profile.service.js";
import { createSkill } from "../src/services/skill.service.js";
import { createJourneyMilestone } from "../src/services/journey.service.js";
import { journeyPayloadSchema } from "../src/validators/journey.validator.js";
import { skillPayloadSchema } from "../src/validators/skill.validator.js";

test("Public endpoints return cached payloads cleanly", async () => {
  const controller = createPublicController({
    publicService: {
      getPublicBootstrap: async () => ({
        profile: { name: "Tiruneh Getachew" },
        projects: [{ id: "p1", title: "PulseLink", published: true }],
        skills: [{ id: "s1", name: "React", skillType: "both" }],
        journey: [{ id: "j1", title: "Foundations" }],
        socialLinks: [],
        settings: { siteTitle: "Portfolio" },
      }),
      getPublicSettings: async () => ({ siteTitle: "Portfolio" }),
      listPublicSocialLinks: async () => [],
    },
    projectService: {
      listProjects: async () => [{ id: "p1", title: "PulseLink", published: true }],
    },
    skillService: {
      listSkills: async () => [{ id: "s1", name: "React" }],
    },
    journeyService: {
      listJourney: async () => [{ id: "j1", title: "Foundations" }],
    },
    profileService: {
      getProfile: async () => ({ name: "Tiruneh Getachew" }),
      getResume: async () => ({ resumeVisible: true, resumeUrl: "" }),
    },
  });

  const app = express();
  app.get("/api/public/bootstrap", controller.bootstrap);
  app.get("/api/public/projects", controller.projects);
  app.get("/api/public/skills", controller.skills);
  app.get("/api/public/journey", controller.journey);
  app.get("/api/public/profile", controller.profile);
  app.get("/api/public/resume", controller.resume);
  app.use(errorHandler);

  const bootRes = await request(app).get("/api/public/bootstrap");
  assert.equal(bootRes.status, 200);
  assert.equal(bootRes.body.projects[0].title, "PulseLink");
  assert.match(bootRes.headers["cache-control"], /max-age=30/);

  const projRes = await request(app).get("/api/public/projects");
  assert.equal(projRes.status, 200);
  assert.equal(projRes.body.projects.length, 1);

  const resumeRes = await request(app).get("/api/public/resume");
  assert.equal(resumeRes.status, 200);
  assert.equal(resumeRes.body.resume.resumeVisible, true);
});

test("Skill and Journey validators and services enforce rules", async () => {
  assert.throws(() =>
    skillPayloadSchema.parse({
      name: "React",
      category: "Frontend",
      proficiency: 150,
    })
  );

  assert.throws(() =>
    journeyPayloadSchema.parse({
      title: "",
    })
  );

  const skill = await createSkill(
    { name: "TypeScript", category: "Frontend", proficiency: 85 },
    {
      dbQuery: async (sql, params) => {
        if (sql.includes("FROM skills WHERE slug")) return { rows: [] };
        if (sql.includes("MAX(display_order)")) return { rows: [{ max_order: 13 }] };
        return {
          rows: [
            {
              id: "55555555-5555-4555-8555-555555555555",
              slug: params[0],
              name: params[1],
              icon_key: params[2],
              category: params[3],
              skill_type: params[4],
              proficiency: params[5],
              accent: params[6],
              display_order: params[7],
              is_visible: params[8],
              created_at: new Date().toISOString(),
              updated_at: new Date().toISOString(),
            },
          ],
        };
      },
    }
  );
  assert.equal(skill.displayOrder, 14);
  assert.equal(skill.proficiency, 85);

  const milestone = await createJourneyMilestone(
    { title: "Cloud Architecture", dateLabel: "2026" },
    {
      dbQuery: async (sql, params) => {
        if (sql.includes("FROM journey WHERE slug")) return { rows: [] };
        if (sql.includes("MAX(display_order)")) return { rows: [{ max_order: 6 }] };
        return {
          rows: [
            {
              id: "66666666-6666-4666-8666-666666666666",
              slug: params[0],
              milestone_label: params[1],
              status: params[2],
              date_label: params[3],
              icon_key: params[4],
              tone: params[5],
              eyebrow: params[6],
              title: params[7],
              paragraphs: JSON.parse(params[8]),
              projects: JSON.parse(params[9]),
              technologies: params[10],
              display_order: params[11],
              is_visible: params[12],
              created_at: new Date().toISOString(),
              updated_at: new Date().toISOString(),
            },
          ],
        };
      },
    }
  );
  assert.equal(milestone.milestoneLabel, "Milestone 07");
  assert.equal(milestone.dateLabel, "2026");
});

test("Profile photo and Resume PDF uploads validate signatures and clean old storage files", async () => {
  assert.equal(formatFileSize(2048), "2 KB");
  assert.equal(formatFileSize(1572864), "1.5 MB");

  const deletedObjects = [];
  const fakePdf = {
    originalname: "not-pdf.pdf",
    mimetype: "application/pdf",
    buffer: Buffer.from("EXE_PAYLOAD"),
  };

  await assert.rejects(
    () =>
      uploadResumeFile(fakePdf, {
        dbQuery: async () => ({ rows: [] }),
      }),
    (err) => err.code === "INVALID_PDF_SIGNATURE"
  );

  const validPdf = {
    originalname: "Tiruneh-CV.pdf",
    mimetype: "application/pdf",
    size: 204800,
    buffer: Buffer.from("%PDF-1.7\n1 0 obj\n<<>>\nendobj"),
  };

  const updatedProfileWithResume = await uploadResumeFile(validPdf, {
    dbQuery: async (sql, params) => {
      if (sql.includes("SELECT * FROM profile")) {
        return {
          rows: [
            {
              name: "Tiruneh Getachew",
              resume_storage_path: "resume/old-cv.pdf",
            },
          ],
        };
      }
      return {
        rows: [
          {
            name: "Tiruneh Getachew",
            resume_url: params[0],
            resume_storage_path: params[1],
            resume_file_name: params[2],
            resume_file_size: params[3],
            resume_visible: true,
          },
        ],
      };
    },
    uploadFile: async () => ({
      storagePath: "resume/new-cv.pdf",
      publicUrl: "https://supabase.test/storage/resume/new-cv.pdf",
    }),
    removeStorage: async (path) => {
      deletedObjects.push(path);
    },
  });

  assert.equal(updatedProfileWithResume.resumeFileName, "Tiruneh-CV.pdf");
  assert.equal(updatedProfileWithResume.resumeFileSize, "200 KB");
  assert.deepEqual(deletedObjects, ["resume/old-cv.pdf"]);

  const validPng = {
    originalname: "avatar.png",
    mimetype: "image/png",
    buffer: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  };

  const updatedPhotoProfile = await uploadProfilePhoto(validPng, {
    dbQuery: async (sql, params) => {
      if (sql.includes("SELECT * FROM profile")) {
        return {
          rows: [{ name: "Tiruneh Getachew", photo_storage_path: "profile/old.png" }],
        };
      }
      return {
        rows: [
          {
            name: "Tiruneh Getachew",
            photo_url: params[0],
            photo_storage_path: params[1],
          },
        ],
      };
    },
    uploadFile: async () => ({
      storagePath: "profile/new.png",
      publicUrl: "https://supabase.test/storage/profile/new.png",
    }),
    removeStorage: async (path) => {
      deletedObjects.push(path);
    },
  });

  assert.equal(
    updatedPhotoProfile.photoUrl,
    "https://supabase.test/storage/profile/new.png"
  );
  assert.deepEqual(deletedObjects, ["resume/old-cv.pdf", "profile/old.png"]);
});

test("Phase 6 admin routes require authentication", async () => {
  process.env.NODE_ENV = "test";
  process.env.JWT_SECRET = "test-secret-key-at-least-32-characters-long!";
  const app = createApp();

  for (const [method, url] of [
    ["get", "/api/admin/skills"],
    ["get", "/api/admin/journey"],
    ["get", "/api/admin/profile"],
    ["get", "/api/admin/resume"],
  ]) {
    const res = await request(app)[method](url);
    assert.equal(res.status, 401);
  }
});
