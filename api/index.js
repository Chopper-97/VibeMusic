import { app, ensureReady } from '../server/index.js';

export default async function handler(req, res) {
  try {
    await ensureReady();
    return app(req, res);
  } catch (err) {
    console.error('[VibeMusic Vercel Error]', err);
    return res.status(500).json({
      error: err?.message || 'Không thể khởi tạo máy chủ VibeMusic.',
    });
  }
}
