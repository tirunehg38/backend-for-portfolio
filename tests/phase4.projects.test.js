import test from "node:test";
import assert from "node:assert/strict";
import {
  hasValidImageSignature,
  hasValidPdfSignature,
} from "../src/middleware/upload.middleware.js";
import {
  projectPayloadSchema,
  reorderProjectsSchema,
} from "../src/validators/project.validator.js";
import {
  addProjectImage,
  createProject,
  deleteProject,
  deleteProjectImage,
  slugifyTitle,
} from "../src/services/project.service.js";

test("slugifyTitle and project validators enforce clean input", () => {
  assert.equal(slugifyTitle("PulseLink AI & Blood Platform!"), "pulselink-ai-blood-platform");

  const parsed = projectPayloadSchema.parse({
    title: "New App",
    category: "Full-Stack",
    stack: ["React", "PostgreSQL"],
    repoUrl: "https://github.com/example/repo",
    demoUrl: "demo.example.com",
  });
  assert.equal(parsed.published, true);
  assert.equal(parsed.featured, false);
  assert.equal(parsed.repoUrl, "https://github.com/example/repo");
  assert.equal(parsed.demoUrl, "https://demo.example.com");

  const normalizedRepo = projectPayloadSchema.parse({
    title: "Normalized Repo",
    category: "Frontend",
    repoUrl: "github.com/example/normalized",
    demoUrl: null,
  });
  assert.equal(normalizedRepo.repoUrl, "https://github.com/example/normalized");
  assert.equal(normalizedRepo.demoUrl, "");

  assert.throws(() =>
    projectPayloadSchema.parse({
      title: "Bad URL",
      category: "Frontend",
      repoUrl: "javascript:alert(1)",
    })
  );

  assert.throws(() =>
    reorderProjectsSchema.parse({ orderedIds: ["not-a-uuid"] })
  );
});

test("Image and PDF binary signature checks reject spoofed files", () => {
  const pngBytes = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const jpegBytes = Buffer.from([0xff, 0xd8, 0xff, 0xe0]);
  const fakeBytes = Buffer.from("<html>not an image</html>");
  const pdfBytes = Buffer.from("%PDF-1.7\n...");

  assert.equal(hasValidImageSignature(pngBytes, "image/png"), true);
  assert.equal(hasValidImageSignature(jpegBytes, "image/jpeg"), true);
  assert.equal(hasValidImageSignature(fakeBytes, "image/png"), false);
  assert.equal(hasValidPdfSignature(pdfBytes), true);
  assert.equal(hasValidPdfSignature(fakeBytes), false);
});

test("createProject assigns unique slug and next display_order", async () => {
  const queries = [];
  const mockQuery = async (sql, params) => {
    queries.push({ sql, params });
    if (sql.includes("FROM projects WHERE slug")) {
      return { rows: [] };
    }
    if (sql.includes("MAX(display_order)")) {
      return { rows: [{ max_order: 8 }] };
    }
    if (sql.includes("INSERT INTO projects")) {
      return {
        rows: [
          {
            id: "22222222-2222-4222-8222-222222222222",
            slug: params[0],
            title: params[1],
            subtitle: params[2],
            category: params[3],
            categories: params[4],
            featured: params[5],
            published: params[6],
            display_order: params[7],
            card_summary: params[8],
            summary: params[9],
            highlights: JSON.parse(params[10]),
            stack: params[11],
            preview_theme: params[12],
            repo_url: params[13],
            demo_url: params[14],
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          },
        ],
      };
    }
    return { rows: [] };
  };

  const created = await createProject(
    {
      title: "Portfolio CMS",
      category: "Full-Stack",
      stack: ["React", "Express.js", "PostgreSQL"],
    },
    { dbQuery: mockQuery }
  );

  assert.equal(created.slug, "portfolio-cms");
  assert.equal(created.displayOrder, 9);
  assert.deepEqual(created.stack, ["React", "Express.js", "PostgreSQL"]);
});

test("addProjectImage validates binary signature, uploads, and deleteProject cleans storage", async () => {
  const projectId = "33333333-3333-4333-8333-333333333333";
  const imageId = "44444444-4444-4444-8444-444444444444";
  const deletedPaths = [];

  const mockProjectRow = {
    id: projectId,
    slug: "test-proj",
    title: "Test Project",
    subtitle: "",
    category: "Full-Stack",
    categories: ["Full-Stack"],
    featured: false,
    published: true,
    display_order: 1,
    card_summary: "",
    summary: "",
    highlights: [],
    stack: [],
    preview_theme: "campus",
    repo_url: "",
    demo_url: "",
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };

  const mockQuery = async (sql) => {
    if (sql.includes("FROM projects WHERE id = $1")) {
      return { rows: [mockProjectRow] };
    }
    if (sql.includes("FROM project_images")) {
      return {
        rows: [
          {
            id: imageId,
            project_id: projectId,
            image_url: "https://cdn.example.com/projects/test/shot.png",
            storage_path: "projects/test/shot.png",
            alt_text: "Screenshot",
            caption: "Main UI",
            display_order: 1,
            is_cover: true,
            created_at: new Date().toISOString(),
          },
        ],
      };
    }
    return { rows: [] };
  };

  const fakeFile = {
    originalname: "evil.png",
    mimetype: "image/png",
    buffer: Buffer.from("not-really-a-png"),
  };

  await assert.rejects(
    () => addProjectImage(projectId, fakeFile, {}, { dbQuery: mockQuery }),
    (err) => err.code === "INVALID_IMAGE_SIGNATURE"
  );

  const validPng = {
    originalname: "screen.png",
    mimetype: "image/png",
    buffer: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  };

  const uploaded = await addProjectImage(
    projectId,
    validPng,
    { altText: "Dashboard view", caption: "Dashboard" },
    {
      dbQuery: async (sql) => {
        if (sql.includes("FROM projects WHERE id = $1")) {
          return { rows: [mockProjectRow] };
        }
        return { rows: [] };
      },
      uploadFile: async () => ({
        storagePath: `projects/${projectId}/123.png`,
        publicUrl: `https://supabase.test/storage/projects/${projectId}/123.png`,
      }),
      runInTransaction: async (fn) =>
        fn({
          query: async (sql, params) => {
            if (sql.includes("MAX(display_order)")) return { rows: [{ max_order: 0 }] };
            if (sql.includes("INSERT INTO project_images")) {
              return {
                rows: [
                  {
                    id: imageId,
                    project_id: projectId,
                    image_url: params[1],
                    storage_path: params[2],
                    alt_text: params[3],
                    caption: params[4],
                    display_order: params[5],
                    is_cover: params[6],
                    created_at: new Date().toISOString(),
                  },
                ],
              };
            }
            return { rows: [] };
          },
        }),
    }
  );

  assert.equal(uploaded.isCover, true);
  assert.match(uploaded.src, /supabase\.test/);

  await deleteProjectImage(projectId, imageId, {
    dbQuery: async (sql) => {
      if (sql.includes("DELETE FROM project_images")) {
        return {
          rows: [
            {
              id: imageId,
              storage_path: "projects/test/shot.png",
              is_cover: true,
            },
          ],
        };
      }
      return { rows: [] };
    },
    removeStorage: async (path) => {
      deletedPaths.push(path);
    },
  });

  await deleteProject(projectId, {
    dbQuery: mockQuery,
    removeStorage: async (path) => {
      deletedPaths.push(path);
    },
  });

  assert.deepEqual(deletedPaths, [
    "projects/test/shot.png",
    "projects/test/shot.png",
  ]);
});
