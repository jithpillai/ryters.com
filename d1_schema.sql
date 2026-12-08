-- D1 Schema for Ryters Platform

-- Users table, populated from Cloudflare Access JWT
CREATE TABLE users (
    id TEXT PRIMARY KEY,           -- User ID from the auth provider (e.g., 'google-1098...') or JWT 'sub'
    email TEXT NOT NULL UNIQUE,
    name TEXT,
    avatar_url TEXT,
    role TEXT NOT NULL DEFAULT 'user', -- 'user' or 'superadmin'
    created_at INTEGER DEFAULT (strftime('%s', 'now'))
);

-- Categories for content
CREATE TABLE categories (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE,
    slug TEXT NOT NULL UNIQUE,
    description TEXT
);

-- Main content table for all types
CREATE TABLE content (
    id TEXT PRIMARY KEY,           -- Use crypto.randomUUID() to generate
    type TEXT NOT NULL CHECK(type IN ('blog', 'story', 'poem', 'novel', 'review', 'news')),
    title TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE,     -- Will be generated from the title
    body TEXT,                     -- Full content for blogs, stories, etc.
    thumbnail_url TEXT,            -- URL to the image in R2
    author_id TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'draft', -- 'draft' or 'published'
    visibility TEXT NOT NULL DEFAULT 'public', -- 'public' or 'private' (for logged-in users only)
    created_at INTEGER DEFAULT (strftime('%s', 'now')),
    updated_at INTEGER DEFAULT (strftime('%s', 'now')),
    FOREIGN KEY (author_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Special metadata for 'review' type content
CREATE TABLE review_meta (
    content_id TEXT PRIMARY KEY,
    rating INTEGER NOT NULL CHECK(rating >= 1 AND rating <= 5),
    FOREIGN KEY (content_id) REFERENCES content(id) ON DELETE CASCADE
);

-- Linking table for many-to-many relationship between content and categories
CREATE TABLE content_categories (
    content_id TEXT NOT NULL,
    category_id INTEGER NOT NULL,
    PRIMARY KEY (content_id, category_id),
    FOREIGN KEY (content_id) REFERENCES content(id) ON DELETE CASCADE,
    FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE CASCADE
);

-- Likes on content
CREATE TABLE likes (
    content_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    created_at INTEGER DEFAULT (strftime('%s', 'now')),
    PRIMARY KEY (content_id, user_id),
    FOREIGN KEY (content_id) REFERENCES content(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Comments on content
CREATE TABLE comments (
    id TEXT PRIMARY KEY,           -- Use crypto.randomUUID()
    content_id TEXT NOT NULL,
    author_id TEXT NOT NULL,
    body TEXT NOT NULL,
    created_at INTEGER DEFAULT (strftime('%s', 'now')),
    FOREIGN KEY (content_id) REFERENCES content(id) ON DELETE CASCADE,
    FOREIGN KEY (author_id) REFERENCES users(id) ON DELETE CASCADE
);
  
-- Initial Data (Example Categories)
INSERT INTO categories (name, slug) VALUES ('News', 'news');
INSERT INTO categories (name, slug) VALUES ('Movie Reviews', 'movie-reviews');
INSERT INTO categories (name, slug) VALUES ('Stories', 'stories');
INSERT INTO categories (name, slug) VALUES ('Poetry', 'poetry');
INSERT INTO categories (name, slug) VALUES ('Tech Blogs', 'tech-blogs');
