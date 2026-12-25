import {
  Compass,
  Heart,
  History,
  Home,
  ListMusic,
  Plus,
  Trash2,
  Upload,
  Waves,
} from 'lucide-react';
import { MOOD_MAP } from '../data/moods.js';

export default function Sidebar({
  activeView,
  onSelectView,
  playlists,
  selectedPlaylistId,
  onSelectPlaylist,
  onOpenCreatePlaylist,
  onDeletePlaylist,
  onOpenUpload,
  user,
  onOpenAuth,
  mobileOpen,
  onCloseMobile,
}) {
  const navItems = [
    { id: 'home', label: 'Trang chủ', icon: Home },
    { id: 'explore', label: 'Khám phá Mood', icon: Compass },
    { id: 'liked', label: 'Đã thả tim', icon: Heart },
    { id: 'recent', label: 'Nghe gần đây', icon: History },
    { id: 'uploads', label: 'Nhạc của tôi', icon: Upload },
  ];

  const handleNav = (id) => {
    onSelectView(id);
    onCloseMobile?.();
  };

  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/60 backdrop-blur-sm lg:hidden"
          onClick={onCloseMobile}
        />
      )}
      <aside
        className={`glass-panel fixed inset-y-0 left-0 z-40 flex w-64 shrink-0 flex-col rounded-none border-y-0 border-l-0 p-4 transition-transform duration-300 lg:static lg:m-3 lg:mr-0 lg:rounded-2xl lg:border lg:translate-x-0 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Brand */}
        <button
          onClick={() => handleNav('home')}
          className="mb-6 flex items-center gap-3 rounded-xl px-2 py-1.5 text-left transition hover:bg-white/5"
        >
          <div
            className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-950 shadow-lg"
            style={{
              background: 'linear-gradient(135deg, var(--mood-accent), var(--mood-accent-2))',
              boxShadow: '0 6px 22px -4px var(--mood-accent)',
            }}
          >
            <Waves className="h-5 w-5" strokeWidth={2.5} />
          </div>
          <div>
            <div className="text-lg font-bold tracking-tight text-white">VibeMusic</div>
            <div className="text-[11px] font-medium text-slate-400">Nghe nhạc theo tâm trạng</div>
          </div>
        </button>

        {/* Main Nav */}
        <nav className="space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                onClick={() => handleNav(item.id)}
                className={`group flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                  active
                    ? 'bg-white/12 text-white shadow-inner'
                    : 'text-slate-300/80 hover:bg-white/6 hover:text-white'
                }`}
              >
                <Icon
                  className="h-4 w-4 transition"
                  style={active ? { color: 'var(--mood-accent)' } : undefined}
                />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Quick upload button */}
        <button
          onClick={() => {
            onCloseMobile?.();
            user ? onOpenUpload() : onOpenAuth('login');
          }}
          className="mood-accent-btn mt-4 flex w-full items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold"
        >
          <Upload className="h-4 w-4" />
          <span>Tải nhạc lên</span>
        </button>

        {/* Playlists */}
        <div className="mt-6 flex min-h-0 flex-1 flex-col">
          <div className="mb-2 flex items-center justify-between px-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Playlist của bạn
            </span>
            <button
              onClick={() => (user ? onOpenCreatePlaylist() : onOpenAuth('login'))}
              title="Tạo playlist mới"
              className="rounded-lg p-1 text-slate-400 transition hover:bg-white/10 hover:text-white"
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>

          <div className="vibe-scroll flex-1 space-y-1 overflow-y-auto pr-1">
            {!user ? (
              <div className="rounded-xl border border-dashed border-white/12 bg-white/[0.02] p-3 text-xs leading-relaxed text-slate-400">
                Đăng nhập để lưu playlist cá nhân, thả tim và tải file nhạc riêng lên server.
              </div>
            ) : playlists.length === 0 ? (
              <div className="px-2 py-3 text-xs text-slate-500">
                Chưa có playlist nào. Nhấn dấu + để tạo nhé!
              </div>
            ) : (
              playlists.map((pl) => {
                const active = activeView === 'playlist' && selectedPlaylistId === pl.id;
                const mood = MOOD_MAP[pl.mood] || MOOD_MAP.chill;
                return (
                  <div
                    key={pl.id}
                    className={`group flex items-center gap-2 rounded-xl px-2.5 py-2 transition ${
                      active ? 'bg-white/12 text-white' : 'text-slate-300/80 hover:bg-white/6 hover:text-white'
                    }`}
                  >
                    <button
                      onClick={() => {
                        onSelectPlaylist(pl.id);
                        onCloseMobile?.();
                      }}
                      className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                    >
                      <span
                        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg"
                        style={{ background: mood.badgeBg, color: mood.badgeText }}
                      >
                        <ListMusic className="h-3.5 w-3.5" />
                      </span>
                      <div className="min-w-0">
                        <div className="truncate text-sm font-medium">{pl.name}</div>
                        <div className="text-[11px] text-slate-400">{pl.track_count || 0} bài</div>
                      </div>
                    </button>
                    <button
                      onClick={() => onDeletePlaylist(pl)}
                      title="Xóa playlist"
                      className="rounded-lg p-1 text-slate-500 opacity-0 transition hover:bg-rose-500/20 hover:text-rose-300 group-hover:opacity-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </aside>
    </>
  );
}
