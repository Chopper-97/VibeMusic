import { Flame, Headphones, Leaf, Moon, Sparkles, Sun } from 'lucide-react';
import { MOODS } from '../data/moods.js';

const ICONS = {
  focus: Headphones,
  moon: Moon,
  sun: Sun,
  flame: Flame,
  leaf: Leaf,
};

export default function MoodStrip({ activeMood, moodCounts, onSelectMood, showAllChip = true }) {
  return (
    <div className="flex items-center gap-2.5 overflow-x-auto pb-1 vibe-scroll">
      {showAllChip && (
        <button
          onClick={() => onSelectMood('all')}
          className={`flex shrink-0 items-center gap-2 rounded-2xl border px-3.5 py-2.5 text-sm font-medium transition ${
            activeMood === 'all'
              ? 'border-white/30 bg-white/14 text-white shadow-lg'
              : 'border-white/8 bg-white/[0.03] text-slate-300 hover:border-white/18 hover:bg-white/[0.07]'
          }`}
        >
          <Sparkles className="h-4 w-4 text-slate-200" />
          <span>Tất cả</span>
        </button>
      )}

      {MOODS.map((mood) => {
        const Icon = ICONS[mood.icon] || Headphones;
        const selected = activeMood === mood.id;
        const count = moodCounts?.[mood.id] ?? 0;

        return (
          <button
            key={mood.id}
            onClick={() => onSelectMood(mood.id)}
            className="group relative flex shrink-0 items-center gap-2.5 overflow-hidden rounded-2xl border px-3.5 py-2 text-left transition"
            style={{
              background: selected ? mood.gradient : 'rgba(255,255,255,0.03)',
              borderColor: selected ? mood.accent : 'rgba(255,255,255,0.08)',
              boxShadow: selected ? `0 8px 26px -10px ${mood.accent}` : undefined,
            }}
          >
            <span
              className="flex h-8 w-8 items-center justify-center rounded-xl transition"
              style={{
                background: selected ? mood.accent : mood.badgeBg,
                color: selected ? '#06080e' : mood.badgeText,
              }}
            >
              <Icon className="h-4 w-4" />
            </span>
            <div>
              <div className="flex items-center gap-1.5">
                <span className={`text-sm font-semibold ${selected ? 'text-white' : 'text-slate-200'}`}>
                  {mood.label}
                </span>
                <span className="rounded bg-white/8 px-1.5 py-0.5 text-[10px] font-medium text-slate-400">
                  {mood.key}
                </span>
              </div>
              <div className="text-[11px] text-slate-400">{count} bài hát</div>
            </div>
          </button>
        );
      })}
    </div>
  );
}
