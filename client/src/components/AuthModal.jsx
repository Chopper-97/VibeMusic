import { useState } from 'react';
import { Loader2, Lock, Mail, User, Waves, X } from 'lucide-react';
import { api } from '../lib/api.js';

export default function AuthModal({ initialMode = 'login', onClose, onSuccess }) {
  const [mode, setMode] = useState(initialMode);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const result =
        mode === 'register'
          ? await api.register({ name, email, password })
          : await api.login({ email, password });
      onSuccess(result);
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

        <div className="mb-6 flex items-center gap-3">
          <div
            className="flex h-11 w-11 items-center justify-center rounded-2xl text-slate-950"
            style={{ background: 'linear-gradient(135deg, var(--mood-accent), var(--mood-accent-2))' }}
          >
            <Waves className="h-5 w-5" strokeWidth={2.5} />
          </div>
          <div>
            <h2 className="text-xl font-bold text-white">
              {mode === 'register' ? 'Tạo tài khoản VibeMusic' : 'Chào mừng trở lại'}
            </h2>
            <p className="text-xs text-slate-400">
              {mode === 'register'
                ? 'Lưu playlist riêng & tải nhạc yêu thích lên server'
                : 'Đăng nhập để đồng bộ thư viện âm nhạc của bạn'}
            </p>
          </div>
        </div>

        {/* Toggle */}
        <div className="mb-5 grid grid-cols-2 gap-1 rounded-xl border border-white/10 bg-white/[0.04] p-1">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError('');
            }}
            className={`rounded-lg py-2 text-xs font-semibold transition ${
              mode === 'login' ? 'bg-white/14 text-white' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Đăng nhập
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setError('');
            }}
            className={`rounded-lg py-2 text-xs font-semibold transition ${
              mode === 'register' ? 'bg-white/14 text-white' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Đăng ký
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {mode === 'register' && (
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">Tên hiển thị</label>
              <div className="relative">
                <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ví dụ: Minh Anh"
                  className="w-full rounded-xl border border-white/12 bg-white/[0.05] py-2.5 pl-9 pr-3 text-sm text-white outline-none transition focus:border-white/30"
                />
              </div>
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">Email</label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="ban@example.com"
                className="w-full rounded-xl border border-white/12 bg-white/[0.05] py-2.5 pl-9 pr-3 text-sm text-white outline-none transition focus:border-white/30"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">Mật khẩu</label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Tối thiểu 6 ký tự"
                className="w-full rounded-xl border border-white/12 bg-white/[0.05] py-2.5 pl-9 pr-3 text-sm text-white outline-none transition focus:border-white/30"
              />
            </div>
          </div>

          {error && (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/12 px-3 py-2 text-xs text-rose-200">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="mood-accent-btn flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-semibold disabled:opacity-60"
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>{mode === 'register' ? 'Đăng ký & bắt đầu nghe' : 'Đăng nhập'}</span>
          </button>
        </form>
      </div>
    </div>
  );
}
