-- 001_initial_schema.sql
-- Normalized PostgreSQL schema for Dynamic Portfolio CMS

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Automatically keep updated_at fresh on row updates
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 1. Admin Users (private CMS access only; no public registration)
CREATE TABLE IF NOT EXISTS admin_users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email VARCHAR(255) NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  name VARCHAR(120) NOT NULL DEFAULT 'Administrator',
  role VARCHAR(32) NOT NULL DEFAULT 'admin' CHECK (role IN ('admin')),
  token_version INTEGER NOT NULL DEFAULT 1 CHECK (token_version >= 1),
  last_login_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS trg_admin_users_updated_at ON admin_users;
CREATE TRIGGER trg_admin_users_updated_at
  BEFORE UPDATE ON admin_users
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- 2. Projects
CREATE TABLE IF NOT EXISTS projects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug VARCHAR(140) NOT NULL UNIQUE,
  title VARCHAR(180) NOT NULL,
  subtitle VARCHAR(260) NOT NULL DEFAULT '',
  category VARCHAR(80) NOT NULL DEFAULT 'Full-Stack',
  categories TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  featured BOOLEAN NOT NULL DEFAULT FALSE,
  published BOOLEAN NOT NULL DEFAULT TRUE,
  display_order INTEGER NOT NULL DEFAULT 0,
  card_summary TEXT NOT NULL DEFAULT '',
  summary TEXT NOT NULL DEFAULT '',
  highlights JSONB NOT NULL DEFAULT '[]'::jsonb,
  stack TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  preview_theme VARCHAR(60) NOT NULL DEFAULT 'campus',
  repo_url TEXT NOT NULL DEFAULT '',
  demo_url TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_projects_published_order
  ON projects (published, display_order ASC, created_at ASC);

CREATE INDEX IF NOT EXISTS idx_projects_featured
  ON projects (featured) WHERE published = TRUE;

DROP TRIGGER IF EXISTS trg_projects_updated_at ON projects;
CREATE TRIGGER trg_projects_updated_at
  BEFORE UPDATE ON projects
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- 3. Project Images (hosted in Supabase Storage or static fallback paths)
CREATE TABLE IF NOT EXISTS project_images (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  image_url TEXT NOT NULL,
  storage_path TEXT NOT NULL DEFAULT '',
  alt_text VARCHAR(300) NOT NULL DEFAULT '',
  caption VARCHAR(300) NOT NULL DEFAULT '',
  display_order INTEGER NOT NULL DEFAULT 0,
  is_cover BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_project_images_project_order
  ON project_images (project_id, display_order ASC, created_at ASC);

DROP TRIGGER IF EXISTS trg_project_images_updated_at ON project_images;
CREATE TRIGGER trg_project_images_updated_at
  BEFORE UPDATE ON project_images
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- 4. Skills (powers both the tech marquee and core competency levels)
CREATE TABLE IF NOT EXISTS skills (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug VARCHAR(120) NOT NULL UNIQUE,
  name VARCHAR(140) NOT NULL,
  icon_key VARCHAR(60) NOT NULL DEFAULT 'code',
  category VARCHAR(80) NOT NULL DEFAULT 'General',
  skill_type VARCHAR(24) NOT NULL DEFAULT 'both'
    CHECK (skill_type IN ('marquee', 'competency', 'both')),
  proficiency INTEGER NOT NULL DEFAULT 75 CHECK (proficiency >= 0 AND proficiency <= 100),
  accent VARCHAR(24) NOT NULL DEFAULT 'peach'
    CHECK (accent IN ('peach', 'coral', 'emerald')),
  display_order INTEGER NOT NULL DEFAULT 0,
  is_visible BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_skills_visible_order
  ON skills (is_visible, display_order ASC, created_at ASC);

CREATE INDEX IF NOT EXISTS idx_skills_category
  ON skills (category);

DROP TRIGGER IF EXISTS trg_skills_updated_at ON skills;
CREATE TRIGGER trg_skills_updated_at
  BEFORE UPDATE ON skills
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- 5. Journey (timeline milestones)
CREATE TABLE IF NOT EXISTS journey (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug VARCHAR(120) NOT NULL UNIQUE,
  milestone_label VARCHAR(80) NOT NULL DEFAULT '',
  status VARCHAR(60) NOT NULL DEFAULT 'COMPLETED',
  date_label VARCHAR(80) NOT NULL DEFAULT '',
  icon_key VARCHAR(60) NOT NULL DEFAULT 'code',
  tone VARCHAR(32) NOT NULL DEFAULT 'slate'
    CHECK (tone IN ('slate', 'coral', 'indigo', 'emerald', 'amber', 'rose')),
  eyebrow VARCHAR(140) NOT NULL DEFAULT '',
  title VARCHAR(200) NOT NULL,
  paragraphs JSONB NOT NULL DEFAULT '[]'::jsonb,
  projects JSONB NOT NULL DEFAULT '[]'::jsonb,
  technologies TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  display_order INTEGER NOT NULL DEFAULT 0,
  is_visible BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_journey_visible_order
  ON journey (is_visible, display_order ASC, created_at ASC);

DROP TRIGGER IF EXISTS trg_journey_updated_at ON journey;
CREATE TRIGGER trg_journey_updated_at
  BEFORE UPDATE ON journey
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- 6. Profile (singleton portfolio identity, hero, lanyard, and resume metadata)
CREATE TABLE IF NOT EXISTS profile (
  id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  brand VARCHAR(80) NOT NULL DEFAULT 'Tiruneh G',
  brand_primary VARCHAR(60) NOT NULL DEFAULT 'Tiruneh',
  brand_accent VARCHAR(20) NOT NULL DEFAULT 'G',
  initials VARCHAR(10) NOT NULL DEFAULT 'TG',
  name VARCHAR(120) NOT NULL DEFAULT 'Tiruneh Getachew',
  short_name VARCHAR(60) NOT NULL DEFAULT 'Tiru',
  role VARCHAR(120) NOT NULL DEFAULT 'Full-Stack Developer',
  eyebrow VARCHAR(120) NOT NULL DEFAULT 'WELCOME TO MY WORLD',
  greeting_prefix VARCHAR(80) NOT NULL DEFAULT 'Hello, I''m',
  greeting_name VARCHAR(80) NOT NULL DEFAULT 'Tiruneh.',
  headline VARCHAR(160) NOT NULL DEFAULT 'Full-Stack Developer',
  summary TEXT NOT NULL DEFAULT '',
  primary_cta_label VARCHAR(80) NOT NULL DEFAULT 'Explore My Projects',
  primary_cta_href VARCHAR(120) NOT NULL DEFAULT '#projects',
  secondary_cta_label VARCHAR(80) NOT NULL DEFAULT 'Contact Me',
  secondary_cta_href VARCHAR(120) NOT NULL DEFAULT '#contact',
  photo_url TEXT NOT NULL DEFAULT '/part4/i1.png',
  photo_storage_path TEXT NOT NULL DEFAULT '',
  qr_code_url TEXT NOT NULL DEFAULT '/qrcode.png',
  lanyard_tag VARCHAR(120) NOT NULL DEFAULT 'TIRUNEH G • FULL-STACK DEV',
  badge_number VARCHAR(32) NOT NULL DEFAULT '#01',
  badge_issued_text VARCHAR(120) NOT NULL DEFAULT 'Issued 2026 • Full-Stack Dev',
  badge_hint VARCHAR(160) NOT NULL DEFAULT 'Drag, swing or click badge to flip',
  hero_stats JSONB NOT NULL DEFAULT '[]'::jsonb,
  phone VARCHAR(60) NOT NULL DEFAULT '',
  email VARCHAR(255) NOT NULL DEFAULT '',
  location VARCHAR(160) NOT NULL DEFAULT '',
  availability VARCHAR(160) NOT NULL DEFAULT '',
  resume_url TEXT NOT NULL DEFAULT '',
  resume_storage_path TEXT NOT NULL DEFAULT '',
  resume_file_name VARCHAR(255) NOT NULL DEFAULT 'Tiruneh-Getachew-Resume.pdf',
  resume_file_size VARCHAR(60) NOT NULL DEFAULT '',
  resume_visible BOOLEAN NOT NULL DEFAULT TRUE,
  resume_cta_heading VARCHAR(200) NOT NULL DEFAULT 'Want to inspect the complete CV?',
  resume_cta_description TEXT NOT NULL DEFAULT '',
  resume_highlights JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS trg_profile_updated_at ON profile;
CREATE TRIGGER trg_profile_updated_at
  BEFORE UPDATE ON profile
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- 7. Social Links
CREATE TABLE IF NOT EXISTS social_links (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  platform VARCHAR(60) NOT NULL,
  label VARCHAR(100) NOT NULL,
  handle VARCHAR(120) NOT NULL DEFAULT '',
  url TEXT NOT NULL,
  icon_key VARCHAR(60) NOT NULL DEFAULT 'link',
  placement VARCHAR(24) NOT NULL DEFAULT 'all'
    CHECK (placement IN ('navbar', 'hero', 'footer', 'all')),
  display_order INTEGER NOT NULL DEFAULT 0,
  is_visible BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_social_links_visible_order
  ON social_links (is_visible, display_order ASC, created_at ASC);

DROP TRIGGER IF EXISTS trg_social_links_updated_at ON social_links;
CREATE TRIGGER trg_social_links_updated_at
  BEFORE UPDATE ON social_links
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- 8. Site Settings (singleton global settings, SEO, section visibility, navigation labels)
CREATE TABLE IF NOT EXISTS site_settings (
  id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  site_title VARCHAR(180) NOT NULL DEFAULT 'Tiruneh Getachew | Full-Stack Developer',
  meta_description TEXT NOT NULL DEFAULT '',
  og_image_url TEXT NOT NULL DEFAULT '',
  footer_text VARCHAR(240) NOT NULL DEFAULT '',
  footer_subtext VARCHAR(240) NOT NULL DEFAULT '',
  contact_email VARCHAR(255) NOT NULL DEFAULT '',
  section_visibility JSONB NOT NULL DEFAULT '{"hero":true,"skills":true,"projects":true,"journey":true,"resume":true,"contact":true}'::jsonb,
  navigation_labels JSONB NOT NULL DEFAULT '[]'::jsonb,
  section_meta JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS trg_site_settings_updated_at ON site_settings;
CREATE TRIGGER trg_site_settings_updated_at
  BEFORE UPDATE ON site_settings
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- 9. Contact Messages
CREATE TABLE IF NOT EXISTS contact_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(120) NOT NULL,
  email VARCHAR(255) NOT NULL,
  subject VARCHAR(200) NOT NULL,
  message TEXT NOT NULL,
  status VARCHAR(24) NOT NULL DEFAULT 'unread'
    CHECK (status IN ('unread', 'read', 'archived')),
  ip_hash VARCHAR(128) NOT NULL DEFAULT '',
  user_agent VARCHAR(300) NOT NULL DEFAULT '',
  read_at TIMESTAMPTZ,
  archived_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_contact_messages_status_created
  ON contact_messages (status, created_at DESC);

DROP TRIGGER IF EXISTS trg_contact_messages_updated_at ON contact_messages;
CREATE TRIGGER trg_contact_messages_updated_at
  BEFORE UPDATE ON contact_messages
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();
