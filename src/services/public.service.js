import { defaultSiteSettings, defaultSocialLinks } from "../database/defaultData.js";
import { query } from "../database/pool.js";
import { listJourney } from "./journey.service.js";
import { getProfile } from "./profile.service.js";
import { listProjects } from "./project.service.js";
import { listSkills } from "./skill.service.js";

export function mapSiteSettingsRow(row) {
  const src = row || defaultSiteSettings;
  return {
    siteTitle: src.site_title,
    metaDescription: src.meta_description,
    ogImageUrl: src.og_image_url || "",
    footerText: src.footer_text || "",
    footerSubtext: src.footer_subtext || "",
    contactEmail: src.contact_email || "",
    sectionVisibility: src.section_visibility || defaultSiteSettings.section_visibility,
    navigationLabels: Array.isArray(src.navigation_labels)
      ? src.navigation_labels
      : defaultSiteSettings.navigation_labels,
    sectionMeta: src.section_meta || defaultSiteSettings.section_meta,
    updatedAt: src.updated_at ?? null,
  };
}

export function mapSocialLinkRow(row) {
  return {
    id: row.id,
    platform: row.platform,
    label: row.label,
    handle: row.handle || "",
    href: row.url,
    url: row.url,
    iconKey: row.icon_key || "link",
    placement: row.placement || "all",
    displayOrder: row.display_order ?? 0,
    isVisible: Boolean(row.is_visible),
  };
}

export async function getPublicSettings({ dbQuery = query } = {}) {
  const { rows } = await dbQuery(
    "SELECT * FROM site_settings WHERE id = 1 LIMIT 1"
  );
  return mapSiteSettingsRow(rows[0] || defaultSiteSettings);
}

export async function listPublicSocialLinks({ dbQuery = query } = {}) {
  const { rows } = await dbQuery(
    `SELECT * FROM social_links
     WHERE is_visible = TRUE
     ORDER BY display_order ASC, created_at ASC`
  );
  if (!rows.length) {
    return defaultSocialLinks.map((link, idx) => ({
      id: `default-${idx}`,
      ...link,
      href: link.url,
      iconKey: link.icon_key,
      displayOrder: link.display_order,
      isVisible: true,
    }));
  }
  return rows.map(mapSocialLinkRow);
}

export async function getPublicBootstrap({ dbQuery = query } = {}) {
  const [profile, projects, skills, journey, socialLinks, settings] =
    await Promise.all([
      getProfile({ dbQuery }),
      listProjects({ published: true }, { dbQuery }),
      listSkills({ onlyVisible: true }, { dbQuery }),
      listJourney({ onlyVisible: true }, { dbQuery }),
      listPublicSocialLinks({ dbQuery }),
      getPublicSettings({ dbQuery }),
    ]);

  return {
    profile,
    projects,
    skills,
    journey,
    socialLinks,
    settings,
  };
}
