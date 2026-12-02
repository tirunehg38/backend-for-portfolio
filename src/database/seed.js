import path from "node:path";
import { fileURLToPath } from "node:url";
import { closePool, withTransaction } from "./pool.js";
import { runMigrations } from "./migrate.js";
import { seedAdminFromEnv } from "./seedAdmin.js";
import {
  defaultJourney,
  defaultProfile,
  defaultProjects,
  defaultSiteSettings,
  defaultSkills,
  defaultSocialLinks,
} from "./defaultData.js";

export async function seedPortfolioData() {
  await runMigrations();

  await withTransaction(async (client) => {
    // 1. Profile (singleton id=1)
    await client.query(
      `INSERT INTO profile (
        id, brand, brand_primary, brand_accent, initials, name, short_name, role,
        eyebrow, greeting_prefix, greeting_name, headline, summary,
        primary_cta_label, primary_cta_href, secondary_cta_label, secondary_cta_href,
        photo_url, photo_storage_path, qr_code_url, lanyard_tag, badge_number,
        badge_issued_text, badge_hint, hero_stats, phone, email, location, availability,
        resume_url, resume_storage_path, resume_file_name, resume_file_size,
        resume_visible, resume_cta_heading, resume_cta_description, resume_highlights
      ) VALUES (
        1, $1, $2, $3, $4, $5, $6, $7,
        $8, $9, $10, $11, $12,
        $13, $14, $15, $16,
        $17, $18, $19, $20, $21,
        $22, $23, $24::jsonb, $25, $26, $27, $28,
        $29, $30, $31, $32,
        $33, $34, $35, $36::jsonb
      ) ON CONFLICT (id) DO NOTHING`,
      [
        defaultProfile.brand,
        defaultProfile.brand_primary,
        defaultProfile.brand_accent,
        defaultProfile.initials,
        defaultProfile.name,
        defaultProfile.short_name,
        defaultProfile.role,
        defaultProfile.eyebrow,
        defaultProfile.greeting_prefix,
        defaultProfile.greeting_name,
        defaultProfile.headline,
        defaultProfile.summary,
        defaultProfile.primary_cta_label,
        defaultProfile.primary_cta_href,
        defaultProfile.secondary_cta_label,
        defaultProfile.secondary_cta_href,
        defaultProfile.photo_url,
        defaultProfile.photo_storage_path,
        defaultProfile.qr_code_url,
        defaultProfile.lanyard_tag,
        defaultProfile.badge_number,
        defaultProfile.badge_issued_text,
        defaultProfile.badge_hint,
        JSON.stringify(defaultProfile.hero_stats),
        defaultProfile.phone,
        defaultProfile.email,
        defaultProfile.location,
        defaultProfile.availability,
        defaultProfile.resume_url,
        defaultProfile.resume_storage_path,
        defaultProfile.resume_file_name,
        defaultProfile.resume_file_size,
        defaultProfile.resume_visible,
        defaultProfile.resume_cta_heading,
        defaultProfile.resume_cta_description,
        JSON.stringify(defaultProfile.resume_highlights),
      ]
    );

    // 2. Site Settings (singleton id=1)
    await client.query(
      `INSERT INTO site_settings (
        id, site_title, meta_description, og_image_url, footer_text, footer_subtext,
        contact_email, section_visibility, navigation_labels, section_meta
      ) VALUES (
        1, $1, $2, $3, $4, $5, $6, $7::jsonb, $8::jsonb, $9::jsonb
      ) ON CONFLICT (id) DO NOTHING`,
      [
        defaultSiteSettings.site_title,
        defaultSiteSettings.meta_description,
        defaultSiteSettings.og_image_url,
        defaultSiteSettings.footer_text,
        defaultSiteSettings.footer_subtext,
        defaultSiteSettings.contact_email,
        JSON.stringify(defaultSiteSettings.section_visibility),
        JSON.stringify(defaultSiteSettings.navigation_labels),
        JSON.stringify(defaultSiteSettings.section_meta),
      ]
    );

    // 3. Social Links (only seed if empty)
    const { rows: existingSocial } = await client.query(
      "SELECT COUNT(*)::int AS count FROM social_links"
    );
    if (existingSocial[0].count === 0) {
      for (const link of defaultSocialLinks) {
        await client.query(
          `INSERT INTO social_links (
            platform, label, handle, url, icon_key, placement, display_order, is_visible
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
          [
            link.platform,
            link.label,
            link.handle,
            link.url,
            link.icon_key,
            link.placement,
            link.display_order,
            link.is_visible,
          ]
        );
      }
    }

    // 4. Projects + Images (upsert by slug)
    for (const proj of defaultProjects) {
      const { rows } = await client.query(
        `INSERT INTO projects (
          slug, title, subtitle, category, categories, featured, published,
          display_order, card_summary, summary, highlights, stack,
          preview_theme, repo_url, demo_url
        ) VALUES (
          $1, $2, $3, $4, $5::text[], $6, $7,
          $8, $9, $10, $11::jsonb, $12::text[],
          $13, $14, $15
        ) ON CONFLICT (slug) DO NOTHING
        RETURNING id`,
        [
          proj.slug,
          proj.title,
          proj.subtitle,
          proj.category,
          proj.categories,
          proj.featured,
          proj.published,
          proj.display_order,
          proj.card_summary,
          proj.summary,
          JSON.stringify(proj.highlights),
          proj.stack,
          proj.preview_theme,
          proj.repo_url,
          proj.demo_url,
        ]
      );

      if (rows[0]?.id && proj.images.length > 0) {
        for (const img of proj.images) {
          await client.query(
            `INSERT INTO project_images (
              project_id, image_url, storage_path, alt_text, caption, display_order, is_cover
            ) VALUES ($1, $2, '', $3, $4, $5, $6)`,
            [
              rows[0].id,
              img.image_url,
              img.alt_text,
              img.caption,
              img.display_order,
              img.is_cover,
            ]
          );
        }
      }
    }

    // 5. Skills (upsert by slug)
    for (const skill of defaultSkills) {
      await client.query(
        `INSERT INTO skills (
          slug, name, icon_key, category, skill_type, proficiency, accent, display_order, is_visible
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, TRUE)
        ON CONFLICT (slug) DO NOTHING`,
        [
          skill.slug,
          skill.name,
          skill.icon_key,
          skill.category,
          skill.skill_type,
          skill.proficiency,
          skill.accent,
          skill.display_order,
        ]
      );
    }

    // 6. Journey milestones (upsert by slug)
    for (const item of defaultJourney) {
      await client.query(
        `INSERT INTO journey (
          slug, milestone_label, status, date_label, icon_key, tone,
          eyebrow, title, paragraphs, projects, technologies, display_order, is_visible
        ) VALUES (
          $1, $2, $3, $4, $5, $6,
          $7, $8, $9::jsonb, $10::jsonb, $11::text[], $12, TRUE
        ) ON CONFLICT (slug) DO NOTHING`,
        [
          item.slug,
          item.milestone_label,
          item.status,
          item.date_label,
          item.icon_key,
          item.tone,
          item.eyebrow,
          item.title,
          JSON.stringify(item.paragraphs),
          JSON.stringify(item.projects),
          item.technologies,
          item.display_order,
        ]
      );
    }
  });

  await seedAdminFromEnv({ optional: true });
}

const isDirectRun =
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectRun) {
  seedPortfolioData()
    .then(() => {
      console.log("Portfolio database seeded successfully.");
    })
    .catch((err) => {
      console.error("Seed error:", err.message);
      process.exitCode = 1;
    })
    .finally(() => closePool());
}
