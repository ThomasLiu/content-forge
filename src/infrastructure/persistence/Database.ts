// SQLite Database Initialization
import Database from 'better-sqlite3';
import { mkdirSync } from 'fs';
import { dirname } from 'path';
import type { Topic, Article, ResearchReport } from '../../domain/entities/types';

let db: Database.Database | null = null;

export function initDatabase(dbPath: string): Database.Database {
  if (db) {
    return db;
  }
  
  // 确保目录存在
  const dir = dirname(dbPath);
  mkdirSync(dir, { recursive: true });
  
  db = new Database(dbPath);
  
  // 创建表
  db.exec(`
    CREATE TABLE IF NOT EXISTS topics (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      url TEXT NOT NULL,
      source TEXT NOT NULL CHECK(source IN ('hackernews', 'github', 'rss')),
      summary TEXT DEFAULT '',
      score REAL DEFAULT 0,
      insight TEXT DEFAULT '',
      category TEXT DEFAULT '',
      status TEXT DEFAULT 'pending' CHECK(status IN ('pending', 'selected', 'researched', 'published')),
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    
    CREATE TABLE IF NOT EXISTS articles (
      id TEXT PRIMARY KEY,
      topic_id TEXT NOT NULL,
      title TEXT NOT NULL,
      content TEXT NOT NULL,
      html TEXT NOT NULL,
      digest TEXT DEFAULT '',
      cover_path TEXT,
      status TEXT DEFAULT 'draft' CHECK(status IN ('draft', 'published')),
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (topic_id) REFERENCES topics(id)
    );
    
    CREATE TABLE IF NOT EXISTS research_reports (
      id TEXT PRIMARY KEY,
      topic_id TEXT NOT NULL,
      keywords TEXT NOT NULL,
      sources TEXT NOT NULL,
      report TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (topic_id) REFERENCES topics(id)
    );
    
    CREATE INDEX IF NOT EXISTS idx_topics_status ON topics(status);
    CREATE INDEX IF NOT EXISTS idx_topics_score ON topics(score DESC);
    CREATE INDEX IF NOT EXISTS idx_articles_topic ON articles(topic_id);
  `);
  
  return db;
}

export function getDatabase(): Database.Database {
  if (!db) {
    throw new Error('Database not initialized. Call initDatabase first.');
  }
  return db;
}

export function closeDatabase(): void {
  if (db) {
    db.close();
    db = null;
  }
}

// Topic Repository
export const topicRepository = {
  insert(topic: Topic): void {
    const db = getDatabase();
    const stmt = db.prepare(`
      INSERT INTO topics (id, title, url, source, summary, score, insight, category, status, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    stmt.run(
      topic.id,
      topic.title,
      topic.url,
      topic.source,
      topic.summary,
      topic.score,
      topic.insight,
      topic.category,
      topic.status,
      topic.createdAt.toISOString(),
      topic.updatedAt.toISOString()
    );
  },
  
  update(topic: Topic): void {
    const db = getDatabase();
    const stmt = db.prepare(`
      UPDATE topics SET title=?, url=?, source=?, summary=?, score=?, insight=?, category=?, status=?, updated_at=?
      WHERE id=?
    `);
    stmt.run(
      topic.title,
      topic.url,
      topic.source,
      topic.summary,
      topic.score,
      topic.insight,
      topic.category,
      topic.status,
      new Date().toISOString(),
      topic.id
    );
  },
  
  findById(id: string): Topic | null {
    const db = getDatabase();
    const stmt = db.prepare('SELECT * FROM topics WHERE id = ?');
    const row = stmt.get(id) as any;
    return row ? mapRowToTopic(row) : null;
  },
  
  findByStatus(status: Topic['status']): Topic[] {
    const db = getDatabase();
    const stmt = db.prepare('SELECT * FROM topics WHERE status = ? ORDER BY score DESC');
    const rows = stmt.all(status) as any[];
    return rows.map(mapRowToTopic);
  },
  
  findTopPending(limit: number): Topic[] {
    const db = getDatabase();
    const stmt = db.prepare('SELECT * FROM topics WHERE status = ? AND score >= 6.0 ORDER BY score DESC LIMIT ?');
    const rows = stmt.all('pending', limit) as any[];
    return rows.map(mapRowToTopic);
  },
  
  findAll(): Topic[] {
    const db = getDatabase();
    const rows = db.prepare('SELECT * FROM topics ORDER BY created_at DESC').all() as any[];
    return rows.map(mapRowToTopic);
  },
  
  updateScore(id: string, score: number): void {
    const db = getDatabase();
    db.prepare('UPDATE topics SET score = ?, updated_at = ? WHERE id = ?')
      .run(score, new Date().toISOString(), id);
  },
  
  updateStatus(id: string, status: Topic['status']): void {
    const db = getDatabase();
    db.prepare('UPDATE topics SET status = ?, updated_at = ? WHERE id = ?')
      .run(status, new Date().toISOString(), id);
  },
};

function mapRowToTopic(row: any): Topic {
  return {
    id: row.id,
    title: row.title,
    url: row.url,
    source: row.source,
    summary: row.summary,
    score: row.score,
    insight: row.insight,
    category: row.category,
    status: row.status,
    createdAt: new Date(row.created_at),
    updatedAt: new Date(row.updated_at),
  };
}

// Article Repository
export const articleRepository = {
  insert(article: Article): void {
    const db = getDatabase();
    const stmt = db.prepare(`
      INSERT INTO articles (id, topic_id, title, content, html, digest, cover_path, status, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    stmt.run(
      article.id,
      article.topicId,
      article.title,
      article.content,
      article.html,
      article.digest,
      article.coverPath || null,
      article.status,
      article.createdAt.toISOString(),
      article.updatedAt.toISOString()
    );
  },
  
  findById(id: string): Article | null {
    const db = getDatabase();
    const stmt = db.prepare('SELECT * FROM articles WHERE id = ?');
    const row = stmt.get(id) as any;
    return row ? mapRowToArticle(row) : null;
  },
  
  findByTopicId(topicId: string): Article | null {
    const db = getDatabase();
    const stmt = db.prepare('SELECT * FROM articles WHERE topic_id = ?');
    const row = stmt.get(topicId) as any;
    return row ? mapRowToArticle(row) : null;
  },
  
  findAll(): Article[] {
    const db = getDatabase();
    const rows = db.prepare('SELECT * FROM articles ORDER BY created_at DESC').all() as any[];
    return rows.map(mapRowToArticle);
  },
};

function mapRowToArticle(row: any): Article {
  return {
    id: row.id,
    topicId: row.topic_id,
    title: row.title,
    content: row.content,
    html: row.html,
    digest: row.digest,
    coverPath: row.cover_path || undefined,
    status: row.status,
    createdAt: new Date(row.created_at),
    updatedAt: new Date(row.updated_at),
  };
}

// ResearchReport Repository
export const researchReportRepository = {
  insert(report: ResearchReport): void {
    const db = getDatabase();
    const stmt = db.prepare(`
      INSERT INTO research_reports (id, topic_id, keywords, sources, report, created_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    stmt.run(
      report.id,
      report.topicId,
      JSON.stringify(report.keywords),
      JSON.stringify(report.sources),
      report.report,
      report.createdAt.toISOString()
    );
  },
  
  findByTopicId(topicId: string): ResearchReport | null {
    const db = getDatabase();
    const stmt = db.prepare('SELECT * FROM research_reports WHERE topic_id = ?');
    const row = stmt.get(topicId) as any;
    return row ? mapRowToReport(row) : null;
  },
};

function mapRowToReport(row: any): ResearchReport {
  return {
    id: row.id,
    topicId: row.topic_id,
    keywords: JSON.parse(row.keywords),
    sources: JSON.parse(row.sources),
    report: row.report,
    createdAt: new Date(row.created_at),
  };
}
