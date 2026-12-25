import {
  Clock,
  Heart,
  ListPlus,
  Music2,
  Pause,
  Play,
  Trash2,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { MOOD_MAP, formatTime } from '../data/moods.js';

export default function TrackList({
  tracks,
  currentTrack,
  isPlaying,
  onPlayTrack,
  onToggleLike,
  playlists,
  onAddToPlaylist,
  onRemoveFromPlaylist,
  onDeleteTrack,
  user,
  emptyMessage = 'Chưa có bài hát nào trong mục này.',
  inPlaylistId = null,
}) {
  const [menuTrackId, setMenuTrackId] = useState(null);

  if (!tracks.length) {
    return (
      <div className="glass-card flex flex-col items-center justify-center rounded-2xl px-6 py-14 text-center">
        <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-white/6 text-slate-400">
          <Music2 className="h-6 w-6" />
        </div>
        <p className="text-sm text-slate-300">{emptyMessage}</p>
      </div>
    );
  }

  return (
    <div className="glass-card overflow-hidden rounded-2xl">
      {/* Header row */}
      <div className="grid grid-cols-[36px_minmax(0,1fr)_110px_86px_112px] items-center gap-3 border-b border-white/8 px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400 max-sm:grid-cols-[32px_minmax(0,1fr)_76px]">
        <div className="text-center">#</div>
        <div>Bài hát</div>
        <div className="max-sm:hidden">Tâm trạng</div>
        <div className="flex items-center justify-end gap-1 max-sm:hidden">
          <Clock className="h-3.5 w-3.5" />
        </div>
        <div className="text-right">Thao tác</div>
      </div>

      <div className="divide-y divide-white/[0.04]">
        {tracks.map((track, idx) => {
          const active = currentTrack?.id === track.id;
          const mood = MOOD_MAP[track.mood] || MOOD_MAP.chill;
          const canDelete = user && !track.is_demo && track.uploaded_by === user.id;

          return (
            <div
              key={track.id}
              onDoubleClick={() => onPlayTrack(track, tracks)}
              className={`group relative grid grid-cols-[36px_minmax(0,1fr)_110px_86px_112px] items-center gap-3 px-4 py-2.5 transition max-sm:grid-cols-[32px_minmax(0,1fr)_76px] ${
                active ? 'bg-white/[0.09]' : 'hover:bg-white/[0.045]'
              }`}
            >
              {/* Index / Play toggle */}
              <div className="flex items-center justify-center">
                <button
                  onClick={() => onPlayTrack(track, tracks)}
                  className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 transition hover:bg-white/10 hover:text-white"
                  aria-label={active && isPlaying ? 'Tạm dừng' : 'Phát'}
                >
                  {active && isPlaying ? (
                    <div className="flex items-end gap-[2px] h-3.5 group-hover:hidden">
                      <span className="eq-bar" />
                      <span className="eq-bar" />
                      <span className="eq-bar" />
                    </div>
                  ) : (
                    <span className="text-xs font-medium group-hover:hidden">{idx + 1}</span>
                  )}
                  <span className="hidden group-hover:inline">
                    {active && isPlaying ? (
                      <Pause className="h-4 w-4 text-white" />
                    ) : (
                      <Play className="h-4 w-4 fill-white text-white" />
                    )}
                  </span>
                </button>
              </div>

              {/* Cover + title */}
              <button
                onClick={() => onPlayTrack(track, tracks)}
                className="flex min-w-0 items-center gap-3 text-left"
              >
                <div className="relative h-11 w-11 shrink-0 overflow-hidden rounded-xl border border-white/10 bg-slate-900">
                  {track.cover_path ? (
                    <img
                      src={track.cover_path}
                      alt={track.title}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div
                      className="flex h-full w-full items-center justify-center"
                      style={{ background: mood.gradient }}
                    >
                      <Music2 className="h-5 w-5" style={{ color: mood.badgeText }} />
                    </div>
                  )}
                </div>
                <div className="min-w-0">
                  <div
                    className="truncate text-sm font-semibold"
                    style={active ? { color: 'var(--mood-accent)' } : { color: '#f8fafc' }}
                  >
                    {track.title}
                  </div>
                  <div className="flex items-center gap-1.5 truncate text-xs text-slate-400">
                    <span className="truncate">{track.artist}</span>
                    {!track.is_demo && (
                      <span className="shrink-0 rounded bg-white/10 px-1.5 py-[1px] text-[10px] text-slate-300">
                        Upload
                      </span>
                    )}
                  </div>
                </div>
              </button>

              {/* Mood badge */}
              <div className="max-sm:hidden">
                <span
                  className="inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-medium"
                  style={{ background: mood.badgeBg, color: mood.badgeText }}
                >
                  {mood.label}
                </span>
              </div>

              {/* Duration */}
              <div className="text-right text-xs tabular-nums text-slate-400 max-sm:hidden">
                {track.duration ? formatTime(track.duration) : '--:--'}
              </div>

              {/* Actions */}
              <div className="relative flex items-center justify-end gap-1">
                <button
                  onClick={() => onToggleLike(track)}
                  title={track.liked ? 'Bỏ thả tim' : 'Thả tim'}
                  className={`rounded-lg p-1.5 transition ${
                    track.liked
                      ? 'text-rose-400 hover:bg-rose-500/15'
                      : 'text-slate-400 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <Heart className={`h-4 w-4 ${track.liked ? 'fill-rose-400' : ''}`} />
                </button>

                <button
                  onClick={() => setMenuTrackId(menuTrackId === track.id ? null : track.id)}
                  title="Thêm vào playlist"
                  className="rounded-lg p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-white"
                >
                  <ListPlus className="h-4 w-4" />
                </button>

                {inPlaylistId ? (
                  <button
                    onClick={() => onRemoveFromPlaylist(inPlaylistId, track)}
                    title="Gỡ khỏi playlist"
                    className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-500/15 hover:text-rose-300"
                  >
                    <X className="h-4 w-4" />
                  </button>
                ) : (
                  canDelete && (
                    <button
                      onClick={() => onDeleteTrack(track)}
                      title="Xóa bài hát"
                      className="rounded-lg p-1.5 text-slate-500 transition hover:bg-rose-500/15 hover:text-rose-300"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )
                )}

                {menuTrackId === track.id && (
                  <>
                    <div
                      className="fixed inset-0 z-20"
                      onClick={() => setMenuTrackId(null)}
                    />
                    <div className="glass-panel-strong absolute right-0 top-9 z-30 w-48 rounded-xl border border-white/15 p-1.5 shadow-2xl">
                      <div className="px-2 py-1 text-[11px] font-semibold text-slate-400">
                        Thêm vào playlist
                      </div>
                      {!user ? (
                        <div className="px-2 py-2 text-xs text-slate-300">
                          Hãy đăng nhập để dùng playlist.
                        </div>
                      ) : playlists.length === 0 ? (
                        <div className="px-2 py-2 text-xs text-slate-400">
                          Bạn chưa tạo playlist nào.
                        </div>
                      ) : (
                        playlists.map((pl) => (
                          <button
                            key={pl.id}
                            onClick={() => {
                              onAddToPlaylist(pl.id, track);
                              setMenuTrackId(null);
                            }}
                            className="flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-xs text-slate-200 transition hover:bg-white/10"
                          >
                            <span className="truncate">{pl.name}</span>
                            <span className="ml-2 text-[10px] text-slate-400">
                              {pl.track_count || 0}
                            </span>
                          </button>
                        ))
                      )}
                    </div>
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
