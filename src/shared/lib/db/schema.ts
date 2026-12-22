import { sql } from 'drizzle-orm';
import { integer, primaryKey, sqliteTable, text } from 'drizzle-orm/sqlite-core';

/**
 * D1 표 정의입니다. 실제 구조는 `spike/react-router/migrations/*.sql`이 만들고,
 * 이 파일은 쿼리 타입을 위해 같은 모양을 적어 둡니다. 표를 바꾸면 두 곳을 함께 고칩니다.
 *
 * 시각은 `toISOString()` 모양의 UTC 글자, 참/거짓은 0과 1, JSON은 글자로 저장합니다.
 */

/** SQL 쪽 지금 시각(ISO 문자열)입니다. 기본값과 UPDATE의 SET에 함께 씁니다. */
export const nowIso = sql`(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`;
const locale = () => text('locale', { enum: ['ko', 'en', 'ja', 'fr'] }).notNull();
const visibility = () =>
  text('visibility', { enum: ['public', 'private'] })
    .notNull()
    .default('public');

export const articles = sqliteTable('articles', {
  allowComments: integer('allow_comments', { mode: 'boolean' }).notNull().default(true),
  createdAt: text('created_at').notNull(),
  id: text('id').primaryKey(),
  publishAt: text('publish_at'),
  slug: text('slug'),
  thumbnailUrl: text('thumbnail_url'),
  updatedAt: text('updated_at'),
  viewCount: integer('view_count').notNull().default(0),
  visibility: visibility(),
});

export const articleTranslations = sqliteTable(
  'article_translations',
  {
    articleId: text('article_id').notNull(),
    content: text('content'),
    createdAt: text('created_at').notNull().default(nowIso),
    description: text('description'),
    locale: locale(),
    title: text('title').notNull(),
    updatedAt: text('updated_at').notNull().default(nowIso),
  },
  table => [primaryKey({ columns: [table.articleId, table.locale] })],
);

export const tags = sqliteTable('tags', {
  createdAt: text('created_at').notNull().default(nowIso),
  id: text('id').primaryKey(),
  slug: text('slug').notNull(),
});

export const tagTranslations = sqliteTable(
  'tag_translations',
  {
    createdAt: text('created_at').notNull().default(nowIso),
    label: text('label').notNull(),
    locale: locale(),
    tagId: text('tag_id').notNull(),
  },
  table => [primaryKey({ columns: [table.tagId, table.locale] })],
);

export const articleTags = sqliteTable(
  'article_tags',
  {
    articleId: text('article_id').notNull(),
    createdAt: text('created_at').notNull().default(nowIso),
    tagId: text('tag_id').notNull(),
  },
  table => [primaryKey({ columns: [table.articleId, table.tagId] })],
);

export const articleComments = sqliteTable('article_comments', {
  articleId: text('article_id').notNull(),
  authorBlogUrl: text('author_blog_url'),
  authorName: text('author_name').notNull(),
  content: text('content').notNull(),
  createdAt: text('created_at').notNull().default(nowIso),
  deletedAt: text('deleted_at'),
  id: text('id').primaryKey(),
  parentId: text('parent_id'),
  passwordHash: text('password_hash').notNull(),
  replyToAuthorName: text('reply_to_author_name'),
  replyToCommentId: text('reply_to_comment_id'),
  updatedAt: text('updated_at').notNull().default(nowIso),
});

export const projects = sqliteTable('projects', {
  createdAt: text('created_at').notNull(),
  displayOrder: integer('display_order').notNull().default(0),
  githubUrl: text('github_url'),
  id: text('id').primaryKey(),
  periodEnd: text('period_end'),
  periodStart: text('period_start'),
  publishAt: text('publish_at'),
  slug: text('slug'),
  thumbnailUrl: text('thumbnail_url'),
  updatedAt: text('updated_at'),
  visibility: visibility(),
  websiteUrl: text('website_url'),
});

export const projectTranslations = sqliteTable(
  'project_translations',
  {
    content: text('content'),
    createdAt: text('created_at').notNull().default(nowIso),
    description: text('description'),
    locale: locale(),
    projectId: text('project_id').notNull(),
    title: text('title').notNull(),
    updatedAt: text('updated_at').notNull().default(nowIso),
  },
  table => [primaryKey({ columns: [table.projectId, table.locale] })],
);

export const techStacks = sqliteTable('tech_stacks', {
  category: text('category', {
    enum: ['frontend', 'backend', 'infra', 'collaboration'],
  }).notNull(),
  createdAt: text('created_at').notNull().default(nowIso),
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  slug: text('slug').notNull(),
});

export const projectTechStacks = sqliteTable(
  'project_tech_stacks',
  {
    createdAt: text('created_at').notNull().default(nowIso),
    projectId: text('project_id').notNull(),
    techStackId: text('tech_stack_id').notNull(),
  },
  table => [primaryKey({ columns: [table.projectId, table.techStackId] })],
);

export const drafts = sqliteTable('drafts', {
  allowComments: integer('allow_comments', { mode: 'boolean' }).notNull().default(true),
  content: text('content', { mode: 'json' }).$type<Record<string, string>>().notNull(),
  contentId: text('content_id'),
  contentType: text('content_type', { enum: ['article', 'project', 'resume'] }).notNull(),
  createdAt: text('created_at').notNull().default(nowIso),
  description: text('description', { mode: 'json' }).$type<Record<string, string>>().notNull(),
  githubUrl: text('github_url'),
  id: text('id').primaryKey(),
  publishAt: text('publish_at'),
  slug: text('slug'),
  tags: text('tags', { mode: 'json' }).$type<string[]>().notNull(),
  thumbnailUrl: text('thumbnail_url'),
  title: text('title', { mode: 'json' }).$type<Record<string, string>>().notNull(),
  updatedAt: text('updated_at').notNull().default(nowIso),
  visibility: visibility(),
  websiteUrl: text('website_url'),
});

export const guestbookEntries = sqliteTable('guestbook_entries', {
  authorBlogUrl: text('author_blog_url'),
  authorName: text('author_name').notNull(),
  content: text('content').notNull(),
  createdAt: text('created_at').notNull().default(nowIso),
  deletedAt: text('deleted_at'),
  id: text('id').primaryKey(),
  isAdminAuthor: integer('is_admin_author', { mode: 'boolean' }).notNull().default(false),
  isSecret: integer('is_secret', { mode: 'boolean' }).notNull().default(false),
  parentId: text('parent_id'),
  passwordHash: text('password_hash'),
  updatedAt: text('updated_at').notNull().default(nowIso),
});

export const pdfDownloadLogs = sqliteTable('pdf_download_logs', {
  assetKey: text('asset_key', {
    enum: ['resume-ko', 'resume-en', 'portfolio-ko', 'portfolio-en'],
  }).notNull(),
  countryCode: text('country_code'),
  createdAt: text('created_at').notNull().default(nowIso),
  deviceType: text('device_type', {
    enum: ['mobile', 'tablet', 'desktop', 'bot', 'unknown'],
  }).notNull(),
  fileLocale: text('file_locale', { enum: ['ko', 'en'] }).notNull(),
  id: text('id').primaryKey(),
  ip: text('ip'),
  kind: text('kind', { enum: ['resume', 'portfolio'] }).notNull(),
  referer: text('referer'),
  refererPath: text('referer_path'),
  source: text('source', { enum: ['resume-page', 'project-page'] }).notNull(),
  utmSource: text('utm_source'),
});

export const resumeContents = sqliteTable('resume_contents', {
  body: text('body').notNull(),
  description: text('description').notNull(),
  locale: text('locale').primaryKey(),
  title: text('title').notNull(),
  updatedAt: text('updated_at').notNull().default(nowIso),
});

export const resumeDrafts = sqliteTable('resume_drafts', {
  contents: text('contents', { mode: 'json' }).$type<Record<string, unknown>>().notNull(),
  createdAt: text('created_at').notNull().default(nowIso),
  id: text('id').primaryKey(),
  pdfFilePath: text('pdf_file_path'),
  updatedAt: text('updated_at').notNull().default(nowIso),
});

/*
 * 관리자 로그인(Better Auth) 표입니다. 객체 키 이름이 Better Auth의 필드 이름과 같아야 합니다.
 * 시각은 Better Auth가 Date로 다루므로 밀리초 정수로 저장합니다.
 */
const authTimestamp = (name: string) => integer(name, { mode: 'timestamp_ms' });

export const authUsers = sqliteTable('auth_users', {
  createdAt: authTimestamp('created_at').notNull(),
  email: text('email').notNull().unique(),
  emailVerified: integer('email_verified', { mode: 'boolean' }).notNull().default(false),
  id: text('id').primaryKey(),
  image: text('image'),
  name: text('name').notNull(),
  twoFactorEnabled: integer('two_factor_enabled', { mode: 'boolean' }).default(false),
  updatedAt: authTimestamp('updated_at').notNull(),
});

export const authSessions = sqliteTable('auth_sessions', {
  createdAt: authTimestamp('created_at').notNull(),
  expiresAt: authTimestamp('expires_at').notNull(),
  id: text('id').primaryKey(),
  ipAddress: text('ip_address'),
  token: text('token').notNull().unique(),
  updatedAt: authTimestamp('updated_at').notNull(),
  userAgent: text('user_agent'),
  userId: text('user_id').notNull(),
});

export const authAccounts = sqliteTable('auth_accounts', {
  accessToken: text('access_token'),
  accessTokenExpiresAt: authTimestamp('access_token_expires_at'),
  accountId: text('account_id').notNull(),
  createdAt: authTimestamp('created_at').notNull(),
  id: text('id').primaryKey(),
  idToken: text('id_token'),
  password: text('password'),
  providerId: text('provider_id').notNull(),
  refreshToken: text('refresh_token'),
  refreshTokenExpiresAt: authTimestamp('refresh_token_expires_at'),
  scope: text('scope'),
  updatedAt: authTimestamp('updated_at').notNull(),
  userId: text('user_id').notNull(),
});

export const authVerifications = sqliteTable('auth_verifications', {
  createdAt: authTimestamp('created_at').notNull(),
  expiresAt: authTimestamp('expires_at').notNull(),
  id: text('id').primaryKey(),
  identifier: text('identifier').notNull(),
  updatedAt: authTimestamp('updated_at').notNull(),
  value: text('value').notNull(),
});

export const authTwoFactors = sqliteTable('auth_two_factors', {
  backupCodes: text('backup_codes').notNull(),
  failedVerificationCount: integer('failed_verification_count').default(0),
  id: text('id').primaryKey(),
  lockedUntil: authTimestamp('locked_until'),
  secret: text('secret').notNull(),
  userId: text('user_id').notNull(),
  verified: integer('verified', { mode: 'boolean' }).default(true),
});

export const authRateLimits = sqliteTable('auth_rate_limits', {
  count: integer('count').notNull(),
  id: text('id').primaryKey(),
  key: text('key').notNull().unique(),
  lastRequest: integer('last_request').notNull(),
});

export const publicCacheVersion = sqliteTable('public_cache_version', {
  id: integer('id').primaryKey(),
  version: integer('version').notNull(),
});
