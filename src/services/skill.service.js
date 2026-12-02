import { query, withTransaction } from "../database/pool.js";
import { AppError } from "../utils/AppError.js";
import { slugifyTitle } from "./project.service.js";

export function mapSkillRow(row) {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    iconKey: row.icon_key || "code",
    category: row.category,
    skillType: row.skill_type || "both",
    proficiency: row.proficiency ?? 75,
    accent: row.accent || "peach",
    displayOrder: row.display_order ?? 0,
    isVisible: Boolean(row.is_visible),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

async function ensureUniqueSkillSlug(desiredSlug, excludeId = null, dbQuery = query) {
  let candidate = desiredSlug;
  let suffix = 2;

  while (true) {
    const { rows } = await dbQuery(
      `SELECT id FROM skills WHERE slug = $1 ${excludeId ? "AND id <> $2" : ""} LIMIT 1`,
      excludeId ? [candidate, excludeId] : [candidate]
    );
    if (rows.length === 0) return candidate;
    candidate = `${desiredSlug}-${suffix}`;
    suffix += 1;
  }
}

export async function listSkills(
  { onlyVisible = false, category = "" } = {},
  { dbQuery = query } = {}
) {
  const conditions = [];
  const params = [];

  if (onlyVisible) {
    conditions.push("is_visible = TRUE");
  }
  if (category && category !== "All") {
    params.push(category);
    conditions.push(`category = $${params.length}`);
  }

  const whereClause = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";

  const { rows } = await dbQuery(
    `SELECT * FROM skills ${whereClause} ORDER BY display_order ASC, created_at ASC`,
    params
  );

  return rows.map(mapSkillRow);
}

export async function createSkill(payload, { dbQuery = query } = {}) {
  const baseSlug = payload.slug || slugifyTitle(payload.name);
  const uniqueSlug = await ensureUniqueSkillSlug(baseSlug, null, dbQuery);

  let displayOrder = payload.displayOrder;
  if (displayOrder === undefined || displayOrder === null) {
    const { rows: maxRows } = await dbQuery(
      "SELECT COALESCE(MAX(display_order), 0)::int AS max_order FROM skills"
    );
    displayOrder = (maxRows[0]?.max_order ?? 0) + 1;
  }

  const { rows } = await dbQuery(
    `INSERT INTO skills (
      slug, name, icon_key, category, skill_type, proficiency, accent, display_order, is_visible
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
    RETURNING *`,
    [
      uniqueSlug,
      payload.name,
      payload.iconKey || "code",
      payload.category,
      payload.skillType || "both",
      payload.proficiency ?? 75,
      payload.accent || "peach",
      displayOrder,
      payload.isVisible !== false,
    ]
  );

  return mapSkillRow(rows[0]);
}

export async function updateSkill(id, payload, { dbQuery = query } = {}) {
  const { rows: existingRows } = await dbQuery(
    "SELECT * FROM skills WHERE id = $1 LIMIT 1",
    [id]
  );
  if (!existingRows.length) {
    throw new AppError(404, "Skill not found", null, "SKILL_NOT_FOUND");
  }

  const existing = existingRows[0];
  const desiredSlug = payload.slug || slugifyTitle(payload.name);
  const uniqueSlug =
    desiredSlug === existing.slug
      ? existing.slug
      : await ensureUniqueSkillSlug(desiredSlug, id, dbQuery);

  const { rows } = await dbQuery(
    `UPDATE skills
     SET slug = $1,
         name = $2,
         icon_key = $3,
         category = $4,
         skill_type = $5,
         proficiency = $6,
         accent = $7,
         display_order = $8,
         is_visible = $9
     WHERE id = $10
     RETURNING *`,
    [
      uniqueSlug,
      payload.name,
      payload.iconKey || "code",
      payload.category,
      payload.skillType || "both",
      payload.proficiency ?? existing.proficiency,
      payload.accent || "peach",
      payload.displayOrder ?? existing.display_order,
      Boolean(payload.isVisible),
      id,
    ]
  );

  return mapSkillRow(rows[0]);
}

export async function deleteSkill(id, { dbQuery = query } = {}) {
  const { rows } = await dbQuery(
    "DELETE FROM skills WHERE id = $1 RETURNING id",
    [id]
  );
  if (!rows.length) {
    throw new AppError(404, "Skill not found", null, "SKILL_NOT_FOUND");
  }
  return { deletedId: id };
}

export async function reorderSkills(
  orderedIds,
  { runInTransaction = withTransaction } = {}
) {
  await runInTransaction(async (client) => {
    for (let i = 0; i < orderedIds.length; i += 1) {
      await client.query(
        "UPDATE skills SET display_order = $1 WHERE id = $2",
        [i + 1, orderedIds[i]]
      );
    }
  });

  return listSkills();
}
