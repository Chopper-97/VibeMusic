import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlignLeft,
  CloudRain,
  Disc3,
  ListEnd,
  Music2,
  SlidersHorizontal,
  Wind,
  X,
} from 'lucide-react';
import { MOOD_MAP, formatTime, parseLyrics } from '../data/moods.js';

export default function NowPlayingPanel({
  currentTrack,
  isPlaying,
  currentTime,
  analyser,
  queue,
  onPlayTrack,
  onSeek,
  ambientLevels,
  onAmbientChange,
  onClose,
}) {
  const [tab, setTab] = useState('vibe'); // vibe | lyrics | queue
  const canvasRef = useRef(null);

  const mood = MOOD_MAP[currentTrack?.mood] || MOOD_MAP.focus;
  const parsedLyrics = useMemo(() => parseLyrics(currentTrack?.lyrics || ''), [currentTrack?.lyrics]);

  const activeLyricIndex = useMemo(() => {
    if (!parsedLyrics.length || parsedLyrics[0].time === null) return -1;
    let idx = -1;
    for (let i = 0; i < parsedLyrics.length; i++) {
      if (parsedLyrics[i].time <= currentTime + 0.35) idx = i;
    }
    return idx;
  }, [parsedLyrics, currentTime]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    let rafId;
    const bars = 28;
    const fallback = new Array(bars).fill(0).map((_, i) => Math.sin(i * 0.45) * 0.3 + 0.35);

    const draw = (time) => {
      const { width, height } = canvas;
      ctx.clearRect(0, 0, width, height);

      let data = null;
      if (analyser && isPlaying) {
        data = new Uint8Array(analyser.frequencyBinCount);
        analyser.getByteFrequencyData(data);
      }

      const barW = (width - (bars - 1) * 4) / bars;
      const grad = ctx.createLinearGradient(0, height, 0, 0);
      grad.addColorStop(0, mood.accent);
      grad.addColorStop(1, mood.accent2);
      ctx.fillStyle = grad;

      for (let i = 0; i < bars; i++) {
        let ratio = 0.08;
        if (data && data.length > 0) {
          const sampleIdx = Math.floor((i / bars) * (data.length * 0.72));
          ratio = Math.max(0.08, data[sampleIdx] / 255);
        } else if (isPlaying) {
          ratio = Math.max(
            0.12,
            Math.abs(Math.sin(time * 0.004 + i * 0.52)) * 0.65 * fallback[i] + 0.14
          );
        } else {
          ratio = 0.1 + Math.sin(i * 0.65) * 0.04;
        }

        const barH = Math.max(4, ratio * (height - 8));
        const x = i * (barW + 4);
        const y = height - barH;
        ctx.beginPath();
        ctx.roundRect(x, y, barW, barH, 4);
        ctx.fill();
      }

      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, [analyser, isPlaying, mood.accent, mood.accent2]);

  const tabs = [
    { id: 'vibe', label: 'Sóng nhạc', icon: SlidersHorizontal },
    { id: 'lyrics', label: 'Lời bài hát', icon: AlignLeft },
    { id: 'queue', label: 'Hàng đợi', icon: ListEnd },
  ];

  const ambientItems = [
    { key: 'rain', label: 'Tiếng mưa', icon: CloudRain },
    { key: 'wind', label: 'Gió đêm', icon: Wind },
    { key: 'vinyl', label: 'Đĩa than', icon: Disc3 },
  ];

  return (
    <aside className="glass-panel hidden w-80 shrink-0 flex-col rounded-2xl p-4 xl:flex">
      <div className="mb-3 flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
          Không gian phát
        </span>
        <button
          onClick={onClose}
          className="rounded-lg p-1 text-slate-400 transition hover:bg-white/10 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Tabs */}
      <div className="mb-4 grid grid-cols-3 gap-1 rounded-xl border border-white/8 bg-white/[0.03] p-1">
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`flex items-center justify-center gap-1 rounded-lg py-1.5 text-[11px] font-medium transition ${
                active ? 'bg-white/14 text-white' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {tab === 'vibe' && (
        <div className="vibe-scroll flex flex-1 flex-col gap-4 overflow-y-auto pr-0.5">
          {/* Cover Art */}
          <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-slate-950/60 p-3">
            <div className="aspect-square overflow-hidden rounded-xl border border-white/10">
              {currentTrack?.cover_path ? (
                <img
                  src={currentTrack.cover_path}
                  alt={currentTrack.title}
                  className={`h-full w-full object-cover transition duration-700 ${
                    isPlaying ? 'scale-[1.03]' : 'scale-100'
                  }`}
                />
              ) : (
                <div
                  className="flex h-full w-full items-center justify-center"
                  style={{ background: mood.gradient }}
                >
                  <Music2 className="h-14 w-14 text-white/60" />
                </div>
              )}
            </div>

            <div className="mt-3 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="truncate text-sm font-bold text-white">
                  {currentTrack?.title || 'Chọn một bài hát'}
                </div>
                <div className="truncate text-xs text-slate-400">
                  {currentTrack?.artist || 'Bắt đầu hành trình âm nhạc'}
                </div>
              </div>
              <span
                className="shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-semibold"
                style={{ background: mood.badgeBg, color: mood.badgeText }}
              >
                {mood.label}
              </span>
            </div>
          </div>

          {/* Live Audio Visualizer */}
          <div className="rounded-2xl border border-white/8 bg-white/[0.03] p-3">
            <div className="mb-2 flex items-center justify-between text-[11px] font-medium text-slate-400">
              <span>Audio Visualizer</span>
              <span style={{ color: mood.badgeText }}>
                {isPlaying ? 'Đang dao động' : 'Tạm dừng'}
              </span>
            </div>
            <canvas ref={canvasRef} width={260} height={74} className="w-full h-[74px]" />
          </div>

          {/* Ambient Mixer */}
          <div className="rounded-2xl border border-white/8 bg-white/[0.03] p-3.5">
            <div className="mb-3 text-xs font-semibold text-slate-200">Trộn âm thanh nền</div>
            <div className="space-y-3">
              {ambientItems.map((item) => {
                const Icon = item.icon;
                const val = ambientLevels[item.key] || 0;
                return (
                  <div key={item.key} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="flex items-center gap-2 text-slate-300">
                        <Icon
                          className="h-3.5 w-3.5"
                          style={val > 0 ? { color: 'var(--mood-accent)' } : undefined}
                        />
                        {item.label}
                      </span>
                      <span className="tabular-nums text-[11px] text-slate-400">
                        {Math.round(val * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="1"
                      step="0.02"
                      value={val}
                      onChange={(e) => onAmbientChange(item.key, Number(e.target.value))}
                      className="vibe-slider w-full"
                    />
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {tab === 'lyrics' && (
        <div className="vibe-scroll flex-1 space-y-2 overflow-y-auto pr-1">
          {!parsedLyrics.length ? (
            <div className="rounded-2xl border border-dashed border-white/10 p-5 text-center text-xs leading-relaxed text-slate-400">
              Bài hát này chưa có lời bài hát. Khi tải nhạc mới lên, bạn có thể dán lời kiểu{' '}
              <code className="text-slate-200">[00:12]Lời hát...</code> để tự đồng bộ!
            </div>
          ) : (
            parsedLyrics.map((line, idx) => {
              const isActive = idx === activeLyricIndex;
              const clickable = line.time !== null;
              return (
                <button
                  key={`${idx}-${line.text}`}
                  disabled={!clickable}
                  onClick={() => clickable && onSeek(line.time)}
                  className={`block w-full rounded-xl px-3 py-2 text-left text-sm leading-relaxed transition ${
                    isActive
                      ? 'bg-white/12 font-semibold text-white'
                      : 'text-slate-400 hover:bg-white/[0.05] hover:text-slate-200'
                  } ${!clickable ? 'cursor-default' : 'cursor-pointer'}`}
                >
                  {line.time !== null && (
                    <span
                      className="mr-2 text-[10px] tabular-nums"
                      style={{ color: isActive ? 'var(--mood-accent)' : '#64748b' }}
                    >
                      {formatTime(line.time)}
                    </span>
                  )}
                  {line.text}
                </button>
              );
            })
          )}
        </div>
      )}

      {tab === 'queue' && (
        <div className="vibe-scroll flex-1 space-y-1.5 overflow-y-auto pr-1">
          {queue.length === 0 ? (
            <div className="p-4 text-center text-xs text-slate-400">Hàng đợi đang trống.</div>
          ) : (
            queue.map((track) => {
              const active = currentTrack?.id === track.id;
              return (
                <button
                  key={track.id}
                  onClick={() => onPlayTrack(track, queue)}
                  className={`flex w-full items-center gap-2.5 rounded-xl p-2 text-left transition ${
                    active ? 'bg-white/12' : 'hover:bg-white/[0.05]'
                  }`}
                >
                  <div className="h-9 w-9 shrink-0 overflow-hidden rounded-lg border border-white/10">
                    {track.cover_path ? (
                      <img
                        src={track.cover_path}
                        alt={track.title}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center bg-white/10">
                        <Music2 className="h-4 w-4 text-slate-300" />
                      </div>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div
                      className="truncate text-xs font-semibold"
                      style={active ? { color: 'var(--mood-accent)' } : { color: '#f1f5f9' }}
                    >
                      {track.title}
                    </div>
                    <div className="truncate text-[11px] text-slate-400">{track.artist}</div>
                  </div>
                  <span className="text-[10px] tabular-nums text-slate-500">
                    {track.duration ? formatTime(track.duration) : '--:--'}
                  </span>
                </button>
              );
            })
          )}
        </div>
      )}
    </aside>
  );
}
