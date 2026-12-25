import './env.js';
import express from 'express';
import cors from 'cors';
import multer from 'multer';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  addPlaylistTrackIgnore,
  execute,
  getDbMode,
  initDb,
  insertReturningId,
  queryAll,
  queryOne,
  sanitizeMood,
} from './db.js';
import {
  createToken,
  hashPassword,
  optionalAuth,
  publicUser,
  requireAuth,
  verifyPassword,
} from './auth.js';
import { seedDemoTracks } from './seedAudio.js';
import { deleteFile, getStorageMode, saveFile, UPLOADS_DIR } from './storage.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3001;

const app = express();
app.set('trust proxy', 1);

const corsOrigin = (process.env.CORS_ORIGIN || '').trim();
app.use(
  cors(
    corsOrigin
      ? { origin: corsOrigin.split(',').map((s) => s.trim()) }
      : undefined
  )
);
app.use(express.json({ limit: '2mb' }));

// Static local uploads (used in local storage mode, with Range support for smooth seeking)
app.use(
  '/uploads',
  express.static(UPLOADS_DIR, {
    acceptRanges: true,
    maxAge: '1h',
  })
);

const AUDIO_EXTS = new Set(['.mp3', '.wav', '.ogg', '.flac', '.m4a', '.aac', '.webm']);
const IMAGE_EXTS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif', '.svg']);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 50 * 1024 * 1024, // 50 MB max
  },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (file.fieldname === 'audio') {
      if (AUDIO_EXTS.has(ext) || file.mimetype.startsWith('audio/')) return cb(null, true);
      return cb(new Error('Định dạng nhạc không hỗ trợ (hỗ trợ MP3, WAV, OGG, FLAC, M4A).'));
    }
    if (file.fieldname === 'cover') {
      if (IMAGE_EXTS.has(ext) || file.mimetype.startsWith('image/')) return cb(null, true);
      return cb(new Error('Ảnh bìa không hợp lệ (hỗ trợ PNG, JPG, WEBP, GIF).'));
    }
    return cb(new Error('Trường tệp không hợp lệ.'));
  },
});

const AVATAR_COLORS = ['#2dd4bf', '#a855f7', '#fb923c', '#fb7185', '#34d399', '#38bdf8', '#facc15'];

function makeSafeFilename(originalname, kind) {
  const ext = path.extname(originalname || '').toLowerCase();
  const safeExt =
    kind === 'covers'
      ? IMAGE_EXTS.has(ext)
        ? ext
        : '.png'
      : AUDIO_EXTS.has(ext)
        ? ext
        : '.mp3';
  return `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${safeExt}`;
}

function formatTrack(row, likedSet) {
  return {
    id: Number(row.id),
    title: row.title,
    artist: row.artist,
    mood: row.mood,
    duration: Number(row.duration || 0),
    audio_path: row.audio_path,
    cover_path: row.cover_path,
    lyrics: row.lyrics || '',
    is_demo: Boolean(Number(row.is_demo)),
    is_public: Boolean(Number(row.is_public)),
    play_count: Number(row.play_count || 0),
    uploaded_by: row.uploaded_by ? Number(row.uploaded_by) : null,
    uploader_name: row.uploader_name || null,
    liked: likedSet ? likedSet.has(Number(row.id)) : false,
    created_at: row.created_at,
  };
}

async function getLikedSet(userId) {
  if (!userId) return new Set();
  const rows = await queryAll('SELECT track_id FROM likes WHERE user_id = ?', [userId]);
  return new Set(rows.map((r) => Number(r.track_id)));
}

// Health
app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'VibeMusic API',
    db: getDbMode(),
    storage: getStorageMode(),
  });
});

// ================= AUTH =================
app.post('/api/auth/register', async (req, res, next) => {
  try {
    const name = String(req.body?.name || '').trim();
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');

    if (name.length < 2) {
      return res.status(400).json({ error: 'Tên hiển thị cần ít nhất 2 ký tự.' });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: 'Email không hợp lệ.' });
    }
    if (password.length < 6) {
      return res.status(400).json({ error: 'Mật khẩu cần ít nhất 6 ký tự.' });
    }

    const existing = await queryOne('SELECT id FROM users WHERE email = ?', [email]);
    if (existing) {
      return res.status(409).json({ error: 'Email này đã được đăng ký.' });
    }

    const avatarColor = AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)];
    const newId = await insertReturningId(
      'INSERT INTO users (name, email, password_hash, avatar_color) VALUES (?, ?, ?, ?)',
      [name, email, hashPassword(password), avatarColor]
    );

    const user = await queryOne(
      'SELECT id, name, email, avatar_color, created_at FROM users WHERE id = ?',
      [newId]
    );

    await execute(
      'INSERT INTO playlists (name, description, mood, user_id) VALUES (?, ?, ?, ?)',
      ['Góc Chill Của Tôi', 'Playlist mặc định để gom các bài hát hợp tâm trạng', 'chill', newId]
    );

    const token = createToken(user);
    res.status(201).json({ token, user: publicUser(user) });
  } catch (err) {
    next(err);
  }
});

app.post('/api/auth/login', async (req, res, next) => {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');

    const user = await queryOne('SELECT * FROM users WHERE email = ?', [email]);
    if (!user || !verifyPassword(password, user.password_hash)) {
      return res.status(401).json({ error: 'Email hoặc mật khẩu chưa đúng.' });
    }

    const token = createToken(user);
    res.json({ token, user: publicUser(user) });
  } catch (err) {
    next(err);
  }
});

app.get('/api/auth/me', requireAuth, async (req, res, next) => {
  try {
    const [likesRow, playlistsRow, uploadsRow] = await Promise.all([
      queryOne('SELECT COUNT(*) AS c FROM likes WHERE user_id = ?', [req.user.id]),
      queryOne('SELECT COUNT(*) AS c FROM playlists WHERE user_id = ?', [req.user.id]),
      queryOne('SELECT COUNT(*) AS c FROM tracks WHERE uploaded_by = ?', [req.user.id]),
    ]);
    res.json({
      user: publicUser(req.user),
      stats: {
        likes: Number(likesRow?.c || 0),
        playlists: Number(playlistsRow?.c || 0),
        uploads: Number(uploadsRow?.c || 0),
      },
    });
  } catch (err) {
    next(err);
  }
});

// ================= TRACKS =================
app.get('/api/tracks', optionalAuth, async (req, res, next) => {
  try {
    const mood = req.query.mood ? String(req.query.mood) : '';
    const search = req.query.search ? String(req.query.search).trim() : '';
    const onlyLiked = req.query.liked === '1';
    const onlyMine = req.query.mine === '1';

    const where = [];
    const params = [];

    if (onlyLiked && !req.user) return res.json({ tracks: [] });
    if (onlyMine && !req.user) return res.json({ tracks: [] });

    if (req.user) {
      where.push('(t.is_public = 1 OR t.uploaded_by = ?)');
      params.push(req.user.id);
    } else {
      where.push('t.is_public = 1');
    }

    if (mood && mood !== 'all') {
      where.push('t.mood = ?');
      params.push(sanitizeMood(mood));
    }

    if (search) {
      where.push('(LOWER(t.title) LIKE ? OR LOWER(t.artist) LIKE ?)');
      const q = `%${search.toLowerCase()}%`;
      params.push(q, q);
    }

    if (onlyMine) {
      where.push('t.uploaded_by = ?');
      params.push(req.user.id);
    }

    let sql = `
      SELECT t.*, u.name AS uploader_name
      FROM tracks t
      LEFT JOIN users u ON u.id = t.uploaded_by
    `;

    if (onlyLiked) {
      sql += ' INNER JOIN likes l ON l.track_id = t.id AND l.user_id = ? ';
      params.unshift(req.user.id);
    }

    if (where.length) {
      sql += ` WHERE ${where.join(' AND ')}`;
    }

    sql += ' ORDER BY t.is_demo ASC, t.created_at DESC, t.id DESC';

    const rows = await queryAll(sql, params);
    const likedSet = await getLikedSet(req.user?.id);
    res.json({ tracks: rows.map((row) => formatTrack(row, likedSet)) });
  } catch (err) {
    next(err);
  }
});

app.get('/api/moods/stats', optionalAuth, async (req, res, next) => {
  try {
    const rows = await queryAll(
      req.user
        ? 'SELECT mood, COUNT(*) AS count FROM tracks WHERE is_public = 1 OR uploaded_by = ? GROUP BY mood'
        : 'SELECT mood, COUNT(*) AS count FROM tracks WHERE is_public = 1 GROUP BY mood',
      req.user ? [req.user.id] : []
    );

    const counts = {};
    for (const r of rows) counts[r.mood] = Number(r.count || 0);
    res.json({ counts });
  } catch (err) {
    next(err);
  }
});

app.post(
  '/api/tracks',
  requireAuth,
  (req, res, next) => {
    upload.fields([
      { name: 'audio', maxCount: 1 },
      { name: 'cover', maxCount: 1 },
    ])(req, res, (err) => {
      if (err) return res.status(400).json({ error: err.message || 'Lỗi tải tệp lên.' });
      next();
    });
  },
  async (req, res, next) => {
    try {
      const audioFile = req.files?.audio?.[0];
      if (!audioFile) {
        return res
          .status(400)
          .json({ error: 'Vui lòng chọn file nhạc (.mp3, .wav, .ogg, .flac, .m4a).' });
      }

      const coverFile = req.files?.cover?.[0];
      const title = String(req.body?.title || '').trim() || path.parse(audioFile.originalname).name;
      const artist = String(req.body?.artist || '').trim() || req.user.name;
      const mood = sanitizeMood(String(req.body?.mood || 'chill'));
      const duration = Math.max(0, Math.round(Number(req.body?.duration) || 0));
      const lyrics = String(req.body?.lyrics || '').trim();
      const isPublic = req.body?.is_public === '0' || req.body?.is_public === 'false' ? 0 : 1;

      const audioUrl = await saveFile({
        kind: 'audio',
        filename: makeSafeFilename(audioFile.originalname, 'audio'),
        buffer: audioFile.buffer,
        contentType: audioFile.mimetype || 'audio/mpeg',
      });

      let coverUrl = null;
      if (coverFile) {
        coverUrl = await saveFile({
          kind: 'covers',
          filename: makeSafeFilename(coverFile.originalname, 'covers'),
          buffer: coverFile.buffer,
          contentType: coverFile.mimetype || 'image/png',
        });
      }

      const newId = await insertReturningId(
        `INSERT INTO tracks (title, artist, mood, duration, audio_path, cover_path, lyrics, is_demo, is_public, uploaded_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`,
        [title, artist, mood, duration, audioUrl, coverUrl, lyrics, isPublic, req.user.id]
      );

      const row = await queryOne(
        `SELECT t.*, u.name AS uploader_name
         FROM tracks t
         LEFT JOIN users u ON u.id = t.uploaded_by
         WHERE t.id = ?`,
        [newId]
      );

      res.status(201).json({ track: formatTrack(row, await getLikedSet(req.user.id)) });
    } catch (err) {
      next(err);
    }
  }
);

app.delete('/api/tracks/:id', requireAuth, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const track = await queryOne('SELECT * FROM tracks WHERE id = ?', [id]);
    if (!track) return res.status(404).json({ error: 'Không tìm thấy bài hát.' });
    if (Number(track.is_demo)) {
      return res.status(403).json({ error: 'Không thể xóa bài hát mẫu của hệ thống.' });
    }
    if (Number(track.uploaded_by) !== Number(req.user.id)) {
      return res.status(403).json({ error: 'Bạn chỉ có thể xóa bài hát do chính mình tải lên.' });
    }

    await execute('DELETE FROM tracks WHERE id = ?', [id]);
    await Promise.all([deleteFile(track.audio_path), deleteFile(track.cover_path)]);

    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

app.post('/api/tracks/:id/play', optionalAuth, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const track = await queryOne('SELECT id FROM tracks WHERE id = ?', [id]);
    if (!track) return res.status(404).json({ error: 'Không tìm thấy bài hát.' });

    await execute('UPDATE tracks SET play_count = play_count + 1 WHERE id = ?', [id]);

    if (req.user) {
      await execute('INSERT INTO recently_played (user_id, track_id) VALUES (?, ?)', [
        req.user.id,
        id,
      ]);
      await execute(
        `DELETE FROM recently_played
         WHERE user_id = ? AND id NOT IN (
           SELECT id FROM (
             SELECT id FROM recently_played WHERE user_id = ? ORDER BY played_at DESC, id DESC LIMIT 40
           ) keep_rows
         )`,
        [req.user.id, req.user.id]
      );
    }

    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

app.get('/api/recently-played', requireAuth, async (req, res, next) => {
  try {
    const rows = await queryAll(
      `SELECT t.*, u.name AS uploader_name, recent.last_played
       FROM (
         SELECT track_id, MAX(played_at) AS last_played
         FROM recently_played
         WHERE user_id = ?
         GROUP BY track_id
         ORDER BY last_played DESC
         LIMIT 20
       ) recent
       INNER JOIN tracks t ON t.id = recent.track_id
       LEFT JOIN users u ON u.id = t.uploaded_by
       ORDER BY recent.last_played DESC`,
      [req.user.id]
    );

    const likedSet = await getLikedSet(req.user.id);
    res.json({ tracks: rows.map((row) => formatTrack(row, likedSet)) });
  } catch (err) {
    next(err);
  }
});

// ================= LIKES =================
app.post('/api/tracks/:id/like', requireAuth, async (req, res, next) => {
  try {
    const trackId = Number(req.params.id);
    const track = await queryOne('SELECT id FROM tracks WHERE id = ?', [trackId]);
    if (!track) return res.status(404).json({ error: 'Không tìm thấy bài hát.' });

    const exists = await queryOne(
      'SELECT 1 AS ok FROM likes WHERE user_id = ? AND track_id = ?',
      [req.user.id, trackId]
    );

    if (exists) {
      await execute('DELETE FROM likes WHERE user_id = ? AND track_id = ?', [req.user.id, trackId]);
      return res.json({ liked: false });
    }
    await execute('INSERT INTO likes (user_id, track_id) VALUES (?, ?)', [req.user.id, trackId]);
    return res.json({ liked: true });
  } catch (err) {
    next(err);
  }
});

// ================= PLAYLISTS =================
app.get('/api/playlists', requireAuth, async (req, res, next) => {
  try {
    const rows = await queryAll(
      `SELECT p.id, p.name, p.description, p.mood, p.user_id, p.created_at,
              COUNT(pt.track_id) AS track_count
       FROM playlists p
       LEFT JOIN playlist_tracks pt ON pt.playlist_id = p.id
       WHERE p.user_id = ?
       GROUP BY p.id, p.name, p.description, p.mood, p.user_id, p.created_at
       ORDER BY p.created_at DESC, p.id DESC`,
      [req.user.id]
    );
    res.json({
      playlists: rows.map((r) => ({ ...r, id: Number(r.id), track_count: Number(r.track_count || 0) })),
    });
  } catch (err) {
    next(err);
  }
});

app.post('/api/playlists', requireAuth, async (req, res, next) => {
  try {
    const name = String(req.body?.name || '').trim();
    const description = String(req.body?.description || '').trim();
    const mood = sanitizeMood(String(req.body?.mood || 'chill'));

    if (!name) return res.status(400).json({ error: 'Vui lòng nhập tên playlist.' });

    const newId = await insertReturningId(
      'INSERT INTO playlists (name, description, mood, user_id) VALUES (?, ?, ?, ?)',
      [name, description, mood, req.user.id]
    );

    const playlist = await queryOne(
      'SELECT p.*, 0 AS track_count FROM playlists p WHERE p.id = ?',
      [newId]
    );

    res.status(201).json({
      playlist: { ...playlist, id: Number(playlist.id), track_count: 0 },
    });
  } catch (err) {
    next(err);
  }
});

app.get('/api/playlists/:id', requireAuth, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const playlist = await queryOne(
      'SELECT * FROM playlists WHERE id = ? AND user_id = ?',
      [id, req.user.id]
    );
    if (!playlist) return res.status(404).json({ error: 'Không tìm thấy playlist.' });

    const rows = await queryAll(
      `SELECT t.*, u.name AS uploader_name
       FROM playlist_tracks pt
       INNER JOIN tracks t ON t.id = pt.track_id
       LEFT JOIN users u ON u.id = t.uploaded_by
       WHERE pt.playlist_id = ?
       ORDER BY pt.position ASC, pt.added_at DESC`,
      [id]
    );

    const likedSet = await getLikedSet(req.user.id);
    res.json({
      playlist: { ...playlist, id: Number(playlist.id) },
      tracks: rows.map((row) => formatTrack(row, likedSet)),
    });
  } catch (err) {
    next(err);
  }
});

app.patch('/api/playlists/:id', requireAuth, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const existing = await queryOne(
      'SELECT * FROM playlists WHERE id = ? AND user_id = ?',
      [id, req.user.id]
    );
    if (!existing) return res.status(404).json({ error: 'Không tìm thấy playlist.' });

    const name = String(req.body?.name ?? existing.name).trim();
    const description = String(req.body?.description ?? existing.description).trim();
    const mood = sanitizeMood(String(req.body?.mood ?? existing.mood));

    if (!name) return res.status(400).json({ error: 'Tên playlist không được để trống.' });

    await execute('UPDATE playlists SET name = ?, description = ?, mood = ? WHERE id = ?', [
      name,
      description,
      mood,
      id,
    ]);
    const updated = await queryOne(
      `SELECT p.id, p.name, p.description, p.mood, p.user_id, p.created_at,
              COUNT(pt.track_id) AS track_count
       FROM playlists p
       LEFT JOIN playlist_tracks pt ON pt.playlist_id = p.id
       WHERE p.id = ?
       GROUP BY p.id, p.name, p.description, p.mood, p.user_id, p.created_at`,
      [id]
    );
    res.json({
      playlist: { ...updated, id: Number(updated.id), track_count: Number(updated.track_count || 0) },
    });
  } catch (err) {
    next(err);
  }
});

app.delete('/api/playlists/:id', requireAuth, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const result = await execute('DELETE FROM playlists WHERE id = ? AND user_id = ?', [
      id,
      req.user.id,
    ]);
    if (!result.changes) return res.status(404).json({ error: 'Không tìm thấy playlist.' });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

app.post('/api/playlists/:id/tracks', requireAuth, async (req, res, next) => {
  try {
    const playlistId = Number(req.params.id);
    const trackId = Number(req.body?.track_id);

    const playlist = await queryOne(
      'SELECT id FROM playlists WHERE id = ? AND user_id = ?',
      [playlistId, req.user.id]
    );
    if (!playlist) return res.status(404).json({ error: 'Không tìm thấy playlist.' });

    const track = await queryOne('SELECT id FROM tracks WHERE id = ?', [trackId]);
    if (!track) return res.status(404).json({ error: 'Không tìm thấy bài hát.' });

    const maxRow = await queryOne(
      'SELECT COALESCE(MAX(position), -1) AS p FROM playlist_tracks WHERE playlist_id = ?',
      [playlistId]
    );
    await addPlaylistTrackIgnore(playlistId, trackId, Number(maxRow?.p ?? -1) + 1);

    res.status(201).json({ ok: true });
  } catch (err) {
    next(err);
  }
});

app.delete('/api/playlists/:id/tracks/:trackId', requireAuth, async (req, res, next) => {
  try {
    const playlistId = Number(req.params.id);
    const trackId = Number(req.params.trackId);

    const playlist = await queryOne(
      'SELECT id FROM playlists WHERE id = ? AND user_id = ?',
      [playlistId, req.user.id]
    );
    if (!playlist) return res.status(404).json({ error: 'Không tìm thấy playlist.' });

    await execute('DELETE FROM playlist_tracks WHERE playlist_id = ? AND track_id = ?', [
      playlistId,
      trackId,
    ]);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// Serve built frontend in production (standalone Node / Docker only; Vercel serves CDN directly)
const clientDist = path.join(__dirname, '..', 'client', 'dist');
if (!process.env.VERCEL && fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get('/{*splat}', (_req, res) => {
    res.sendFile(path.join(clientDist, 'index.html'));
  });
}

app.use((err, _req, res, _next) => {
  console.error('[VibeMusic Server Error]', err);
  res.status(500).json({ error: err.message || 'Đã có lỗi máy chủ xảy ra.' });
});

let readyPromise = null;
export function ensureReady() {
  if (!readyPromise) {
    readyPromise = (async () => {
      await initDb();
      await seedDemoTracks();
    })().catch((err) => {
      readyPromise = null;
      throw err;
    });
  }
  return readyPromise;
}

export { app };

async function start() {
  await ensureReady();
  app.listen(PORT, () => {
    console.log(
      `VibeMusic server đang chạy tại http://localhost:${PORT} [db=${getDbMode()}, storage=${getStorageMode()}]`
    );
  });
}

const isDirectRun =
  !process.env.VERCEL &&
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isDirectRun) {
  start().catch((err) => {
    console.error('[VibeMusic Boot Error]', err);
    process.exit(1);
  });
}
