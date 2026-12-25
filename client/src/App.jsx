import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Flame,
  Headphones,
  Leaf,
  ListMusic,
  Moon,
  Play,
  Shuffle,
  Sparkles,
  Sun,
} from 'lucide-react';
import Sidebar from './components/Sidebar.jsx';
import Header from './components/Header.jsx';
import MoodStrip from './components/MoodStrip.jsx';
import TrackList from './components/TrackList.jsx';
import NowPlayingPanel from './components/NowPlayingPanel.jsx';
import PlayerBar from './components/PlayerBar.jsx';
import AuthModal from './components/AuthModal.jsx';
import UploadModal from './components/UploadModal.jsx';
import PlaylistModal from './components/PlaylistModal.jsx';
import Toast from './components/Toast.jsx';
import { MOODS, MOOD_MAP } from './data/moods.js';
import { api, getToken, setToken } from './lib/api.js';
import { audioEngine } from './lib/audioEngine.js';

const MOOD_ICONS = {
  focus: Headphones,
  moon: Moon,
  sun: Sun,
  flame: Flame,
  leaf: Leaf,
};

export default function App() {
  const [user, setUser] = useState(null);
  const [activeView, setActiveView] = useState('home'); // home | explore | liked | recent | uploads | playlist
  const [selectedMood, setSelectedMood] = useState('all');
  const [themeMood, setThemeMood] = useState('focus');
  const [searchQuery, setSearchQuery] = useState('');

  const [tracks, setTracks] = useState([]);
  const [loadingTracks, setLoadingTracks] = useState(true);
  const [moodCounts, setMoodCounts] = useState({});
  const [playlists, setPlaylists] = useState([]);
  const [selectedPlaylist, setSelectedPlaylist] = useState(null);

  // Audio state
  const audioRef = useRef(null);
  const [analyser, setAnalyser] = useState(null);
  const [queue, setQueue] = useState([]);
  const [currentTrack, setCurrentTrack] = useState(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(0.8);
  const [isMuted, setIsMuted] = useState(false);
  const [shuffle, setShuffle] = useState(false);
  const [repeatMode, setRepeatMode] = useState('all'); // off | all | one
  const [ambientLevels, setAmbientLevels] = useState({ rain: 0, wind: 0, vinyl: 0 });

  // UI state
  const [rightPanelOpen, setRightPanelOpen] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [authModal, setAuthModal] = useState(null); // null | 'login' | 'register'
  const [uploadOpen, setUploadOpen] = useState(false);
  const [playlistModalOpen, setPlaylistModalOpen] = useState(false);
  const [toast, setToast] = useState(null);

  const toastTimer = useRef(null);
  const showToast = useCallback((message, type = 'success') => {
    setToast({ message, type });
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 3200);
  }, []);

  // Apply dynamic mood CSS variables to root
  const currentTheme = MOOD_MAP[themeMood] || MOOD_MAP.focus;
  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty('--mood-accent', currentTheme.accent);
    root.style.setProperty('--mood-accent-2', currentTheme.accent2);
    root.style.setProperty('--mood-glow', currentTheme.glow);
    root.style.setProperty('--mood-glow-2', currentTheme.glow2);
    root.style.setProperty('--mood-bg-tint', currentTheme.bgTint);
  }, [currentTheme]);

  // Restore session
  useEffect(() => {
    if (!getToken()) return;
    api
      .me()
      .then((res) => setUser(res.user))
      .catch(() => {
        setToken('');
        setUser(null);
      });
  }, []);

  const refreshMoodStats = useCallback(async () => {
    try {
      const res = await api.getMoodStats();
      setMoodCounts(res.counts || {});
    } catch {
      // ignore
    }
  }, []);

  const refreshPlaylists = useCallback(async () => {
    if (!user) {
      setPlaylists([]);
      return;
    }
    try {
      const res = await api.getPlaylists();
      setPlaylists(res.playlists || []);
    } catch {
      setPlaylists([]);
    }
  }, [user]);

  useEffect(() => {
    refreshMoodStats();
    refreshPlaylists();
  }, [refreshMoodStats, refreshPlaylists]);

  const loadViewTracks = useCallback(async () => {
    setLoadingTracks(true);
    try {
      if (activeView === 'playlist' && selectedPlaylist?.id) {
        const res = await api.getPlaylist(selectedPlaylist.id);
        setSelectedPlaylist(res.playlist);
        setTracks(res.tracks || []);
        return;
      }

      if (activeView === 'recent') {
        if (!user) {
          setTracks([]);
          return;
        }
        const res = await api.getRecentlyPlayed();
        setTracks(res.tracks || []);
        return;
      }

      const params = {
        search: searchQuery.trim() || undefined,
      };
      if (activeView === 'home' || activeView === 'explore') {
        if (selectedMood !== 'all') params.mood = selectedMood;
      } else if (activeView === 'liked') {
        if (!user) {
          setTracks([]);
          return;
        }
        params.liked = true;
      } else if (activeView === 'uploads') {
        if (!user) {
          setTracks([]);
          return;
        }
        params.mine = true;
      }

      const res = await api.getTracks(params);
      setTracks(res.tracks || []);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoadingTracks(false);
    }
  }, [activeView, selectedMood, searchQuery, user, selectedPlaylist?.id, showToast]);

  useEffect(() => {
    const t = setTimeout(loadViewTracks, searchQuery ? 180 : 0);
    return () => clearTimeout(t);
  }, [loadViewTracks, searchQuery]);

  // Seed default queue on first load
  useEffect(() => {
    if (!queue.length && tracks.length && !currentTrack) {
      setQueue(tracks);
    }
  }, [tracks, queue.length, currentTrack]);

  // Audio volume sync
  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = isMuted ? 0 : volume;
    }
  }, [volume, isMuted]);

  const ensureAnalyser = useCallback(() => {
    if (!audioRef.current) return;
    try {
      const node = audioEngine.connectAudioElement(audioRef.current);
      if (node) setAnalyser(node);
    } catch {
      // Fallback animation remains active
    }
  }, []);

  const playTrack = useCallback(
    async (track, sourceList) => {
      if (!track) return;

      if (currentTrack?.id === track.id && audioRef.current) {
        if (isPlaying) {
          audioRef.current.pause();
          setIsPlaying(false);
        } else {
          ensureAnalyser();
          audioEngine.ensureContext();
          await audioRef.current.play().catch(() => {});
          setIsPlaying(true);
        }
        return;
      }

      if (sourceList && sourceList.length) {
        setQueue(sourceList);
      } else if (!queue.some((t) => t.id === track.id)) {
        setQueue((prev) => [track, ...prev]);
      }

      setCurrentTrack(track);
      setThemeMood(track.mood || 'focus');
      setCurrentTime(0);

      if (audioRef.current) {
        ensureAnalyser();
        audioEngine.ensureContext();
        audioRef.current.src = track.audio_path;
        audioRef.current.load();
        try {
          await audioRef.current.play();
          setIsPlaying(true);
        } catch {
          setIsPlaying(false);
        }
      }

      api.recordPlay(track.id).catch(() => {});
    },
    [currentTrack?.id, isPlaying, ensureAnalyser, queue]
  );

  const togglePlay = useCallback(async () => {
    if (!currentTrack) {
      if (tracks.length) playTrack(tracks[0], tracks);
      return;
    }
    const audio = audioRef.current;
    if (!audio) return;
    if (isPlaying) {
      audio.pause();
      setIsPlaying(false);
    } else {
      ensureAnalyser();
      audioEngine.ensureContext();
      if (!audio.src) audio.src = currentTrack.audio_path;
      await audio.play().catch(() => {});
      setIsPlaying(true);
    }
  }, [currentTrack, isPlaying, tracks, playTrack, ensureAnalyser]);

  const handleNext = useCallback(() => {
    const list = queue.length ? queue : tracks;
    if (!list.length) return;

    if (repeatMode === 'one' && currentTrack && audioRef.current) {
      audioRef.current.currentTime = 0;
      audioRef.current.play().catch(() => {});
      return;
    }

    if (shuffle && list.length > 1) {
      let nextIdx = Math.floor(Math.random() * list.length);
      if (list[nextIdx]?.id === currentTrack?.id) nextIdx = (nextIdx + 1) % list.length;
      playTrack(list[nextIdx], list);
      return;
    }

    const idx = list.findIndex((t) => t.id === currentTrack?.id);
    const nextIdx = idx + 1;
    if (nextIdx >= list.length) {
      if (repeatMode === 'all') playTrack(list[0], list);
      else setIsPlaying(false);
    } else {
      playTrack(list[nextIdx], list);
    }
  }, [queue, tracks, repeatMode, shuffle, currentTrack, playTrack]);

  const handlePrev = useCallback(() => {
    if (audioRef.current && audioRef.current.currentTime > 3) {
      audioRef.current.currentTime = 0;
      return;
    }
    const list = queue.length ? queue : tracks;
    if (!list.length) return;
    const idx = list.findIndex((t) => t.id === currentTrack?.id);
    const prevIdx = idx <= 0 ? list.length - 1 : idx - 1;
    playTrack(list[prevIdx], list);
  }, [queue, tracks, currentTrack, playTrack]);

  const handleSeek = useCallback((sec) => {
    if (!audioRef.current) return;
    const target = Math.max(0, sec);
    audioRef.current.currentTime = target;
    setCurrentTime(target);
  }, []);

  const handleSelectMood = useCallback((moodId) => {
    setSelectedMood(moodId);
    if (moodId !== 'all') setThemeMood(moodId);
    if (activeView !== 'home' && activeView !== 'explore') {
      setActiveView('home');
    }
  }, [activeView]);

  const handleAmbientChange = useCallback((type, level) => {
    setAmbientLevels((prev) => ({ ...prev, [type]: level }));
    audioEngine.setAmbientLevel(type, level);
  }, []);

  const handleToggleLike = useCallback(
    async (track) => {
      if (!user) {
        setAuthModal('login');
        showToast('Đăng nhập để lưu bài hát yêu thích nhé!', 'error');
        return;
      }
      try {
        const res = await api.toggleLike(track.id);
        setTracks((prev) => prev.map((t) => (t.id === track.id ? { ...t, liked: res.liked } : t)));
        setQueue((prev) => prev.map((t) => (t.id === track.id ? { ...t, liked: res.liked } : t)));
        if (currentTrack?.id === track.id) {
          setCurrentTrack((prev) => (prev ? { ...prev, liked: res.liked } : prev));
        }
        if (activeView === 'liked' && !res.liked) {
          setTracks((prev) => prev.filter((t) => t.id !== track.id));
        }
        showToast(res.liked ? `Đã thả tim "${track.title}"` : `Đã bỏ thả tim "${track.title}"`);
      } catch (err) {
        showToast(err.message, 'error');
      }
    },
    [user, currentTrack?.id, activeView, showToast]
  );

  const handleAddToPlaylist = useCallback(
    async (playlistId, track) => {
      try {
        await api.addTrackToPlaylist(playlistId, track.id);
        refreshPlaylists();
        showToast(`Đã thêm "${track.title}" vào playlist`);
      } catch (err) {
        showToast(err.message, 'error');
      }
    },
    [refreshPlaylists, showToast]
  );

  const handleRemoveFromPlaylist = useCallback(
    async (playlistId, track) => {
      try {
        await api.removeTrackFromPlaylist(playlistId, track.id);
        setTracks((prev) => prev.filter((t) => t.id !== track.id));
        refreshPlaylists();
        showToast(`Đã gỡ "${track.title}" khỏi playlist`);
      } catch (err) {
        showToast(err.message, 'error');
      }
    },
    [refreshPlaylists, showToast]
  );

  const handleDeletePlaylist = useCallback(
    async (pl) => {
      if (!window.confirm(`Xóa playlist "${pl.name}"?`)) return;
      try {
        await api.deletePlaylist(pl.id);
        refreshPlaylists();
        if (activeView === 'playlist' && selectedPlaylist?.id === pl.id) {
          setActiveView('home');
          setSelectedPlaylist(null);
        }
        showToast(`Đã xóa playlist "${pl.name}"`);
      } catch (err) {
        showToast(err.message, 'error');
      }
    },
    [refreshPlaylists, activeView, selectedPlaylist?.id, showToast]
  );

  const handleDeleteTrack = useCallback(
    async (track) => {
      if (!window.confirm(`Xóa bài hát "${track.title}" khỏi server?`)) return;
      try {
        await api.deleteTrack(track.id);
        setTracks((prev) => prev.filter((t) => t.id !== track.id));
        setQueue((prev) => prev.filter((t) => t.id !== track.id));
        if (currentTrack?.id === track.id) {
          audioRef.current?.pause();
          setIsPlaying(false);
          setCurrentTrack(null);
        }
        refreshMoodStats();
        showToast(`Đã xóa "${track.title}"`);
      } catch (err) {
        showToast(err.message, 'error');
      }
    },
    [currentTrack?.id, refreshMoodStats, showToast]
  );

  const handleSelectPlaylist = useCallback((id) => {
    const found = playlists.find((p) => p.id === id) || { id };
    setSelectedPlaylist(found);
    setActiveView('playlist');
    if (found.mood) setThemeMood(found.mood);
  }, [playlists]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e) => {
      const tag = e.target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || e.target?.isContentEditable) return;

      if (e.code === 'Space') {
        e.preventDefault();
        togglePlay();
      } else if (e.code === 'ArrowRight') {
        e.preventDefault();
        handleSeek(currentTime + 5);
      } else if (e.code === 'ArrowLeft') {
        e.preventDefault();
        handleSeek(currentTime - 5);
      } else if (e.code === 'ArrowUp') {
        e.preventDefault();
        setIsMuted(false);
        setVolume((v) => Math.min(1, +(v + 0.05).toFixed(2)));
      } else if (e.code === 'ArrowDown') {
        e.preventDefault();
        setVolume((v) => Math.max(0, +(v - 0.05).toFixed(2)));
      } else if (['1', '2', '3', '4', '5'].includes(e.key)) {
        const mood = MOODS[Number(e.key) - 1];
        if (mood) {
          handleSelectMood(mood.id);
          showToast(`Chuyển sang Mood: ${mood.label}`);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [togglePlay, handleSeek, currentTime, handleSelectMood, showToast]);

  const viewTitle = useMemo(() => {
    if (activeView === 'liked') return 'Bài hát đã thả tim';
    if (activeView === 'recent') return 'Nghe gần đây';
    if (activeView === 'uploads') return 'Nhạc bạn đã tải lên';
    if (activeView === 'playlist') return selectedPlaylist?.name || 'Playlist';
    if (activeView === 'explore') return 'Khám phá theo Mood';
    return selectedMood === 'all' ? 'Tất cả giai điệu' : `Mood: ${MOOD_MAP[selectedMood]?.label}`;
  }, [activeView, selectedPlaylist?.name, selectedMood]);

  const heroMood = selectedMood !== 'all' ? MOOD_MAP[selectedMood] : currentTheme;

  return (
    <div className="vibe-shell flex flex-col">
      {/* Dynamic Ambient Orbs */}
      <div className="ambient-orb ambient-orb-1" />
      <div className="ambient-orb ambient-orb-2" />

      {/* Hidden HTML5 Audio */}
      <audio
        ref={audioRef}
        crossOrigin="anonymous"
        preload="metadata"
        onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => setDuration(e.currentTarget.duration || 0)}
        onEnded={handleNext}
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
      />

      {/* Main 3-column workspace */}
      <div className="relative z-10 flex min-h-0 flex-1 overflow-hidden">
        <Sidebar
          activeView={activeView}
          onSelectView={(v) => {
            setActiveView(v);
            if (v !== 'playlist') setSelectedPlaylist(null);
          }}
          playlists={playlists}
          selectedPlaylistId={selectedPlaylist?.id}
          onSelectPlaylist={handleSelectPlaylist}
          onOpenCreatePlaylist={() => setPlaylistModalOpen(true)}
          onDeletePlaylist={handleDeletePlaylist}
          onOpenUpload={() => setUploadOpen(true)}
          user={user}
          onOpenAuth={(m) => setAuthModal(m)}
          mobileOpen={mobileMenuOpen}
          onCloseMobile={() => setMobileMenuOpen(false)}
        />

        {/* Center Column */}
        <main className="flex min-w-0 flex-1 flex-col gap-3 overflow-hidden p-3">
          <Header
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            user={user}
            onOpenAuth={(m) => setAuthModal(m)}
            onLogout={() => {
              setToken('');
              setUser(null);
              setPlaylists([]);
              setActiveView('home');
              showToast('Đã đăng xuất.');
            }}
            onToggleMobileMenu={() => setMobileMenuOpen(true)}
            rightPanelOpen={rightPanelOpen}
            onToggleRightPanel={() => setRightPanelOpen((o) => !o)}
          />

          <div className="vibe-scroll flex-1 space-y-5 overflow-y-auto pb-4 pr-1">
            {/* Hero Mood Banner (Home & Explore) */}
            {(activeView === 'home' || activeView === 'explore') && (
              <>
                <section
                  className="glass-card relative overflow-hidden rounded-3xl p-6 sm:p-7"
                  style={{
                    background: heroMood.gradient,
                    borderColor: `${heroMood.accent}44`,
                  }}
                >
                  <div className="relative z-10 flex flex-col justify-between gap-5 md:flex-row md:items-end">
                    <div className="max-w-xl">
                      <div
                        className="mb-3 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold"
                        style={{ background: heroMood.badgeBg, color: heroMood.badgeText }}
                      >
                        <Sparkles className="h-3.5 w-3.5" />
                        <span>Vibe hiện tại • {heroMood.label}</span>
                      </div>
                      <h1 className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
                        {heroMood.heroTitle}
                      </h1>
                      <p className="mt-2 text-sm leading-relaxed text-slate-200/85">
                        {heroMood.heroDesc}
                      </p>
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-2.5">
                      <button
                        onClick={() => tracks.length && playTrack(tracks[0], tracks)}
                        className="mood-accent-btn flex items-center gap-2 rounded-2xl px-5 py-2.5 text-sm font-bold"
                      >
                        <Play className="h-4 w-4 fill-slate-950" />
                        <span>Phát ngay</span>
                      </button>
                      <button
                        onClick={() => {
                          if (!tracks.length) return;
                          setShuffle(true);
                          const pick = tracks[Math.floor(Math.random() * tracks.length)];
                          playTrack(pick, tracks);
                        }}
                        className="flex items-center gap-2 rounded-2xl border border-white/15 bg-black/25 px-4 py-2.5 text-sm font-semibold text-white backdrop-blur-md transition hover:bg-white/12"
                      >
                        <Shuffle className="h-4 w-4" />
                        <span>Ngẫu nhiên</span>
                      </button>
                    </div>
                  </div>
                </section>

                {/* Mood Strip */}
                <section className="space-y-2.5">
                  <div className="flex items-center justify-between px-1">
                    <h2 className="text-sm font-semibold text-slate-200">
                      Chọn tâm trạng hôm nay <span className="ml-1 text-xs font-normal text-slate-400">(phím tắt 1–5)</span>
                    </h2>
                  </div>
                  <MoodStrip
                    activeMood={selectedMood}
                    moodCounts={moodCounts}
                    onSelectMood={handleSelectMood}
                  />
                </section>
              </>
            )}

            {/* Explore Mood Cards Grid */}
            {activeView === 'explore' && (
              <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {MOODS.map((m) => {
                  const Icon = MOOD_ICONS[m.icon] || Headphones;
                  const count = moodCounts[m.id] || 0;
                  return (
                    <button
                      key={m.id}
                      onClick={() => {
                        handleSelectMood(m.id);
                        setActiveView('home');
                      }}
                      className="glass-card group flex flex-col justify-between rounded-2xl p-4 text-left hover:-translate-y-0.5"
                      style={{
                        background: m.gradient,
                        borderColor: selectedMood === m.id ? m.accent : 'rgba(255,255,255,0.1)',
                      }}
                    >
                      <div className="flex items-start justify-between">
                        <span
                          className="flex h-10 w-10 items-center justify-center rounded-xl"
                          style={{ background: m.badgeBg, color: m.badgeText }}
                        >
                          <Icon className="h-5 w-5" />
                        </span>
                        <span className="rounded-full bg-black/25 px-2.5 py-0.5 text-[11px] font-medium text-slate-200">
                          {count} bài
                        </span>
                      </div>
                      <div className="mt-4">
                        <div className="text-base font-bold text-white">{m.label}</div>
                        <div className="mt-0.5 text-xs text-slate-300/85">{m.shortDesc}</div>
                      </div>
                    </button>
                  );
                })}
              </section>
            )}

            {/* Playlist Header */}
            {activeView === 'playlist' && selectedPlaylist && (
              <section
                className="glass-card flex items-center justify-between gap-4 rounded-3xl p-5"
                style={{
                  background: (MOOD_MAP[selectedPlaylist.mood] || MOOD_MAP.chill).gradient,
                }}
              >
                <div className="flex items-center gap-4">
                  <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white/12 text-white">
                    <ListMusic className="h-7 w-7" />
                  </div>
                  <div>
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-300">
                      Playlist cá nhân
                    </div>
                    <h1 className="text-2xl font-bold text-white">{selectedPlaylist.name}</h1>
                    <p className="text-xs text-slate-300">
                      {selectedPlaylist.description || 'Chưa có mô tả'} • {tracks.length} bài hát
                    </p>
                  </div>
                </div>
                {tracks.length > 0 && (
                  <button
                    onClick={() => playTrack(tracks[0], tracks)}
                    className="mood-accent-btn flex items-center gap-2 rounded-2xl px-4 py-2 text-sm font-semibold"
                  >
                    <Play className="h-4 w-4 fill-slate-950" />
                    <span>Phát tất cả</span>
                  </button>
                )}
              </section>
            )}

            {/* Tracklist Section */}
            <section className="space-y-3">
              <div className="flex items-center justify-between px-1">
                <h2 className="text-base font-bold text-white">
                  {viewTitle}
                  <span className="ml-2 text-xs font-medium text-slate-400">
                    ({tracks.length} bài)
                  </span>
                </h2>
              </div>

              {loadingTracks ? (
                <div className="glass-card flex items-center justify-center rounded-2xl py-16 text-sm text-slate-400">
                  Đang tải danh sách nhạc...
                </div>
              ) : (activeView === 'liked' || activeView === 'recent' || activeView === 'uploads') &&
                !user ? (
                <div className="glass-card flex flex-col items-center justify-center gap-3 rounded-2xl px-6 py-14 text-center">
                  <p className="text-sm text-slate-300">
                    Đăng nhập tài khoản VibeMusic để sử dụng mục này và lưu dữ liệu trên server.
                  </p>
                  <button
                    onClick={() => setAuthModal('login')}
                    className="mood-accent-btn rounded-xl px-5 py-2 text-sm font-semibold"
                  >
                    Đăng nhập ngay
                  </button>
                </div>
              ) : (
                <TrackList
                  tracks={tracks}
                  currentTrack={currentTrack}
                  isPlaying={isPlaying}
                  onPlayTrack={playTrack}
                  onToggleLike={handleToggleLike}
                  playlists={playlists}
                  onAddToPlaylist={handleAddToPlaylist}
                  onRemoveFromPlaylist={handleRemoveFromPlaylist}
                  onDeleteTrack={handleDeleteTrack}
                  user={user}
                  inPlaylistId={activeView === 'playlist' ? selectedPlaylist?.id : null}
                  emptyMessage={
                    activeView === 'uploads'
                      ? 'Bạn chưa tải bài hát nào lên. Bấm "Tải nhạc lên" ở thanh bên nhé!'
                      : activeView === 'liked'
                        ? 'Bạn chưa thả tim bài hát nào.'
                        : activeView === 'recent'
                          ? 'Hãy phát một bài hát để ghi vào lịch sử nghe gần đây.'
                          : 'Không tìm thấy bài hát phù hợp.'
                  }
                />
              )}
            </section>
          </div>
        </main>

        {/* Right Panel */}
        {rightPanelOpen && (
          <div className="flex py-3 pr-3">
            <NowPlayingPanel
              currentTrack={currentTrack}
              isPlaying={isPlaying}
              currentTime={currentTime}
              analyser={analyser}
              queue={queue}
              onPlayTrack={playTrack}
              onSeek={handleSeek}
              ambientLevels={ambientLevels}
              onAmbientChange={handleAmbientChange}
              onClose={() => setRightPanelOpen(false)}
            />
          </div>
        )}
      </div>

      {/* Bottom Player Bar */}
      <PlayerBar
        currentTrack={currentTrack}
        isPlaying={isPlaying}
        currentTime={currentTime}
        duration={duration}
        volume={volume}
        isMuted={isMuted}
        shuffle={shuffle}
        repeatMode={repeatMode}
        onTogglePlay={togglePlay}
        onPrev={handlePrev}
        onNext={handleNext}
        onSeek={handleSeek}
        onVolumeChange={(v) => {
          setIsMuted(false);
          setVolume(v);
        }}
        onToggleMute={() => setIsMuted((m) => !m)}
        onToggleShuffle={() => setShuffle((s) => !s)}
        onCycleRepeat={() =>
          setRepeatMode((m) => (m === 'off' ? 'all' : m === 'all' ? 'one' : 'off'))
        }
        onToggleLike={handleToggleLike}
      />

      {/* Modals */}
      {authModal && (
        <AuthModal
          initialMode={authModal}
          onClose={() => setAuthModal(null)}
          onSuccess={({ token, user: loggedInUser }) => {
            setToken(token);
            setUser(loggedInUser);
            setAuthModal(null);
            showToast(`Xin chào ${loggedInUser.name}!`);
          }}
        />
      )}

      {uploadOpen && (
        <UploadModal
          defaultMood={selectedMood}
          onClose={() => setUploadOpen(false)}
          onUploaded={(track) => {
            setUploadOpen(false);
            refreshMoodStats();
            loadViewTracks();
            showToast(`Đã tải lên "${track.title}"!`);
            playTrack(track, [track, ...tracks]);
          }}
        />
      )}

      {playlistModalOpen && (
        <PlaylistModal
          defaultMood={selectedMood}
          onClose={() => setPlaylistModalOpen(false)}
          onCreated={(pl) => {
            setPlaylistModalOpen(false);
            refreshPlaylists();
            setSelectedPlaylist(pl);
            setActiveView('playlist');
            showToast(`Đã tạo playlist "${pl.name}"!`);
          }}
        />
      )}

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
