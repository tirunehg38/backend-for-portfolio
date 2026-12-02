import { query } from "../database/pool.js";

export async function getOverviewStats({ dbQuery = query } = {}) {
  const [projectsRes, skillsRes, journeyRes, messagesRes, recentRes] =
    await Promise.all([
      dbQuery(`
        SELECT
          COUNT(*)::int AS total_projects,
          COUNT(*) FILTER (WHERE published = TRUE)::int AS published_projects,
          COUNT(*) FILTER (WHERE featured = TRUE AND published = TRUE)::int AS featured_projects
        FROM projects
      `),
      dbQuery(`
        SELECT
          COUNT(*)::int AS total_skills,
          COUNT(*) FILTER (WHERE is_visible = TRUE)::int AS visible_skills
        FROM skills
      `),
      dbQuery(`
        SELECT
          COUNT(*)::int AS total_milestones,
          COUNT(*) FILTER (WHERE is_visible = TRUE)::int AS visible_milestones
        FROM journey
      `),
      dbQuery(`
        SELECT
          COUNT(*)::int AS total_messages,
          COUNT(*) FILTER (WHERE status = 'unread')::int AS unread_messages,
          COUNT(*) FILTER (WHERE status = 'archived')::int AS archived_messages
        FROM contact_messages
      `),
      dbQuery(`
        SELECT * FROM (
          SELECT id::text AS id, 'project' AS type, title AS label,
                 CASE WHEN published THEN 'Published' ELSE 'Draft' END AS status,
                 updated_at
          FROM projects
          UNION ALL
          SELECT id::text AS id, 'skill' AS type, name AS label,
                 category AS status,
                 updated_at
          FROM skills
          UNION ALL
          SELECT id::text AS id, 'journey' AS type, title AS label,
                 status,
                 updated_at
          FROM journey
          UNION ALL
          SELECT id::text AS id, 'message' AS type, subject AS label,
                 status,
                 updated_at
          FROM contact_messages
        ) recent
        ORDER BY updated_at DESC
        LIMIT 8
      `),
    ]);

  const p = projectsRes.rows[0] || {};
  const s = skillsRes.rows[0] || {};
  const j = journeyRes.rows[0] || {};
  const m = messagesRes.rows[0] || {};

  return {
    counts: {
      totalProjects: p.total_projects ?? 0,
      publishedProjects: p.published_projects ?? 0,
      featuredProjects: p.featured_projects ?? 0,
      skillsCount: s.visible_skills ?? 0,
      totalSkillsCount: s.total_skills ?? 0,
      journeyCount: j.visible_milestones ?? 0,
      contactMessages: m.total_messages ?? 0,
      unreadMessages: m.unread_messages ?? 0,
      archivedMessages: m.archived_messages ?? 0,
    },
    recentUpdates: recentRes.rows.map((row) => ({
      id: row.id,
      type: row.type,
      label: row.label,
      status: row.status,
      updatedAt: row.updated_at,
    })),
  };
}
