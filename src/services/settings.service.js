import { defaultSiteSettings } from "../database/defaultData.js";
import { query } from "../database/pool.js";
import { AppError } from "../utils/AppError.js";
import {
  getPublicSettings,
  mapSiteSettingsRow,
  mapSocialLinkRow,
} from "./public.service.js";

export async function getAdminSettingsBundle({ dbQuery = query } = {}) {
  const [settings, socialRes] = await Promise.all([
    getPublicSettings({ dbQuery }),
    dbQuery(
      "SELECT * FROM social_links ORDER BY display_order ASC, created_at ASC"
    ),
  ]);

  return {
    settings,
    socialLinks: socialRes.rows.map(mapSocialLinkRow),
  };
}

export async function updateSiteSettings(payload, { dbQuery = query } = {}) {
  const current = await getPublicSettings({ dbQuery });

  const { rows } = await dbQuery(
    `INSERT INTO site_settings (
      id, site_title, meta_description, og_image_url, footer_text, footer_subtext,
      contact_email, section_visibility, navigation_labels, section_meta
    ) VALUES (
      1, $1, $2, $3, $4, $5, $6, $7::jsonb, $8::jsonb, $9::jsonb
    )
    ON CONFLICT (id) DO UPDATE SET
      site_title = EXCLUDED.site_title,
      meta_description = EXCLUDED.meta_description,
      og_image_url = EXCLUDED.og_image_url,
      footer_text = EXCLUDED.footer_text,
      footer_subtext = EXCLUDED.footer_subtext,
      contact_email = EXCLUDED.contact_email,
      section_visibility = EXCLUDED.section_visibility,
      navigation_labels = EXCLUDED.navigation_labels,
      section_meta = EXCLUDED.section_meta
    RETURNING *`,
    [
      payload.siteTitle,
      payload.metaDescription ?? "",
      payload.ogImageUrl ?? "",
      payload.footerText ?? "",
      payload.footerSubtext ?? "",
      payload.contactEmail ?? "",
      JSON.stringify(
        payload.sectionVisibility ||
          current.sectionVisibility ||
          defaultSiteSettings.section_visibility
      ),
      JSON.stringify(
        payload.navigationLabels ||
          current.navigationLabels ||
          defaultSiteSettings.navigation_labels
      ),
      JSON.stringify(
        payload.sectionMeta ||
          current.sectionMeta ||
          defaultSiteSettings.section_meta
      ),
    ]
  );

  return mapSiteSettingsRow(rows[0]);
}

export async function createSocialLink(payload, { dbQuery = query } = {}) {
  let displayOrder = payload.displayOrder;
  if (displayOrder === undefined || displayOrder === null) {
    const { rows: maxRows } = await dbQuery(
      "SELECT COALESCE(MAX(display_order), 0)::int AS max_order FROM social_links"
    );
    displayOrder = (maxRows[0]?.max_order ?? 0) + 1;
  }

  const { rows } = await dbQuery(
    `INSERT INTO social_links (
      platform, label, handle, url, icon_key, placement, display_order, is_visible
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
    RETURNING *`,
    [
      payload.platform,
      payload.label,
      payload.handle || "",
      payload.url,
      payload.iconKey || "link",
      payload.placement || "all",
      displayOrder,
      payload.isVisible !== false,
    ]
  );

  return mapSocialLinkRow(rows[0]);
}

export async function updateSocialLink(id, payload, { dbQuery = query } = {}) {
  const { rows } = await dbQuery(
    `UPDATE social_links
     SET platform = $1,
         label = $2,
         handle = $3,
         url = $4,
         icon_key = $5,
         placement = $6,
         display_order = COALESCE($7, display_order),
         is_visible = $8
     WHERE id = $9
     RETURNING *`,
    [
      payload.platform,
      payload.label,
      payload.handle || "",
      payload.url,
      payload.iconKey || "link",
      payload.placement || "all",
      payload.displayOrder ?? null,
      Boolean(payload.isVisible),
      id,
    ]
  );

  if (!rows.length) {
    throw new AppError(404, "Social link not found", null, "SOCIAL_LINK_NOT_FOUND");
  }

  return mapSocialLinkRow(rows[0]);
}

export async function deleteSocialLink(id, { dbQuery = query } = {}) {
  const { rows } = await dbQuery(
    "DELETE FROM social_links WHERE id = $1 RETURNING id",
    [id]
  );
  if (!rows.length) {
    throw new AppError(404, "Social link not found", null, "SOCIAL_LINK_NOT_FOUND");
  }
  return { deletedId: id };
}
