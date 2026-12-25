import {
  Heart,
  Music2,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { MOOD_MAP, formatTime } from '../data/moods.js';

export default function PlayerBar({
  currentTrack,
  isPlaying,
  currentTime,
  duration,
  volume,
  isMuted,
  shuffle,
  repeatMode,
  onTogglePlay,
  onPrev,
  onNext,
  onSeek,
  onVolumeChange,
  onToggleMute,
  onToggleShuffle,
  onCycleRepeat,
  onToggleLike,
}) {
  const mood = MOOD_MAP[currentTrack?.mood] || MOOD_MAP.focus;
  const maxDur = duration || currentTrack?.duration || 0;
  const progressPct = maxDur > 0 ? Math.min(100, (currentTime / maxDur) * 100) : 0;

  return (
    <footer className="glass-panel-strong relative z-30 shrink-0 rounded-none border-x-0 border-b-0 border-t px-4 py-3 lg:mx-3 lg:mb-3 lg:rounded-2xl lg:border">
      <div className="mx-auto grid max-w-[1600px] grid-cols-[minmax(0,1fr)_auto] items-center gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)_minmax(0,1fr)]">
        {/* Track Info */}
        <div className="flex min-w-0 items-center gap-3">
          <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-full border border-white/15 bg-slate-900 shadow-lg">
            {currentTrack?.cover_path ? (
              <img
                src={currentTrack.cover_path}
                alt={currentTrack.title}
                className={`h-full w-full object-cover spin-slow ${isPlaying ? '' : 'spin-paused'}`}
              />
            ) : (
              <div
                className="flex h-full w-full items-center justify-center"
                style={{ background: mood.gradient }}
              >
                <Music2 className="h-5 w-5 text-white/70" />
              </div>
            )}
            <span className="absolute left-1/2 top-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/40 bg-slate-950" />
          </div>

          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-semibold text-white">
              {currentTrack?.title || 'Chưa chọn bài hát'}
            </div>
            <div className="truncate text-xs text-slate-400">
              {currentTrack?.artist || 'Chọn một Mood để bắt đầu'}
            </div>
          </div>

          {currentTrack && (
            <button
              onClick={() => onToggleLike(currentTrack)}
              className={`hidden shrink-0 rounded-lg p-1.5 transition sm:flex ${
                currentTrack.liked
                  ? 'text-rose-400 hover:bg-rose-500/15'
                  : 'text-slate-400 hover:bg-white/10 hover:text-white'
              }`}
              title="Thả tim"
            >
              <Heart className={`h-4 w-4 ${currentTrack.liked ? 'fill-rose-400' : ''}`} />
            </button>
          )}
        </div>

        {/* Center Controls + Progress */}
        <div className="flex flex-col items-center gap-1.5">
          <div className="flex items-center gap-2 sm:gap-3">
            <button
              onClick={onToggleShuffle}
              title="Phát ngẫu nhiên"
              className={`hidden rounded-lg p-1.5 transition sm:flex ${
                shuffle ? 'bg-white/10 text-white' : 'text-slate-400 hover:text-white'
              }`}
              style={shuffle ? { color: 'var(--mood-accent)' } : undefined}
            >
              <Shuffle className="h-4 w-4" />
            </button>

            <button
              onClick={onPrev}
              title="Bài trước"
              className="rounded-lg p-1.5 text-slate-300 transition hover:bg-white/10 hover:text-white"
            >
              <SkipBack className="h-4 w-4 fill-current" />
            </button>

            <button
              onClick={onTogglePlay}
              disabled={!currentTrack}
              title="Phát / Tạm dừng (Space)"
              className="mood-accent-btn flex h-10 w-10 items-center justify-center rounded-full disabled:opacity-40"
            >
              {isPlaying ? (
                <Pause className="h-5 w-5 fill-slate-950" />
              ) : (
                <Play className="h-5 w-5 translate-x-[1px] fill-slate-950" />
              )}
            </button>

            <button
              onClick={onNext}
              title="Bài tiếp theo"
              className="rounded-lg p-1.5 text-slate-300 transition hover:bg-white/10 hover:text-white"
            >
              <SkipForward className="h-4 w-4 fill-current" />
            </button>

            <button
              onClick={onCycleRepeat}
              title={`Lặp lại: ${repeatMode === 'one' ? '1 bài' : repeatMode === 'all' ? 'Tất cả' : 'Tắt'}`}
              className={`hidden rounded-lg p-1.5 transition sm:flex ${
                repeatMode !== 'off' ? 'bg-white/10' : 'text-slate-400 hover:text-white'
              }`}
              style={repeatMode !== 'off' ? { color: 'var(--mood-accent)' } : undefined}
            >
              {repeatMode === 'one' ? (
                <Repeat1 className="h-4 w-4" />
              ) : (
                <Repeat className="h-4 w-4" />
              )}
            </button>
          </div>

          {/* Seek Bar */}
          <div className="hidden w-full max-w-lg items-center gap-2.5 md:flex">
            <span className="w-9 text-right text-[11px] tabular-nums text-slate-400">
              {formatTime(currentTime)}
            </span>
            <div className="relative flex flex-1 items-center">
              <input
                type="range"
                min="0"
                max={maxDur || 100}
                step="0.1"
                value={Math.min(currentTime, maxDur || 100)}
                onChange={(e) => onSeek(Number(e.target.value))}
                disabled={!currentTrack}
                className="vibe-slider w-full"
                style={{
                  background: `linear-gradient(to right, var(--mood-accent) 0%, var(--mood-accent-2) ${progressPct}%, rgba(255,255,255,0.14) ${progressPct}%)`,
                }}
              />
            </div>
            <span className="w-9 text-[11px] tabular-nums text-slate-400">
              {formatTime(maxDur)}
            </span>
          </div>
        </div>

        {/* Volume */}
        <div className="hidden items-center justify-end gap-2 md:flex">
          <button
            onClick={onToggleMute}
            className="rounded-lg p-1.5 text-slate-300 transition hover:bg-white/10 hover:text-white"
            title="Tắt / Bật tiếng"
          >
            {isMuted || volume === 0 ? (
              <VolumeX className="h-4 w-4 text-rose-300" />
            ) : (
              <Volume2 className="h-4 w-4" />
            )}
          </button>
          <input
            type="range"
            min="0"
            max="1"
            step="0.01"
            value={isMuted ? 0 : volume}
            onChange={(e) => onVolumeChange(Number(e.target.value))}
            className="vibe-slider w-24"
            style={{
              background: `linear-gradient(to right, var(--mood-accent) ${(isMuted ? 0 : volume) * 100}%, rgba(255,255,255,0.14) ${(isMuted ? 0 : volume) * 100}%)`,
            }}
          />
        </div>
      </div>
    </footer>
  );
}
