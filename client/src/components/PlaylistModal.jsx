import { useState } from 'react';
import { Loader2, X } from 'lucide-react';
import { MOODS } from '../data/moods.js';
import { api } from '../lib/api.js';

export default function PlaylistModal({ defaultMood = 'chill', onClose, onCreated }) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [mood, setMood] = useState(defaultMood === 'all' ? 'chill' : defaultMood);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    setLoading(true);
    setError('');
    try {
      const res = await api.createPlaylist({ name: name.trim(), description: description.trim(), mood });
      onCreated(res.playlist);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-md">
      <div className="glass-panel-strong relative w-full max-w-md rounded-3xl border border-white/15 p-6 shadow-2xl">
        <button
          onClick={onClose}
          className="absolute right-4 top-4 rounded-xl p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-white"
        >
          <X className="h-5 w-5" />
        </button>

        <h2 className="text-xl font-bold text-white">Tạo playlist mới</h2>
        <p className="mt-1 text-xs text-slate-400">Gom những bài hát đúng tâm trạng của bạn vào một nơi.</p>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">Tên playlist</label>
            <input
              type="text"
              required
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ví dụ: Code đêm không buồn ngủ"
              className="w-full rounded-xl border border-white/12 bg-white/[0.05] px-3 py-2.5 text-sm text-white outline-none focus:border-white/30"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">Mô tả ngắn</label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Ghi chú vibe của playlist..."
              className="w-full rounded-xl border border-white/12 bg-white/[0.05] px-3 py-2 text-sm text-white outline-none focus:border-white/30"
            />
          </div>

          <div>
            <label className="mb-2 block text-xs font-medium text-slate-300">Mood chủ đạo</label>
            <div className="flex flex-wrap gap-2">
              {MOODS.map((m) => {
                const selected = mood === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setMood(m.id)}
                    className="rounded-xl border px-3 py-1.5 text-xs font-medium transition"
                    style={{
                      background: selected ? m.badgeBg : 'rgba(255,255,255,0.03)',
                      borderColor: selected ? m.accent : 'rgba(255,255,255,0.1)',
                      color: selected ? m.badgeText : '#cbd5e1',
                    }}
                  >
                    {m.label}
                  </button>
                );
              })}
            </div>
          </div>

          {error && (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/12 px-3 py-2 text-xs text-rose-200">
              {error}
            </div>
          )}

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-white/12 bg-white/[0.04] px-4 py-2 text-sm text-slate-200 hover:bg-white/10"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={loading}
              className="mood-accent-btn flex items-center gap-2 rounded-xl px-5 py-2 text-sm font-semibold disabled:opacity-60"
            >
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>Tạo playlist</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
