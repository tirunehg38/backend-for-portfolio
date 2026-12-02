import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  defaultJourney,
  defaultProfile,
  defaultProjects,
  defaultSiteSettings,
  defaultSkills,
  defaultSocialLinks,
} from "../src/database/defaultData.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const migrationPath = path.resolve(
  __dirname,
  "../src/migrations/001_initial_schema.sql"
);

test("001_initial_schema.sql defines all 9 required tables and key constraints", async () => {
  const sql = await fs.readFile(migrationPath, "utf8");

  const requiredTables = [
    "admin_users",
    "projects",
    "project_images",
    "skills",
    "journey",
    "profile",
    "social_links",
    "site_settings",
    "contact_messages",
  ];

  for (const table of requiredTables) {
    assert.match(
      sql,
      new RegExp(`CREATE TABLE IF NOT EXISTS\\s+${table}\\b`, "i"),
      `Missing table definition for ${table}`
    );
  }

  assert.match(sql, /REFERENCES\s+projects\(id\)\s+ON DELETE CASCADE/i);
  assert.match(sql, /idx_projects_published_order/i);
  assert.match(sql, /idx_project_images_project_order/i);
  assert.match(sql, /idx_skills_visible_order/i);
  assert.match(sql, /idx_journey_visible_order/i);
  assert.match(sql, /idx_contact_messages_status_created/i);
  assert.match(sql, /set_updated_at\(\)/i);
});

test("defaultData contains complete normalized portfolio seed records", () => {
  assert.equal(defaultProfile.name, "Tiruneh Getachew");
  assert.equal(defaultProfile.hero_stats.length, 3);
  assert.equal(defaultProfile.resume_highlights.length, 3);

  assert.equal(defaultProjects.length, 8);
  assert.ok(defaultProjects.some((p) => p.featured === true));
  assert.ok(defaultProjects.every((p) => p.slug && p.title));

  const marqueeSkills = defaultSkills.filter((s) => s.skill_type === "marquee");
  const competencySkills = defaultSkills.filter(
    (s) => s.skill_type === "competency"
  );
  assert.equal(marqueeSkills.length, 13);
  assert.equal(competencySkills.length, 9);

  assert.equal(defaultJourney.length, 6);
  assert.equal(defaultSocialLinks.length, 2);
  assert.equal(defaultSiteSettings.navigation_labels.length, 6);
});
