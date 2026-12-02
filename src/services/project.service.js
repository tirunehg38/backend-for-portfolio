import { query, withTransaction } from "../database/pool.js";
import { hasValidImageSignature } from "../middleware/upload.middleware.js";
import { AppError } from "../utils/AppError.js";
import { deleteFromStorage, uploadToStorage } from "./storage.service.js";

export function slugifyTitle(title) {
  const base = String(title || "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return base || `project-${Date.now()}`;
}

export function mapProjectImageRow(row) {
  return {
    id: row.id,
    projectId: row.project_id,
    src: row.image_url,
    storagePath: row.storage_path || "",
    alt: row.alt_text || "",
    caption: row.caption || "",
    displayOrder: row.display_order ?? 0,
    isCover: Boolean(row.is_cover),
    createdAt: row.created_at,
  };
}

export function mapProjectRow(row, images = []) {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    subtitle: row.subtitle || "",
    category: row.category,
    categories: Array.isArray(row.categories) ? row.categories : [],
    featured: Boolean(row.featured),
    published: Boolean(row.published),
    displayOrder: row.display_order ?? 0,
    cardSummary: row.card_summary || "",
    summary: row.summary || "",
    highlights: Array.isArray(row.highlights) ? row.highlights : [],
    stack: Array.isArray(row.stack) ? row.stack : [],
    previewTheme: row.preview_theme || "campus",
    repoUrl: row.repo_url || "",
    demoUrl: row.demo_url || "",
    images,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

async function attachImagesToProjects(projectRows, dbQuery = query) {
  if (!projectRows.length) return [];
  const ids = projectRows.map((p) => p.id);

  const { rows: imageRows } = await dbQuery(
    `SELECT id, project_id, image_url, storage_path, alt_text, caption, display_order, is_cover, created_at
     FROM project_images
     WHERE project_id = ANY($1::uuid[])
     ORDER BY is_cover DESC, display_order ASC, created_at ASC`,
    [ids]
  );

  const imagesByProject = new Map();
  for (const img of imageRows) {
    const list = imagesByProject.get(img.project_id) || [];
    list.push(mapProjectImageRow(img));
    imagesByProject.set(img.project_id, list);
  }

  return projectRows.map((row) =>
    mapProjectRow(row, imagesByProject.get(row.id) || [])
  );
}

async function ensureUniqueSlug(desiredSlug, excludeId = null, dbQuery = query) {
  let candidate = desiredSlug;
  let suffix = 2;

  while (true) {
    const { rows } = await dbQuery(
      `SELECT id FROM projects WHERE slug = $1 ${excludeId ? "AND id <> $2" : ""} LIMIT 1`,
      excludeId ? [candidate, excludeId] : [candidate]
    );
    if (rows.length === 0) return candidate;
    candidate = `${desiredSlug}-${suffix}`;
    suffix += 1;
  }
}

export async function listProjects(
  { search = "", category = "", published = null } = {},
  { dbQuery = query } = {}
) {
  const conditions = [];
  const params = [];

  if (published !== null && published !== undefined) {
    params.push(Boolean(published));
    conditions.push(`published = $${params.length}`);
  }

  if (category && category !== "All") {
    params.push(category);
    conditions.push(`(category = $${params.length} OR $${params.length} = ANY(categories))`);
  }

  if (search && search.trim()) {
    params.push(`%${search.trim()}%`);
    conditions.push(
      `(title ILIKE $${params.length} OR subtitle ILIKE $${params.length} OR card_summary ILIKE $${params.length})`
    );
  }

  const whereClause = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";

  const { rows } = await dbQuery(
    `SELECT *
     FROM projects
     ${whereClause}
     ORDER BY display_order ASC, created_at ASC`,
    params
  );

  return attachImagesToProjects(rows, dbQuery);
}

export async function getProjectById(id, { dbQuery = query } = {}) {
  const { rows } = await dbQuery("SELECT * FROM projects WHERE id = $1 LIMIT 1", [
    id,
  ]);
  if (!rows.length) {
    throw new AppError(404, "Project not found", null, "PROJECT_NOT_FOUND");
  }
  const [project] = await attachImagesToProjects(rows, dbQuery);
  return project;
}

export async function createProject(payload, { dbQuery = query } = {}) {
  const baseSlug = payload.slug || slugifyTitle(payload.title);
  const uniqueSlug = await ensureUniqueSlug(baseSlug, null, dbQuery);

  let displayOrder = payload.displayOrder;
  if (displayOrder === undefined || displayOrder === null) {
    const { rows: maxRows } = await dbQuery(
      "SELECT COALESCE(MAX(display_order), 0)::int AS max_order FROM projects"
    );
    displayOrder = (maxRows[0]?.max_order ?? 0) + 1;
  }

  const categories =
    payload.categories && payload.categories.length > 0
      ? payload.categories
      : [payload.category];

  const { rows } = await dbQuery(
    `INSERT INTO projects (
      slug, title, subtitle, category, categories, featured, published,
      display_order, card_summary, summary, highlights, stack,
      preview_theme, repo_url, demo_url
    ) VALUES (
      $1, $2, $3, $4, $5::text[], $6, $7,
      $8, $9, $10, $11::jsonb, $12::text[],
      $13, $14, $15
    )
    RETURNING *`,
    [
      uniqueSlug,
      payload.title,
      payload.subtitle || "",
      payload.category,
      categories,
      Boolean(payload.featured),
      payload.published !== false,
      displayOrder,
      payload.cardSummary || "",
      payload.summary || "",
      JSON.stringify(payload.highlights || []),
      payload.stack || [],
      payload.previewTheme || "campus",
      payload.repoUrl || "",
      payload.demoUrl || "",
    ]
  );

  return mapProjectRow(rows[0], []);
}

export async function updateProject(id, payload, { dbQuery = query } = {}) {
  const existing = await getProjectById(id, { dbQuery });

  const desiredSlug = payload.slug || slugifyTitle(payload.title);
  const uniqueSlug =
    desiredSlug === existing.slug
      ? existing.slug
      : await ensureUniqueSlug(desiredSlug, id, dbQuery);

  const categories =
    payload.categories && payload.categories.length > 0
      ? payload.categories
      : [payload.category];

  const { rows } = await dbQuery(
    `UPDATE projects
     SET slug = $1,
         title = $2,
         subtitle = $3,
         category = $4,
         categories = $5::text[],
         featured = $6,
         published = $7,
         display_order = $8,
         card_summary = $9,
         summary = $10,
         highlights = $11::jsonb,
         stack = $12::text[],
         preview_theme = $13,
         repo_url = $14,
         demo_url = $15
     WHERE id = $16
     RETURNING *`,
    [
      uniqueSlug,
      payload.title,
      payload.subtitle || "",
      payload.category,
      categories,
      Boolean(payload.featured),
      Boolean(payload.published),
      payload.displayOrder ?? existing.displayOrder,
      payload.cardSummary || "",
      payload.summary || "",
      JSON.stringify(payload.highlights || []),
      payload.stack || [],
      payload.previewTheme || "campus",
      payload.repoUrl || "",
      payload.demoUrl || "",
      id,
    ]
  );

  const [updated] = await attachImagesToProjects(rows, dbQuery);
  return updated;
}

export async function deleteProject(
  id,
  { dbQuery = query, removeStorage = deleteFromStorage } = {}
) {
  const existing = await getProjectById(id, { dbQuery });

  await dbQuery("DELETE FROM projects WHERE id = $1", [id]);

  // Clean up stored files after DB deletion succeeds
  await Promise.all(
    existing.images
      .map((img) => img.storagePath)
      .filter(Boolean)
      .map((storagePath) => removeStorage(storagePath))
  );

  return { deletedId: id };
}

export async function setProjectPublished(
  id,
  published,
  { dbQuery = query } = {}
) {
  const { rows } = await dbQuery(
    `UPDATE projects SET published = $1 WHERE id = $2 RETURNING *`,
    [Boolean(published), id]
  );
  if (!rows.length) {
    throw new AppError(404, "Project not found", null, "PROJECT_NOT_FOUND");
  }
  const [updated] = await attachImagesToProjects(rows, dbQuery);
  return updated;
}

export async function setProjectFeatured(
  id,
  featured,
  { dbQuery = query } = {}
) {
  const { rows } = await dbQuery(
    `UPDATE projects SET featured = $1 WHERE id = $2 RETURNING *`,
    [Boolean(featured), id]
  );
  if (!rows.length) {
    throw new AppError(404, "Project not found", null, "PROJECT_NOT_FOUND");
  }
  const [updated] = await attachImagesToProjects(rows, dbQuery);
  return updated;
}

export async function reorderProjects(
  orderedIds,
  { runInTransaction = withTransaction } = {}
) {
  await runInTransaction(async (client) => {
    for (let i = 0; i < orderedIds.length; i += 1) {
      await client.query(
        "UPDATE projects SET display_order = $1 WHERE id = $2",
        [i + 1, orderedIds[i]]
      );
    }
  });

  return listProjects();
}

export async function addProjectImage(
  projectId,
  file,
  meta = {},
  {
    dbQuery = query,
    uploadFile = uploadToStorage,
    runInTransaction = withTransaction,
  } = {}
) {
  if (!file || !file.buffer) {
    throw new AppError(400, "An image file is required", null, "MISSING_FILE");
  }

  if (!hasValidImageSignature(file.buffer, file.mimetype)) {
    throw new AppError(
      400,
      "File content does not match a valid JPEG, PNG, WebP, or GIF image.",
      null,
      "INVALID_IMAGE_SIGNATURE"
    );
  }

  const project = await getProjectById(projectId, { dbQuery });

  const uploaded = await uploadFile({
    folder: `projects/${project.id}`,
    fileBuffer: file.buffer,
    originalName: file.originalname,
    contentType: file.mimetype,
  });

  const shouldBeCover =
    Boolean(meta.isCover) || project.images.length === 0;

  const inserted = await runInTransaction(async (client) => {
    if (shouldBeCover) {
      await client.query(
        "UPDATE project_images SET is_cover = FALSE WHERE project_id = $1",
        [projectId]
      );
    }

    const { rows: maxRows } = await client.query(
      "SELECT COALESCE(MAX(display_order), 0)::int AS max_order FROM project_images WHERE project_id = $1",
      [projectId]
    );
    const nextOrder = (maxRows[0]?.max_order ?? 0) + 1;

    const { rows } = await client.query(
      `INSERT INTO project_images (
        project_id, image_url, storage_path, alt_text, caption, display_order, is_cover
      ) VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING *`,
      [
        projectId,
        uploaded.publicUrl,
        uploaded.storagePath,
        meta.altText || `${project.title} screenshot`,
        meta.caption || "",
        nextOrder,
        shouldBeCover,
      ]
    );

    await client.query("UPDATE projects SET updated_at = NOW() WHERE id = $1", [
      projectId,
    ]);

    return rows[0];
  });

  return mapProjectImageRow(inserted);
}

export async function updateProjectImage(
  projectId,
  imageId,
  meta = {},
  { dbQuery = query, runInTransaction = withTransaction } = {}
) {
  const { rows: existingRows } = await dbQuery(
    "SELECT * FROM project_images WHERE id = $1 AND project_id = $2 LIMIT 1",
    [imageId, projectId]
  );
  if (!existingRows.length) {
    throw new AppError(404, "Project image not found", null, "IMAGE_NOT_FOUND");
  }

  const updated = await runInTransaction(async (client) => {
    if (meta.isCover === true) {
      await client.query(
        "UPDATE project_images SET is_cover = FALSE WHERE project_id = $1",
        [projectId]
      );
    }

    const curr = existingRows[0];
    const { rows } = await client.query(
      `UPDATE project_images
       SET alt_text = $1,
           caption = $2,
           is_cover = $3
       WHERE id = $4 AND project_id = $5
       RETURNING *`,
      [
        meta.altText ?? curr.alt_text,
        meta.caption ?? curr.caption,
        meta.isCover ?? curr.is_cover,
        imageId,
        projectId,
      ]
    );

    return rows[0];
  });

  return mapProjectImageRow(updated);
}

export async function deleteProjectImage(
  projectId,
  imageId,
  { dbQuery = query, removeStorage = deleteFromStorage } = {}
) {
  const { rows } = await dbQuery(
    `DELETE FROM project_images
     WHERE id = $1 AND project_id = $2
     RETURNING id, storage_path, is_cover`,
    [imageId, projectId]
  );

  if (!rows.length) {
    throw new AppError(404, "Project image not found", null, "IMAGE_NOT_FOUND");
  }

  const deleted = rows[0];

  if (deleted.is_cover) {
    await dbQuery(
      `UPDATE project_images
       SET is_cover = TRUE
       WHERE id = (
         SELECT id FROM project_images
         WHERE project_id = $1
         ORDER BY display_order ASC, created_at ASC
         LIMIT 1
       )`,
      [projectId]
    );
  }

  await dbQuery("UPDATE projects SET updated_at = NOW() WHERE id = $1", [
    projectId,
  ]);

  if (deleted.storage_path) {
    await removeStorage(deleted.storage_path);
  }

  return { deletedImageId: imageId };
}
