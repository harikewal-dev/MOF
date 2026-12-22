-- Medical Office Force CMS schema. Safe to run repeatedly.

CREATE TABLE IF NOT EXISTS users (
  id            SERIAL PRIMARY KEY,
  email         TEXT NOT NULL UNIQUE,
  name          TEXT NOT NULL DEFAULT '',
  password_hash TEXT NOT NULL,
  role          TEXT NOT NULL DEFAULT 'editor' CHECK (role IN ('admin', 'publisher', 'editor')),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS pages (
  id               SERIAL PRIMARY KEY,
  slug             TEXT NOT NULL UNIQUE,
  title            TEXT NOT NULL DEFAULT '',
  meta_title       TEXT NOT NULL DEFAULT '',
  meta_description TEXT NOT NULL DEFAULT '',
  html             TEXT NOT NULL DEFAULT '',
  head_html        TEXT NOT NULL DEFAULT '',
  status           TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('published', 'draft')),
  noindex          BOOLEAN NOT NULL DEFAULT false,
  source           TEXT NOT NULL DEFAULT 'template',
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_by       TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS page_versions (
  id               SERIAL PRIMARY KEY,
  page_id          INTEGER NOT NULL REFERENCES pages(id) ON DELETE CASCADE,
  title            TEXT NOT NULL DEFAULT '',
  meta_title       TEXT NOT NULL DEFAULT '',
  meta_description TEXT NOT NULL DEFAULT '',
  html             TEXT NOT NULL DEFAULT '',
  note             TEXT NOT NULL DEFAULT '',
  created_by       TEXT NOT NULL DEFAULT '',
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS page_versions_page_idx ON page_versions(page_id, created_at DESC);

CREATE TABLE IF NOT EXISTS posts (
  id               SERIAL PRIMARY KEY,
  slug             TEXT NOT NULL UNIQUE,
  title            TEXT NOT NULL DEFAULT '',
  excerpt          TEXT NOT NULL DEFAULT '',
  body_format      TEXT NOT NULL DEFAULT 'markdown' CHECK (body_format IN ('markdown', 'html')),
  body_markdown    TEXT NOT NULL DEFAULT '',
  body_html        TEXT NOT NULL DEFAULT '',
  featured_image   TEXT NOT NULL DEFAULT '',
  featured_alt     TEXT NOT NULL DEFAULT '',
  author_name      TEXT NOT NULL DEFAULT '',
  categories       TEXT[] NOT NULL DEFAULT '{}',
  tags             TEXT[] NOT NULL DEFAULT '{}',
  meta_title       TEXT NOT NULL DEFAULT '',
  meta_description TEXT NOT NULL DEFAULT '',
  status           TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'pending', 'published')),
  source           TEXT NOT NULL DEFAULT 'manual' CHECK (source IN ('manual', 'ai', 'wordpress')),
  wp_id            INTEGER,
  published_at     TIMESTAMPTZ,
  created_by       TEXT NOT NULL DEFAULT '',
  reviewed_by      TEXT NOT NULL DEFAULT '',
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS posts_status_idx ON posts(status, published_at DESC);

CREATE TABLE IF NOT EXISTS jobs (
  id               SERIAL PRIMARY KEY,
  slug             TEXT NOT NULL UNIQUE,
  title            TEXT NOT NULL DEFAULT '',
  department       TEXT NOT NULL DEFAULT '',
  location_type    TEXT NOT NULL DEFAULT 'Remote' CHECK (location_type IN ('Remote', 'Hybrid', 'On-site')),
  location         TEXT NOT NULL DEFAULT '',
  employment_type  TEXT NOT NULL DEFAULT 'Full-time',
  summary          TEXT NOT NULL DEFAULT '',
  description_html TEXT NOT NULL DEFAULT '',
  apply_method     TEXT NOT NULL DEFAULT 'form' CHECK (apply_method IN ('form', 'link')),
  apply_url        TEXT NOT NULL DEFAULT '',
  status           TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('open', 'closed', 'draft')),
  wp_id            INTEGER,
  posted_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS job_applications (
  id           SERIAL PRIMARY KEY,
  job_id       INTEGER REFERENCES jobs(id) ON DELETE SET NULL,
  job_title    TEXT NOT NULL DEFAULT '',
  name         TEXT NOT NULL,
  email        TEXT NOT NULL,
  phone        TEXT NOT NULL DEFAULT '',
  linkedin     TEXT NOT NULL DEFAULT '',
  resume_url   TEXT NOT NULL DEFAULT '',
  cover_letter TEXT NOT NULL DEFAULT '',
  status       TEXT NOT NULL DEFAULT 'new',
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS leads (
  id          SERIAL PRIMARY KEY,
  request_id  TEXT UNIQUE,
  name        TEXT NOT NULL DEFAULT '',
  email       TEXT NOT NULL DEFAULT '',
  phone       TEXT NOT NULL DEFAULT '',
  practice    TEXT NOT NULL DEFAULT '',
  service     TEXT NOT NULL DEFAULT '',
  page        TEXT NOT NULL DEFAULT '',
  data        JSONB NOT NULL DEFAULT '{}'::jsonb,
  delivery    JSONB NOT NULL DEFAULT '{}'::jsonb,
  status      TEXT NOT NULL DEFAULT 'new',
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS settings (
  key        TEXT PRIMARY KEY,
  value      JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS redirects (
  id          SERIAL PRIMARY KEY,
  source      TEXT NOT NULL UNIQUE,
  destination TEXT NOT NULL,
  code        INTEGER NOT NULL DEFAULT 301 CHECK (code IN (301, 302)),
  hits        INTEGER NOT NULL DEFAULT 0,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS media (
  id         SERIAL PRIMARY KEY,
  source_url TEXT UNIQUE,
  url        TEXT NOT NULL,
  filename   TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE media ADD COLUMN IF NOT EXISTS content_type TEXT NOT NULL DEFAULT '';
ALTER TABLE media ADD COLUMN IF NOT EXISTS size BIGINT NOT NULL DEFAULT 0;
ALTER TABLE media ADD COLUMN IF NOT EXISTS uploaded_by TEXT NOT NULL DEFAULT '';
ALTER TABLE media ADD COLUMN IF NOT EXISTS title TEXT NOT NULL DEFAULT '';

-- ── Multiple websites ───────────────────────────────────────────────────────────
-- Site 1 is Medical Office Force (the default site). Every page, post, job, lead, file, redirect and setting belongs to one site.
CREATE TABLE IF NOT EXISTS sites (
  id          SERIAL PRIMARY KEY,
  slug        TEXT NOT NULL UNIQUE,
  name        TEXT NOT NULL,
  domains     TEXT[] NOT NULL DEFAULT '{}',   -- first one is the live address
  status      TEXT NOT NULL DEFAULT 'draft',  -- draft (preview only) | live | archived
  is_default  BOOLEAN NOT NULL DEFAULT false,
  theme       JSONB NOT NULL DEFAULT '{}',    -- { mode: 'mof' | 'custom', css, headHtml, headerHtml, footerHtml, bodyEndHtml, fontsHref, favicon }
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
INSERT INTO sites (id, slug, name, status, is_default, theme)
  VALUES (1, 'medical-office-force', 'Medical Office Force', 'live', true, '{"mode":"mof"}')
  ON CONFLICT (id) DO NOTHING;
SELECT setval('sites_id_seq', GREATEST((SELECT max(id) FROM sites), 1));

ALTER TABLE pages            ADD COLUMN IF NOT EXISTS site_id INTEGER NOT NULL DEFAULT 1 REFERENCES sites(id);
ALTER TABLE posts            ADD COLUMN IF NOT EXISTS site_id INTEGER NOT NULL DEFAULT 1 REFERENCES sites(id);
ALTER TABLE jobs             ADD COLUMN IF NOT EXISTS site_id INTEGER NOT NULL DEFAULT 1 REFERENCES sites(id);
ALTER TABLE job_applications ADD COLUMN IF NOT EXISTS site_id INTEGER NOT NULL DEFAULT 1 REFERENCES sites(id);
ALTER TABLE leads            ADD COLUMN IF NOT EXISTS site_id INTEGER NOT NULL DEFAULT 1 REFERENCES sites(id);
ALTER TABLE media            ADD COLUMN IF NOT EXISTS site_id INTEGER NOT NULL DEFAULT 1 REFERENCES sites(id);
ALTER TABLE redirects        ADD COLUMN IF NOT EXISTS site_id INTEGER NOT NULL DEFAULT 1 REFERENCES sites(id);
ALTER TABLE settings         ADD COLUMN IF NOT EXISTS site_id INTEGER NOT NULL DEFAULT 1 REFERENCES sites(id);
-- Team members see every site (site_ids NULL). Client logins list the sites they may edit.
ALTER TABLE users            ADD COLUMN IF NOT EXISTS site_ids INTEGER[];

-- The same address may exist once per site.
ALTER TABLE pages     DROP CONSTRAINT IF EXISTS pages_slug_key;
ALTER TABLE posts     DROP CONSTRAINT IF EXISTS posts_slug_key;
ALTER TABLE jobs      DROP CONSTRAINT IF EXISTS jobs_slug_key;
ALTER TABLE redirects DROP CONSTRAINT IF EXISTS redirects_source_key;
ALTER TABLE media     DROP CONSTRAINT IF EXISTS media_source_url_key;
CREATE UNIQUE INDEX IF NOT EXISTS pages_site_slug_uq     ON pages (site_id, slug);
CREATE UNIQUE INDEX IF NOT EXISTS posts_site_slug_uq     ON posts (site_id, slug);
CREATE UNIQUE INDEX IF NOT EXISTS jobs_site_slug_uq      ON jobs (site_id, slug);
CREATE UNIQUE INDEX IF NOT EXISTS redirects_site_src_uq  ON redirects (site_id, source);
CREATE UNIQUE INDEX IF NOT EXISTS media_site_source_uq   ON media (site_id, source_url);
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'settings_pkey'
             AND pg_get_constraintdef(oid) = 'PRIMARY KEY (key)') THEN
    ALTER TABLE settings DROP CONSTRAINT settings_pkey;
    ALTER TABLE settings ADD PRIMARY KEY (site_id, key);
  END IF;
END $$;
CREATE INDEX IF NOT EXISTS leads_site_idx ON leads (site_id, created_at DESC);

-- ── Audit log (HIPAA audit controls): who changed what in the dashboard, and when ─────────────
CREATE TABLE IF NOT EXISTS audit_log (
  id         BIGSERIAL PRIMARY KEY,
  at         TIMESTAMPTZ NOT NULL DEFAULT now(),
  user_id    INTEGER,
  user_email TEXT NOT NULL DEFAULT '',
  site_id    INTEGER,
  method     TEXT NOT NULL,
  path       TEXT NOT NULL,
  status     INTEGER NOT NULL,
  ip         TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS audit_log_at_idx ON audit_log (at DESC);


-- Page SEO extras (focus keyword, canonical override, page CSS) and sign-in lockout.
ALTER TABLE pages ADD COLUMN IF NOT EXISTS focus_keyword TEXT NOT NULL DEFAULT '';
ALTER TABLE pages ADD COLUMN IF NOT EXISTS canonical_url TEXT NOT NULL DEFAULT '';
ALTER TABLE pages ADD COLUMN IF NOT EXISTS page_css TEXT NOT NULL DEFAULT '';
ALTER TABLE users ADD COLUMN IF NOT EXISTS failed_logins INTEGER NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN IF NOT EXISTS locked_until TIMESTAMPTZ;
CREATE INDEX IF NOT EXISTS audit_log_user_idx ON audit_log (user_email, at DESC);


-- Clinician sign-off for AI-written content (healthcare compliance).
ALTER TABLE users ADD COLUMN IF NOT EXISTS is_reviewer BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE users ADD COLUMN IF NOT EXISTS reviewer_title TEXT NOT NULL DEFAULT '';
ALTER TABLE pages ADD COLUMN IF NOT EXISTS ai_content BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE pages ADD COLUMN IF NOT EXISTS pending_html TEXT;
ALTER TABLE pages ADD COLUMN IF NOT EXISTS review_hash TEXT;
ALTER TABLE pages ADD COLUMN IF NOT EXISTS reviewed_by TEXT;
ALTER TABLE pages ADD COLUMN IF NOT EXISTS reviewed_at TIMESTAMPTZ;
ALTER TABLE pages ADD COLUMN IF NOT EXISTS review_note TEXT NOT NULL DEFAULT '';
ALTER TABLE posts ADD COLUMN IF NOT EXISTS ai_content BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE posts ADD COLUMN IF NOT EXISTS med_review_hash TEXT;
ALTER TABLE posts ADD COLUMN IF NOT EXISTS med_reviewed_by TEXT;
ALTER TABLE posts ADD COLUMN IF NOT EXISTS med_reviewed_at TIMESTAMPTZ;
ALTER TABLE posts ADD COLUMN IF NOT EXISTS med_review_note TEXT NOT NULL DEFAULT '';
-- AI drafts that are not live yet need sign-off before publishing; content already live is left as it is.
UPDATE pages SET ai_content = true WHERE source = 'ai' AND status <> 'published' AND ai_content = false AND review_hash IS NULL;
UPDATE posts SET ai_content = true WHERE source = 'ai' AND status <> 'published' AND ai_content = false AND med_review_hash IS NULL;

-- Private preview links for draft websites: anyone with the link can view the site until it expires or is turned off.
CREATE TABLE IF NOT EXISTS share_links (
  id          SERIAL PRIMARY KEY,
  site_id     INTEGER NOT NULL REFERENCES sites(id) ON DELETE CASCADE,
  token_hash  TEXT NOT NULL UNIQUE,
  label       TEXT NOT NULL DEFAULT '',
  expires_at  TIMESTAMPTZ NOT NULL,
  created_by  TEXT NOT NULL DEFAULT '',
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  revoked_at  TIMESTAMPTZ,
  views       INTEGER NOT NULL DEFAULT 0,
  last_view   TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS share_links_site_idx ON share_links (site_id);

-- Section-limited logins: NULL = every part of the dashboard; otherwise only the listed parts (pages, blog, jobs, leads, testimonials, menus).
ALTER TABLE users ADD COLUMN IF NOT EXISTS sections TEXT[];
