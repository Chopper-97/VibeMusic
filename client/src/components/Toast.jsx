import { CheckCircle2, AlertCircle, X } from 'lucide-react';

export default function Toast({ toast, onDismiss }) {
  if (!toast) return null;
  const isError = toast.type === 'error';

  return (
    <div className="fixed bottom-24 right-5 z-[60] max-w-sm">
      <div
        className={`glass-panel-strong flex items-center gap-2.5 rounded-2xl border px-4 py-3 text-sm shadow-2xl ${
          isError ? 'border-rose-400/40 text-rose-100' : 'border-emerald-400/35 text-slate-100'
        }`}
      >
        {isError ? (
          <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
        ) : (
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
        )}
        <span className="flex-1 text-xs leading-snug">{toast.message}</span>
        <button onClick={onDismiss} className="rounded-md p-0.5 text-slate-400 hover:text-white">
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
