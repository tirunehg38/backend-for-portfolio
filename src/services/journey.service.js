import { query, withTransaction } from "../database/pool.js";
import { AppError } from "../utils/AppError.js";
import { slugifyTitle } from "./project.service.js";

export function mapJourneyRow(row) {
  return {
    id: row.id,
    slug: row.slug,
    milestone: row.milestone_label || "",
    milestoneLabel: row.milestone_label || "",
    status: row.status || "COMPLETED",
    dateLabel: row.date_label || "",
    iconKey: row.icon_key || "code",
    tone: row.tone || "slate",
    eyebrow: row.eyebrow || "",
    title: row.title,
    paragraphs: Array.isArray(row.paragraphs) ? row.paragraphs : [],
    projects: Array.isArray(row.projects) ? row.projects : [],
    technologies: Array.isArray(row.technologies) ? row.technologies : [],
    displayOrder: row.display_order ?? 0,
    isVisible: Boolean(row.is_visible),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

async function ensureUniqueJourneySlug(desiredSlug, excludeId = null, dbQuery = query) {
  let candidate = desiredSlug;
  let suffix = 2;

  while (true) {
    const { rows } = await dbQuery(
      `SELECT id FROM journey WHERE slug = $1 ${excludeId ? "AND id <> $2" : ""} LIMIT 1`,
      excludeId ? [candidate, excludeId] : [candidate]
    );
    if (rows.length === 0) return candidate;
    candidate = `${desiredSlug}-${suffix}`;
    suffix += 1;
  }
}

export async function listJourney(
  { onlyVisible = false } = {},
  { dbQuery = query } = {}
) {
  const whereClause = onlyVisible ? "WHERE is_visible = TRUE" : "";
  const { rows } = await dbQuery(
    `SELECT * FROM journey ${whereClause} ORDER BY display_order ASC, created_at ASC`
  );
  return rows.map(mapJourneyRow);
}

export async function createJourneyMilestone(payload, { dbQuery = query } = {}) {
  const baseSlug = payload.slug || slugifyTitle(payload.title);
  const uniqueSlug = await ensureUniqueJourneySlug(baseSlug, null, dbQuery);

  let displayOrder = payload.displayOrder;
  if (displayOrder === undefined || displayOrder === null) {
    const { rows: maxRows } = await dbQuery(
      "SELECT COALESCE(MAX(display_order), 0)::int AS max_order FROM journey"
    );
    displayOrder = (maxRows[0]?.max_order ?? 0) + 1;
  }

  const milestoneLabel =
    payload.milestoneLabel || `Milestone ${String(displayOrder).padStart(2, "0")}`;

  const { rows } = await dbQuery(
    `INSERT INTO journey (
      slug, milestone_label, status, date_label, icon_key, tone,
      eyebrow, title, paragraphs, projects, technologies, display_order, is_visible
    ) VALUES (
      $1, $2, $3, $4, $5, $6,
      $7, $8, $9::jsonb, $10::jsonb, $11::text[], $12, $13
    )
    RETURNING *`,
    [
      uniqueSlug,
      milestoneLabel,
      payload.status || "COMPLETED",
      payload.dateLabel || "",
      payload.iconKey || "code",
      payload.tone || "slate",
      payload.eyebrow || "",
      payload.title,
      JSON.stringify(payload.paragraphs || []),
      JSON.stringify(payload.projects || []),
      payload.technologies || [],
      displayOrder,
      payload.isVisible !== false,
    ]
  );

  return mapJourneyRow(rows[0]);
}

export async function updateJourneyMilestone(
  id,
  payload,
  { dbQuery = query } = {}
) {
  const { rows: existingRows } = await dbQuery(
    "SELECT * FROM journey WHERE id = $1 LIMIT 1",
    [id]
  );
  if (!existingRows.length) {
    throw new AppError(404, "Journey milestone not found", null, "MILESTONE_NOT_FOUND");
  }

  const existing = existingRows[0];
  const desiredSlug = payload.slug || slugifyTitle(payload.title);
  const uniqueSlug =
    desiredSlug === existing.slug
      ? existing.slug
      : await ensureUniqueJourneySlug(desiredSlug, id, dbQuery);

  const { rows } = await dbQuery(
    `UPDATE journey
     SET slug = $1,
         milestone_label = $2,
         status = $3,
         date_label = $4,
         icon_key = $5,
         tone = $6,
         eyebrow = $7,
         title = $8,
         paragraphs = $9::jsonb,
         projects = $10::jsonb,
         technologies = $11::text[],
         display_order = $12,
         is_visible = $13
     WHERE id = $14
     RETURNING *`,
    [
      uniqueSlug,
      payload.milestoneLabel ?? existing.milestone_label,
      payload.status || "COMPLETED",
      payload.dateLabel ?? "",
      payload.iconKey || "code",
      payload.tone || "slate",
      payload.eyebrow ?? "",
      payload.title,
      JSON.stringify(payload.paragraphs || []),
      JSON.stringify(payload.projects || []),
      payload.technologies || [],
      payload.displayOrder ?? existing.display_order,
      Boolean(payload.isVisible),
      id,
    ]
  );

  return mapJourneyRow(rows[0]);
}

export async function deleteJourneyMilestone(id, { dbQuery = query } = {}) {
  const { rows } = await dbQuery(
    "DELETE FROM journey WHERE id = $1 RETURNING id",
    [id]
  );
  if (!rows.length) {
    throw new AppError(404, "Journey milestone not found", null, "MILESTONE_NOT_FOUND");
  }
  return { deletedId: id };
}

export async function reorderJourneyMilestones(
  orderedIds,
  { runInTransaction = withTransaction } = {}
) {
  await runInTransaction(async (client) => {
    for (let i = 0; i < orderedIds.length; i += 1) {
      await client.query(
        "UPDATE journey SET display_order = $1 WHERE id = $2",
        [i + 1, orderedIds[i]]
      );
    }
  });

  return listJourney();
}
