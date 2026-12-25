export const MOODS = [
  {
    id: 'focus',
    key: '1',
    label: 'Tập trung',
    shortDesc: 'Lo-fi & nhịp đều làm việc sâu',
    heroTitle: 'Không gian tĩnh lặng để bứt tốc',
    heroDesc: 'Những giai điệu ấm và ít xao nhãng giúp bạn giữ trọn mạch suy nghĩ khi học tập hoặc gõ code.',
    accent: '#2dd4bf',
    accent2: '#38bdf8',
    glow: 'rgba(45, 212, 191, 0.26)',
    glow2: 'rgba(56, 189, 248, 0.18)',
    bgTint: '#05151a',
    gradient: 'linear-gradient(135deg, rgba(45,212,191,0.22), rgba(56,189,248,0.08))',
    badgeBg: 'rgba(45, 212, 191, 0.15)',
    badgeText: '#5eead4',
    icon: 'focus',
  },
  {
    id: 'latenight',
    key: '2',
    label: 'Đêm muộn',
    shortDesc: 'Synth chậm, sâu lắng sau nửa đêm',
    heroTitle: 'Khi thành phố tắt đèn, âm nhạc sáng lên',
    heroDesc: 'Tông tím trầm và dải bass dịu nhẹ dành cho những phút suy tư yên bình cuối ngày.',
    accent: '#a855f7',
    accent2: '#6366f1',
    glow: 'rgba(168, 85, 247, 0.28)',
    glow2: 'rgba(99, 102, 241, 0.2)',
    bgTint: '#0d071c',
    gradient: 'linear-gradient(135deg, rgba(168,85,247,0.24), rgba(99,102,241,0.08))',
    badgeBg: 'rgba(168, 85, 247, 0.16)',
    badgeText: '#d8b4fe',
    icon: 'moon',
  },
  {
    id: 'happy',
    key: '3',
    label: 'Vui vẻ',
    shortDesc: 'Rạng rỡ, nhẹ nhàng đầy hứng khởi',
    heroTitle: 'Bật lên chút nắng cho ngày thêm tươi',
    heroDesc: 'Hợp âm sáng và nhịp điệu vui tươi giúp kéo mood lên ngay từ nốt nhạc đầu tiên.',
    accent: '#fb923c',
    accent2: '#facc15',
    glow: 'rgba(251, 146, 60, 0.25)',
    glow2: 'rgba(250, 204, 21, 0.16)',
    bgTint: '#1a0e06',
    gradient: 'linear-gradient(135deg, rgba(251,146,60,0.24), rgba(250,204,21,0.08))',
    badgeBg: 'rgba(251, 146, 60, 0.16)',
    badgeText: '#fdba74',
    icon: 'sun',
  },
  {
    id: 'energy',
    key: '4',
    label: 'Năng lượng',
    shortDesc: 'Bass chắc, tempo nhanh bùng nổ',
    heroTitle: 'Đẩy giới hạn theo từng nhịp đập',
    heroDesc: 'Phù hợp cho lúc chạy bộ, tập gym hoặc khi bạn cần nạp gấp nguồn năng lượng tích cực.',
    accent: '#fb7185',
    accent2: '#ec4899',
    glow: 'rgba(251, 113, 133, 0.27)',
    glow2: 'rgba(236, 72, 153, 0.18)',
    bgTint: '#1a0710',
    gradient: 'linear-gradient(135deg, rgba(251,113,133,0.25), rgba(236,72,153,0.08))',
    badgeBg: 'rgba(251, 113, 133, 0.16)',
    badgeText: '#fda4af',
    icon: 'flame',
  },
  {
    id: 'chill',
    key: '5',
    label: 'Thư giãn',
    shortDesc: 'Mềm mại, dịu êm như chiều mưa',
    heroTitle: 'Thả trôi mỏi mệt trong làn gió nhẹ',
    heroDesc: 'Giai điệu acoustic và không gian thoáng đãng để nghỉ ngơi, đọc sách hoặc nhâm nhi trà ấm.',
    accent: '#34d399',
    accent2: '#10b981',
    glow: 'rgba(52, 211, 153, 0.24)',
    glow2: 'rgba(16, 185, 129, 0.15)',
    bgTint: '#061611',
    gradient: 'linear-gradient(135deg, rgba(52,211,153,0.22), rgba(16,185,129,0.08))',
    badgeBg: 'rgba(52, 211, 153, 0.16)',
    badgeText: '#6ee7b7',
    icon: 'leaf',
  },
];

export const MOOD_MAP = Object.fromEntries(MOODS.map((m) => [m.id, m]));

export function formatTime(seconds) {
  const s = Math.max(0, Math.floor(Number(seconds) || 0));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function parseLyrics(raw) {
  if (!raw || !raw.trim()) return [];
  const lines = raw.split(/\r?\n/);
  const timedPattern = /^\[(\d{1,2}):(\d{2})(?:\.\d{1,3})?\]\s*(.*)$/;
  const parsed = [];
  let hasTimestamps = false;

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const match = trimmed.match(timedPattern);
    if (match) {
      hasTimestamps = true;
      const time = Number(match[1]) * 60 + Number(match[2]);
      parsed.push({ time, text: match[3] || '♪' });
    } else {
      parsed.push({ time: null, text: trimmed });
    }
  }

  return hasTimestamps ? parsed : parsed.map((p) => ({ ...p, time: null }));
}
