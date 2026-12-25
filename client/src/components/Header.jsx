import { LogOut, Menu, PanelRight, Search, UserRound, X } from 'lucide-react';

export default function Header({
  searchQuery,
  onSearchChange,
  user,
  onOpenAuth,
  onLogout,
  onToggleMobileMenu,
  rightPanelOpen,
  onToggleRightPanel,
}) {
  return (
    <header className="glass-panel relative z-20 flex shrink-0 items-center gap-3 rounded-2xl px-3.5 py-2.5">
      <button
        onClick={onToggleMobileMenu}
        className="rounded-xl p-2 text-slate-300 transition hover:bg-white/10 lg:hidden"
        aria-label="Mở menu"
      >
        <Menu className="h-5 w-5" />
      </button>

      {/* Search */}
      <div className="relative flex-1 max-w-md">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Tìm bài hát, nghệ sĩ..."
          className="w-full rounded-xl border border-white/10 bg-white/[0.04] py-2 pl-9 pr-8 text-sm text-white placeholder:text-slate-400 outline-none transition focus:border-white/25 focus:bg-white/[0.08]"
        />
        {searchQuery && (
          <button
            onClick={() => onSearchChange('')}
            className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      <div className="ml-auto flex items-center gap-2">
        <button
          onClick={onToggleRightPanel}
          title={rightPanelOpen ? 'Ẩn bảng phát nhạc' : 'Mở bảng phát nhạc'}
          className={`hidden rounded-xl border p-2 transition xl:flex ${
            rightPanelOpen
              ? 'border-white/20 bg-white/12 text-white'
              : 'border-white/8 bg-white/[0.03] text-slate-400 hover:bg-white/10 hover:text-white'
          }`}
        >
          <PanelRight className="h-4 w-4" />
        </button>

        {user ? (
          <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] py-1 pl-1.5 pr-2">
            <div
              className="flex h-7 w-7 items-center justify-center rounded-lg text-xs font-bold text-slate-950"
              style={{ background: user.avatar_color || '#2dd4bf' }}
            >
              {user.name.slice(0, 1).toUpperCase()}
            </div>
            <span className="hidden max-w-[120px] truncate text-sm font-medium text-slate-100 sm:inline">
              {user.name}
            </span>
            <button
              onClick={onLogout}
              title="Đăng xuất"
              className="rounded-lg p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-rose-300"
            >
              <LogOut className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => onOpenAuth('login')}
              className="flex items-center gap-1.5 rounded-xl border border-white/12 bg-white/[0.04] px-3 py-1.5 text-sm font-medium text-slate-100 transition hover:bg-white/10"
            >
              <UserRound className="h-4 w-4" />
              <span className="hidden sm:inline">Đăng nhập</span>
            </button>
            <button
              onClick={() => onOpenAuth('register')}
              className="hidden rounded-xl bg-white px-3 py-1.5 text-sm font-semibold text-slate-950 transition hover:bg-slate-200 sm:inline"
            >
              Đăng ký
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
