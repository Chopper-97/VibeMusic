import { useRef, useState } from 'react';
import { ImagePlus, Loader2, Music, UploadCloud, X } from 'lucide-react';
import { MOODS } from '../data/moods.js';
import { api } from '../lib/api.js';

export default function UploadModal({ defaultMood = 'chill', onClose, onUploaded }) {
  const [audioFile, setAudioFile] = useState(null);
  const [coverFile, setCoverFile] = useState(null);
  const [coverPreview, setCoverPreview] = useState('');
  const [title, setTitle] = useState('');
  const [artist, setArtist] = useState('');
  const [mood, setMood] = useState(defaultMood === 'all' ? 'chill' : defaultMood);
  const [duration, setDuration] = useState(0);
  const [lyrics, setLyrics] = useState('');
  const [isPublic, setIsPublic] = useState(true);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const audioInputRef = useRef(null);
  const coverInputRef = useRef(null);

  const pickAudio = (file) => {
    if (!file) return;
    setAudioFile(file);
    setError('');
    if (!title) {
      setTitle(file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' '));
    }
    const url = URL.createObjectURL(file);
    const probe = new Audio();
    probe.src = url;
    probe.addEventListener('loadedmetadata', () => {
      if (Number.isFinite(probe.duration)) {
        setDuration(Math.round(probe.duration));
      }
      URL.revokeObjectURL(url);
    });
  };

  const pickCover = (file) => {
    if (!file) return;
    setCoverFile(file);
    setCoverPreview(URL.createObjectURL(file));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!audioFile) {
      setError('Vui lòng chọn hoặc kéo thả một file nhạc.');
      return;
    }

    setLoading(true);
    setError('');
    try {
      const formData = new FormData();
      formData.append('audio', audioFile);
      if (coverFile) formData.append('cover', coverFile);
      formData.append('title', title.trim());
      formData.append('artist', artist.trim());
      formData.append('mood', mood);
      formData.append('duration', String(duration));
      formData.append('lyrics', lyrics.trim());
      formData.append('is_public', isPublic ? '1' : '0');

      const res = await api.uploadTrack(formData);
      onUploaded(res.track);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md">
      <div className="glass-panel-strong vibe-scroll relative max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-3xl border border-white/15 p-6 shadow-2xl">
        <button
          onClick={onClose}
          className="absolute right-4 top-4 rounded-xl p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-white"
        >
          <X className="h-5 w-5" />
        </button>

        <h2 className="text-xl font-bold text-white">Tải nhạc lên VibeMusic</h2>
        <p className="mt-1 text-xs text-slate-400">
          File nhạc sẽ được lưu vào backend & SQLite để phát lại bất cứ lúc nào.
        </p>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {/* Drag & drop audio zone */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              pickAudio(e.dataTransfer.files?.[0]);
            }}
            onClick={() => audioInputRef.current?.click()}
            className={`flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-4 py-6 text-center transition ${
              dragging
                ? 'border-white/50 bg-white/12'
                : audioFile
                  ? 'border-emerald-400/50 bg-emerald-500/8'
                  : 'border-white/15 bg-white/[0.03] hover:border-white/30 hover:bg-white/[0.06]'
            }`}
          >
            <input
              ref={audioInputRef}
              type="file"
              accept="audio/*,.mp3,.wav,.ogg,.flac,.m4a"
              className="hidden"
              onChange={(e) => pickAudio(e.target.files?.[0])}
            />
            {audioFile ? (
              <>
                <Music className="mb-2 h-7 w-7 text-emerald-300" />
                <div className="max-w-full truncate text-sm font-semibold text-white">
                  {audioFile.name}
                </div>
                <div className="mt-1 text-xs text-slate-400">
                  {(audioFile.size / (1024 * 1024)).toFixed(2)} MB
                  {duration > 0 ? ` • ${duration}s` : ''} — bấm để đổi file
                </div>
              </>
            ) : (
              <>
                <UploadCloud className="mb-2 h-8 w-8 text-slate-300" />
                <div className="text-sm font-medium text-slate-100">
                  Kéo thả file nhạc vào đây hoặc bấm để chọn
                </div>
                <div className="mt-1 text-xs text-slate-400">
                  Hỗ trợ MP3, WAV, OGG, FLAC, M4A (tối đa 50 MB)
                </div>
              </>
            )}
          </div>

          {/* Info + Cover */}
          <div className="grid gap-3 sm:grid-cols-[100px_1fr]">
            <button
              type="button"
              onClick={() => coverInputRef.current?.click()}
              className="flex h-[100px] w-[100px] flex-col items-center justify-center overflow-hidden rounded-2xl border border-white/15 bg-white/[0.04] text-slate-400 transition hover:border-white/30 hover:text-white"
            >
              <input
                ref={coverInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => pickCover(e.target.files?.[0])}
              />
              {coverPreview ? (
                <img src={coverPreview} alt="Cover preview" className="h-full w-full object-cover" />
              ) : (
                <>
                  <ImagePlus className="mb-1 h-5 w-5" />
                  <span className="text-[10px]">Ảnh bìa</span>
                </>
              )}
            </button>

            <div className="space-y-2.5">
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Tên bài hát"
                className="w-full rounded-xl border border-white/12 bg-white/[0.05] px-3 py-2 text-sm text-white outline-none focus:border-white/30"
              />
              <input
                type="text"
                value={artist}
                onChange={(e) => setArtist(e.target.value)}
                placeholder="Nghệ sĩ / tác giả"
                className="w-full rounded-xl border border-white/12 bg-white/[0.05] px-3 py-2 text-sm text-white outline-none focus:border-white/30"
              />
            </div>
          </div>

          {/* Mood Picker */}
          <div>
            <label className="mb-2 block text-xs font-medium text-slate-300">Gắn Mood cho bài hát</label>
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

          {/* Lyrics */}
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">
              Lời bài hát (tùy chọn, hỗ trợ dạng <code className="text-slate-200">[00:12]Câu hát</code>)
            </label>
            <textarea
              rows={3}
              value={lyrics}
              onChange={(e) => setLyrics(e.target.value)}
              placeholder="[00:00]Dòng mở đầu..."
              className="w-full rounded-xl border border-white/12 bg-white/[0.05] px-3 py-2 text-xs text-white outline-none focus:border-white/30"
            />
          </div>

          <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-300">
            <input
              type="checkbox"
              checked={isPublic}
              onChange={(e) => setIsPublic(e.target.checked)}
              className="h-4 w-4 rounded accent-teal-400"
            />
            <span>Công khai cho mọi người nghe trên VibeMusic</span>
          </label>

          {error && (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/12 px-3 py-2 text-xs text-rose-200">
              {error}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-1">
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
              <span>Lưu lên server</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
