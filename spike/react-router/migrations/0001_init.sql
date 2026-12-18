-- Supabase public 스키마를 D1(SQLite)로 옮긴 첫 구조입니다.
-- 시각은 모두 'YYYY-MM-DDTHH:MM:SS.sssZ'(UTC) 글자로 저장합니다. JS toISOString()과 같은 모양이라 글자 비교가 곧 시각 비교가 됩니다.
-- 참/거짓은 0과 1, jsonb와 uuid[]는 JSON 글자로 저장합니다.

CREATE TABLE articles (
  id TEXT PRIMARY KEY NOT NULL,
  thumbnail_url TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT,
  view_count INTEGER NOT NULL DEFAULT 0,
  slug TEXT,
  visibility TEXT NOT NULL DEFAULT 'public' CHECK (visibility IN ('public', 'private')),
  allow_comments INTEGER NOT NULL DEFAULT 1 CHECK (allow_comments IN (0, 1)),
  publish_at TEXT
);
CREATE UNIQUE INDEX articles_slug_idx ON articles (slug) WHERE slug IS NOT NULL;

CREATE TABLE article_translations (
  article_id TEXT NOT NULL REFERENCES articles (id) ON DELETE CASCADE,
  locale TEXT NOT NULL CHECK (locale IN ('ko', 'en', 'ja', 'fr')),
  title TEXT NOT NULL,
  description TEXT,
  content TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  PRIMARY KEY (article_id, locale)
);
CREATE INDEX article_translations_locale_article_id_idx ON article_translations (locale, article_id);

CREATE TABLE tags (
  id TEXT PRIMARY KEY NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE tag_translations (
  tag_id TEXT NOT NULL REFERENCES tags (id) ON DELETE CASCADE,
  locale TEXT NOT NULL CHECK (locale IN ('ko', 'en', 'ja', 'fr')),
  label TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  PRIMARY KEY (tag_id, locale)
);
CREATE INDEX tag_translations_locale_idx ON tag_translations (locale);

CREATE TABLE article_tags (
  article_id TEXT NOT NULL REFERENCES articles (id) ON DELETE CASCADE,
  tag_id TEXT NOT NULL REFERENCES tags (id) ON DELETE CASCADE,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  PRIMARY KEY (article_id, tag_id)
);
CREATE INDEX article_tags_tag_id_idx ON article_tags (tag_id);

CREATE TABLE article_comments (
  id TEXT PRIMARY KEY NOT NULL,
  article_id TEXT NOT NULL REFERENCES articles (id) ON DELETE CASCADE,
  parent_id TEXT REFERENCES article_comments (id) ON DELETE CASCADE,
  reply_to_comment_id TEXT REFERENCES article_comments (id) ON DELETE SET NULL,
  reply_to_author_name TEXT,
  author_name TEXT NOT NULL CHECK (length(author_name) >= 1),
  author_blog_url TEXT,
  password_hash TEXT NOT NULL,
  content TEXT NOT NULL CHECK (length(content) BETWEEN 1 AND 3000),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  deleted_at TEXT,
  CHECK (parent_id IS NULL OR parent_id <> id),
  CHECK (reply_to_comment_id IS NULL OR reply_to_comment_id <> id),
  CHECK (
    (parent_id IS NULL AND reply_to_comment_id IS NULL AND reply_to_author_name IS NULL)
    OR parent_id IS NOT NULL
  )
);
CREATE INDEX article_comments_article_root_created_idx
  ON article_comments (article_id, parent_id, created_at DESC, id DESC);
CREATE INDEX article_comments_parent_created_idx ON article_comments (parent_id, created_at, id);
CREATE INDEX article_comments_reply_to_comment_idx ON article_comments (reply_to_comment_id);

CREATE TABLE projects (
  id TEXT PRIMARY KEY NOT NULL,
  thumbnail_url TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT,
  period_start TEXT,
  period_end TEXT,
  slug TEXT,
  visibility TEXT NOT NULL DEFAULT 'public' CHECK (visibility IN ('public', 'private')),
  publish_at TEXT,
  display_order INTEGER NOT NULL DEFAULT 0,
  website_url TEXT,
  github_url TEXT
);
CREATE UNIQUE INDEX projects_slug_idx ON projects (slug) WHERE slug IS NOT NULL;
CREATE INDEX projects_display_order_publish_at_idx ON projects (display_order, publish_at DESC, id DESC);

CREATE TABLE project_translations (
  project_id TEXT NOT NULL REFERENCES projects (id) ON DELETE CASCADE,
  locale TEXT NOT NULL CHECK (locale IN ('ko', 'en', 'ja', 'fr')),
  title TEXT NOT NULL,
  description TEXT,
  content TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  PRIMARY KEY (project_id, locale)
);
CREATE INDEX project_translations_locale_idx ON project_translations (locale);

CREATE TABLE tech_stacks (
  id TEXT PRIMARY KEY NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL UNIQUE,
  category TEXT NOT NULL CHECK (category IN ('frontend', 'backend', 'infra', 'collaboration')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE project_tech_stacks (
  project_id TEXT NOT NULL REFERENCES projects (id) ON DELETE CASCADE,
  tech_stack_id TEXT NOT NULL REFERENCES tech_stacks (id) ON DELETE CASCADE,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  PRIMARY KEY (project_id, tech_stack_id)
);
CREATE INDEX project_tech_stacks_tech_stack_id_idx ON project_tech_stacks (tech_stack_id);

-- 글과 프로젝트의 임시 저장본입니다. content_id는 아직 발행 전이면 비어 있어 외래 키를 걸지 않습니다(원본과 같음).
CREATE TABLE drafts (
  id TEXT PRIMARY KEY NOT NULL,
  content_type TEXT NOT NULL CHECK (content_type IN ('article', 'project', 'resume')),
  content_id TEXT,
  title TEXT NOT NULL DEFAULT '{}' CHECK (json_valid(title)),
  content TEXT NOT NULL DEFAULT '{}' CHECK (json_valid(content)),
  tags TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(tags) AND json_type(tags) = 'array'),
  slug TEXT,
  thumbnail_url TEXT,
  visibility TEXT NOT NULL DEFAULT 'public' CHECK (visibility IN ('public', 'private')),
  allow_comments INTEGER NOT NULL DEFAULT 1 CHECK (allow_comments IN (0, 1)),
  publish_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  description TEXT NOT NULL DEFAULT '{}' CHECK (json_valid(description)),
  website_url TEXT,
  github_url TEXT
);
CREATE INDEX drafts_content_id_idx ON drafts (content_id);
CREATE INDEX drafts_content_type_idx ON drafts (content_type);

CREATE TABLE guestbook_entries (
  id TEXT PRIMARY KEY NOT NULL,
  parent_id TEXT REFERENCES guestbook_entries (id) ON DELETE CASCADE,
  author_name TEXT NOT NULL CHECK (length(trim(author_name)) BETWEEN 1 AND 40),
  author_blog_url TEXT,
  content TEXT NOT NULL CHECK (length(content) BETWEEN 1 AND 3000),
  is_secret INTEGER NOT NULL DEFAULT 0 CHECK (is_secret IN (0, 1)),
  password_hash TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  deleted_at TEXT,
  is_admin_author INTEGER NOT NULL DEFAULT 0 CHECK (is_admin_author IN (0, 1))
);
CREATE INDEX guestbook_entries_parent_created_idx ON guestbook_entries (parent_id, created_at DESC);
CREATE INDEX guestbook_entries_deleted_at_idx ON guestbook_entries (deleted_at);

CREATE TABLE pdf_download_logs (
  id TEXT PRIMARY KEY NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  asset_key TEXT NOT NULL CHECK (asset_key IN ('resume-ko', 'resume-en', 'portfolio-ko', 'portfolio-en')),
  kind TEXT NOT NULL CHECK (kind IN ('resume', 'portfolio')),
  file_locale TEXT NOT NULL CHECK (file_locale IN ('ko', 'en')),
  source TEXT NOT NULL CHECK (source IN ('resume-page', 'project-page')),
  referer TEXT,
  referer_path TEXT,
  utm_source TEXT,
  country_code TEXT CHECK (country_code IS NULL OR length(country_code) <= 2),
  device_type TEXT NOT NULL CHECK (device_type IN ('mobile', 'tablet', 'desktop', 'bot', 'unknown')),
  ip TEXT
);
CREATE INDEX pdf_download_logs_created_at_idx ON pdf_download_logs (created_at DESC);
CREATE INDEX pdf_download_logs_asset_key_created_at_idx ON pdf_download_logs (asset_key, created_at DESC);
CREATE INDEX pdf_download_logs_source_created_at_idx ON pdf_download_logs (source, created_at DESC);

CREATE TABLE resume_contents (
  locale TEXT PRIMARY KEY NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  body TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE resume_drafts (
  id TEXT PRIMARY KEY NOT NULL,
  contents TEXT NOT NULL DEFAULT '{}' CHECK (json_valid(contents)),
  pdf_file_path TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX resume_drafts_updated_at_idx ON resume_drafts (updated_at DESC);

-- 수정 시각: 원본 handle_updated_at처럼 고칠 때마다 지금 시각으로 덮습니다.
-- recursive_triggers가 꺼져 있어 안쪽 UPDATE가 이 트리거를 다시 부르지 않습니다.
-- articles는 조회수(view_count)만 바뀔 때는 덮지 않습니다. 이 값이 sitemap과 구조화 데이터의
-- 수정일로 쓰여서, 원본처럼 덮으면 글을 열 때마다 수정된 글로 보입니다.
CREATE TRIGGER articles_updated_at
AFTER UPDATE OF thumbnail_url, created_at, slug, visibility, allow_comments, publish_at ON articles
BEGIN
  UPDATE articles SET updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = NEW.id;
END;
CREATE TRIGGER article_translations_updated_at AFTER UPDATE ON article_translations BEGIN
  UPDATE article_translations SET updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
  WHERE article_id = NEW.article_id AND locale = NEW.locale;
END;
CREATE TRIGGER article_comments_updated_at AFTER UPDATE ON article_comments BEGIN
  UPDATE article_comments SET updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = NEW.id;
END;
CREATE TRIGGER projects_updated_at AFTER UPDATE ON projects BEGIN
  UPDATE projects SET updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = NEW.id;
END;
CREATE TRIGGER project_translations_updated_at AFTER UPDATE ON project_translations BEGIN
  UPDATE project_translations SET updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
  WHERE project_id = NEW.project_id AND locale = NEW.locale;
END;
CREATE TRIGGER drafts_updated_at AFTER UPDATE ON drafts BEGIN
  UPDATE drafts SET updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = NEW.id;
END;
CREATE TRIGGER guestbook_entries_updated_at AFTER UPDATE ON guestbook_entries BEGIN
  UPDATE guestbook_entries SET updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = NEW.id;
END;
CREATE TRIGGER resume_contents_updated_at AFTER UPDATE ON resume_contents BEGIN
  UPDATE resume_contents SET updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE locale = NEW.locale;
END;
CREATE TRIGGER resume_drafts_updated_at AFTER UPDATE ON resume_drafts BEGIN
  UPDATE resume_drafts SET updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = NEW.id;
END;

-- 공개된 글과 프로젝트의 주소는 바꿀 수 없습니다. 이미 퍼진 링크가 깨지지 않게 하려는 원본 규칙입니다.
CREATE TRIGGER articles_lock_published_slug BEFORE UPDATE OF slug ON articles
WHEN OLD.slug IS NOT NEW.slug
  AND OLD.visibility = 'public'
  AND (OLD.publish_at IS NULL OR OLD.publish_at <= strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
BEGIN
  SELECT RAISE(ABORT, 'slug cannot be changed after content is published');
END;
CREATE TRIGGER projects_lock_published_slug BEFORE UPDATE OF slug ON projects
WHEN OLD.slug IS NOT NEW.slug
  AND OLD.visibility = 'public'
  AND (OLD.publish_at IS NULL OR OLD.publish_at <= strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
BEGIN
  SELECT RAISE(ABORT, 'slug cannot be changed after content is published');
END;

-- 글 검색: Postgres 전문 검색 대신 FTS5 trigram을 씁니다. 띄어쓰기가 없는 한국어도 세 글자 이상이면 부분 일치로 찾습니다.
-- 원본 행의 rowid는 VACUUM 때 바뀔 수 있어, 외부 content 테이블 대신 글 id와 언어를 함께 저장하는 독립 색인으로 둡니다.
CREATE VIRTUAL TABLE article_translations_fts USING fts5(
  article_id UNINDEXED,
  locale UNINDEXED,
  title,
  description,
  content,
  tokenize = 'trigram'
);
CREATE TRIGGER article_translations_fts_insert AFTER INSERT ON article_translations BEGIN
  INSERT INTO article_translations_fts (article_id, locale, title, description, content)
  VALUES (NEW.article_id, NEW.locale, NEW.title, coalesce(NEW.description, ''), coalesce(NEW.content, ''));
END;
CREATE TRIGGER article_translations_fts_update AFTER UPDATE OF article_id, locale, title, description, content
ON article_translations BEGIN
  DELETE FROM article_translations_fts WHERE article_id = OLD.article_id AND locale = OLD.locale;
  INSERT INTO article_translations_fts (article_id, locale, title, description, content)
  VALUES (NEW.article_id, NEW.locale, NEW.title, coalesce(NEW.description, ''), coalesce(NEW.content, ''));
END;
CREATE TRIGGER article_translations_fts_delete AFTER DELETE ON article_translations BEGIN
  DELETE FROM article_translations_fts WHERE article_id = OLD.article_id AND locale = OLD.locale;
END;
