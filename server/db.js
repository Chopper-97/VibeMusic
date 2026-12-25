import pg from 'pg';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const DATA_DIR = path.join(__dirname, 'data');

const DATABASE_URL = (process.env.DATABASE_URL || '').trim();
const usePostgres = Boolean(DATABASE_URL);

if (!usePostgres) {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  } catch {
    // ignore on read-only filesystems
  }
}

let sqliteDb = null;
let pgPool = null;

function convertPlaceholders(sql) {
  let index = 0;
  return sql.replace(/\?/g, () => `$${++index}`);
}

export function getDbMode() {
  return usePostgres ? 'postgres' : 'sqlite';
}

export function isPostgres() {
  return usePostgres;
}

export async function initDb() {
  if (usePostgres) {
    const isLocalHost =
      DATABASE_URL.includes('localhost') || DATABASE_URL.includes('127.0.0.1');
    const sslMode = process.env.DATABASE_SSL;
    const ssl =
      sslMode === 'false'
        ? false
        : sslMode === 'true' || !isLocalHost
          ? { rejectUnauthorized: false }
          : false;

    pgPool = new pg.Pool({
      connectionString: DATABASE_URL,
      ssl,
      max: 10,
    });

    await pgPool.query(`
      CREATE TABLE IF NOT EXISTS users (
        id SERIAL PRIMARY KEY,
        name TEXT NOT NULL,
        email TEXT NOT NULL UNIQUE,
        password_hash TEXT NOT NULL,
        avatar_color TEXT NOT NULL DEFAULT '#38bdf8',
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS tracks (
        id SERIAL PRIMARY KEY,
        title TEXT NOT NULL,
        artist TEXT NOT NULL DEFAULT 'Nghệ sĩ ẩn danh',
        mood TEXT NOT NULL DEFAULT 'chill',
        duration INTEGER NOT NULL DEFAULT 0,
        audio_path TEXT NOT NULL,
        cover_path TEXT,
        lyrics TEXT DEFAULT '',
        is_demo SMALLINT NOT NULL DEFAULT 0,
        is_public SMALLINT NOT NULL DEFAULT 1,
        play_count INTEGER NOT NULL DEFAULT 0,
        uploaded_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS playlists (
        id SERIAL PRIMARY KEY,
        name TEXT NOT NULL,
        description TEXT NOT NULL DEFAULT '',
        mood TEXT NOT NULL DEFAULT 'chill',
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS playlist_tracks (
        playlist_id INTEGER NOT NULL REFERENCES playlists(id) ON DELETE CASCADE,
        track_id INTEGER NOT NULL REFERENCES tracks(id) ON DELETE CASCADE,
        position INTEGER NOT NULL DEFAULT 0,
        added_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        PRIMARY KEY (playlist_id, track_id)
      );

      CREATE TABLE IF NOT EXISTS likes (
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        track_id INTEGER NOT NULL REFERENCES tracks(id) ON DELETE CASCADE,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        PRIMARY KEY (user_id, track_id)
      );

      CREATE TABLE IF NOT EXISTS recently_played (
        id SERIAL PRIMARY KEY,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        track_id INTEGER NOT NULL REFERENCES tracks(id) ON DELETE CASCADE,
        played_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );

      CREATE INDEX IF NOT EXISTS idx_tracks_mood ON tracks(mood);
      CREATE INDEX IF NOT EXISTS idx_playlists_user ON playlists(user_id);
      CREATE INDEX IF NOT EXISTS idx_recently_user ON recently_played(user_id, played_at DESC);
    `);
    return;
  }

  const { DatabaseSync } = await import('node:sqlite');
  const dbPath = path.join(DATA_DIR, 'vibemusic.sqlite');
  sqliteDb = new DatabaseSync(dbPath);
  sqliteDb.exec('PRAGMA journal_mode = WAL;');
  sqliteDb.exec('PRAGMA foreign_keys = ON;');

  sqliteDb.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      avatar_color TEXT NOT NULL DEFAULT '#38bdf8',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS tracks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      artist TEXT NOT NULL DEFAULT 'Nghệ sĩ ẩn danh',
      mood TEXT NOT NULL DEFAULT 'chill',
      duration INTEGER NOT NULL DEFAULT 0,
      audio_path TEXT NOT NULL,
      cover_path TEXT,
      lyrics TEXT DEFAULT '',
      is_demo INTEGER NOT NULL DEFAULT 0,
      is_public INTEGER NOT NULL DEFAULT 1,
      play_count INTEGER NOT NULL DEFAULT 0,
      uploaded_by INTEGER,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (uploaded_by) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS playlists (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      mood TEXT NOT NULL DEFAULT 'chill',
      user_id INTEGER NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS playlist_tracks (
      playlist_id INTEGER NOT NULL,
      track_id INTEGER NOT NULL,
      position INTEGER NOT NULL DEFAULT 0,
      added_at TEXT NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (playlist_id, track_id),
      FOREIGN KEY (playlist_id) REFERENCES playlists(id) ON DELETE CASCADE,
      FOREIGN KEY (track_id) REFERENCES tracks(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS likes (
      user_id INTEGER NOT NULL,
      track_id INTEGER NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (user_id, track_id),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (track_id) REFERENCES tracks(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS recently_played (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      track_id INTEGER NOT NULL,
      played_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (track_id) REFERENCES tracks(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_tracks_mood ON tracks(mood);
    CREATE INDEX IF NOT EXISTS idx_playlists_user ON playlists(user_id);
    CREATE INDEX IF NOT EXISTS idx_recently_user ON recently_played(user_id, played_at DESC);
  `);
}

export async function queryAll(sql, params = []) {
  if (usePostgres) {
    const res = await pgPool.query(convertPlaceholders(sql), params);
    return res.rows;
  }
  return sqliteDb.prepare(sql).all(...params);
}

export async function queryOne(sql, params = []) {
  if (usePostgres) {
    const res = await pgPool.query(convertPlaceholders(sql), params);
    return res.rows[0] || null;
  }
  return sqliteDb.prepare(sql).get(...params) || null;
}

export async function execute(sql, params = []) {
  if (usePostgres) {
    const res = await pgPool.query(convertPlaceholders(sql), params);
    return { changes: res.rowCount || 0 };
  }
  const info = sqliteDb.prepare(sql).run(...params);
  return { changes: info.changes || 0, lastInsertRowid: info.lastInsertRowid };
}

export async function insertReturningId(sql, params = []) {
  if (usePostgres) {
    const withReturning = `${sql.replace(/;\s*$/, '')} RETURNING id`;
    const res = await pgPool.query(convertPlaceholders(withReturning), params);
    return Number(res.rows[0]?.id);
  }
  const info = sqliteDb.prepare(sql).run(...params);
  return Number(info.lastInsertRowid);
}

export async function addPlaylistTrackIgnore(playlistId, trackId, position) {
  if (usePostgres) {
    await pgPool.query(
      'INSERT INTO playlist_tracks (playlist_id, track_id, position) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING',
      [playlistId, trackId, position]
    );
    return;
  }
  sqliteDb
    .prepare('INSERT OR IGNORE INTO playlist_tracks (playlist_id, track_id, position) VALUES (?, ?, ?)')
    .run(playlistId, trackId, position);
}

export const ALLOWED_MOODS = ['focus', 'latenight', 'happy', 'energy', 'chill'];

export function sanitizeMood(mood) {
  return ALLOWED_MOODS.includes(mood) ? mood : 'chill';
}
