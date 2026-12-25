import { execute, queryOne } from './db.js';
import { isCloudStorage, localFileExists, saveFile } from './storage.js';

const SAMPLE_RATE = 22050;

function buildWavStereoBuffer(durationSec, sampleFn) {
  const numSamples = Math.floor(SAMPLE_RATE * durationSec);
  const numChannels = 2;
  const bytesPerSample = 2;
  const dataSize = numSamples * numChannels * bytesPerSample;
  const buffer = Buffer.alloc(44 + dataSize);

  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(36 + dataSize, 4);
  buffer.write('WAVE', 8);
  buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20); // PCM
  buffer.writeUInt16LE(numChannels, 22);
  buffer.writeUInt32LE(SAMPLE_RATE, 24);
  buffer.writeUInt32LE(SAMPLE_RATE * numChannels * bytesPerSample, 28);
  buffer.writeUInt16LE(numChannels * bytesPerSample, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write('data', 36);
  buffer.writeUInt32LE(dataSize, 40);

  let offset = 44;
  const fadeSamples = Math.floor(SAMPLE_RATE * 1.2);
  for (let i = 0; i < numSamples; i++) {
    const t = i / SAMPLE_RATE;
    let fade = 1;
    if (i < fadeSamples) fade = i / fadeSamples;
    else if (i > numSamples - fadeSamples) fade = (numSamples - i) / fadeSamples;

    const [leftRaw, rightRaw] = sampleFn(t, durationSec);
    const l = Math.max(-1, Math.min(1, leftRaw * fade * 0.85));
    const r = Math.max(-1, Math.min(1, rightRaw * fade * 0.85));

    buffer.writeInt16LE(Math.round(l * 32767), offset);
    offset += 2;
    buffer.writeInt16LE(Math.round(r * 32767), offset);
    offset += 2;
  }

  return buffer;
}

function softWave(freq, t, warmth = 0.25) {
  const phase = 2 * Math.PI * freq * t;
  return Math.sin(phase) + warmth * Math.sin(phase * 2) * 0.35 + warmth * Math.sin(phase * 3) * 0.12;
}

function makeTrackSynth({ chords, bpm, style }) {
  const beatDur = 60 / bpm;
  const chordDur = beatDur * 4;

  return (t) => {
    const chordIdx = Math.floor(t / chordDur) % chords.length;
    const localT = t % chordDur;
    const beatT = t % beatDur;
    const chord = chords[chordIdx];

    const padEnv = Math.min(1, localT / 0.45) * (0.72 + 0.28 * Math.exp(-localT * 0.25));
    let padL = 0;
    let padR = 0;

    chord.forEach((freq, idx) => {
      const detune = (idx % 2 === 0 ? 1 : -1) * 0.0022;
      const w = softWave(freq * (1 + detune), t, style === 'energy' ? 0.4 : 0.2);
      const w2 = softWave(freq * (1 - detune), t, style === 'energy' ? 0.4 : 0.2);
      const pan = idx / Math.max(1, chord.length - 1);
      padL += w * (1 - pan * 0.45);
      padR += w2 * (0.55 + pan * 0.45);
    });
    padL = (padL / chord.length) * padEnv * 0.26;
    padR = (padR / chord.length) * padEnv * 0.26;

    const bassFreq = chord[0] / 2;
    const bassPulse = style === 'energy' ? Math.exp(-beatT * 4.5) * 0.9 + 0.25 : 0.65;
    const bass = Math.sin(2 * Math.PI * bassFreq * t) * bassPulse * 0.22;

    const stepDur = style === 'energy' || style === 'happy' ? beatDur / 2 : beatDur;
    const stepIdx = Math.floor(t / stepDur);
    const stepLocal = t % stepDur;
    const arpFreq = chord[stepIdx % chord.length] * (style === 'happy' || style === 'energy' ? 2 : 1.5);
    const arpEnv = Math.exp(-stepLocal * (style === 'energy' ? 6.5 : style === 'happy' ? 5.2 : 3.2));
    const arp = Math.sin(2 * Math.PI * arpFreq * t) * arpEnv * (style === 'chill' ? 0.14 : 0.2);
    const panShift = Math.sin(stepIdx * 1.1) * 0.35;

    let perc = 0;
    if (style === 'energy') {
      const kick = Math.sin(2 * Math.PI * (55 + 95 * Math.exp(-beatT * 28)) * beatT) * Math.exp(-beatT * 10);
      perc = kick * 0.26;
    } else if (style === 'happy') {
      const kick = Math.sin(2 * Math.PI * (65 + 70 * Math.exp(-beatT * 24)) * beatT) * Math.exp(-beatT * 12);
      perc = kick * 0.16;
    } else if (style === 'latenight') {
      const subBeat = t % (beatDur * 2);
      const pulse = Math.sin(2 * Math.PI * (48 + 45 * Math.exp(-subBeat * 20)) * subBeat) * Math.exp(-subBeat * 9);
      perc = pulse * 0.14;
    }

    return [
      padL + bass + arp * (0.65 - panShift * 0.35) + perc,
      padR + bass + arp * (0.65 + panShift * 0.35) + perc,
    ];
  };
}

function makeCoverSvg({ title, subtitle, c1, c2, c3, ringColor }) {
  const safeTitle = title.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const safeSub = subtitle.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 600" width="600" height="600">
  <defs>
    <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${c1}" />
      <stop offset="55%" stop-color="${c2}" />
      <stop offset="100%" stop-color="${c3}" />
    </linearGradient>
    <radialGradient id="glow1" cx="25%" cy="22%" r="55%">
      <stop offset="0%" stop-color="${ringColor}" stop-opacity="0.7" />
      <stop offset="100%" stop-color="${ringColor}" stop-opacity="0" />
    </radialGradient>
    <radialGradient id="glow2" cx="80%" cy="78%" r="50%">
      <stop offset="0%" stop-color="#ffffff" stop-opacity="0.22" />
      <stop offset="100%" stop-color="#ffffff" stop-opacity="0" />
    </radialGradient>
  </defs>
  <rect width="600" height="600" fill="url(#bg)" />
  <rect width="600" height="600" fill="url(#glow1)" />
  <rect width="600" height="600" fill="url(#glow2)" />
  <circle cx="300" cy="275" r="155" fill="none" stroke="rgba(255,255,255,0.22)" stroke-width="2" />
  <circle cx="300" cy="275" r="115" fill="rgba(255,255,255,0.06)" stroke="rgba(255,255,255,0.32)" stroke-width="1.5" />
  <circle cx="300" cy="275" r="68" fill="none" stroke="${ringColor}" stroke-opacity="0.85" stroke-width="3" />
  <circle cx="300" cy="275" r="18" fill="rgba(255,255,255,0.9)" />
  <text x="48" y="510" fill="rgba(255,255,255,0.95)" font-family="Segoe UI, sans-serif" font-size="36" font-weight="700">${safeTitle}</text>
  <text x="48" y="548" fill="rgba(255,255,255,0.7)" font-family="Segoe UI, sans-serif" font-size="22" font-weight="400">${safeSub}</text>
</svg>`;
}

const DEMO_TRACKS = [
  {
    slug: 'demo-focus-1',
    title: 'Trà Sáng Yên Tĩnh',
    artist: 'VibeMusic Studio',
    mood: 'focus',
    duration: 24,
    bpm: 76,
    style: 'focus',
    chords: [
      [220.0, 261.63, 329.63, 392.0],
      [174.61, 220.0, 261.63, 329.63],
      [196.0, 246.94, 293.66, 392.0],
      [164.81, 196.0, 246.94, 329.63],
    ],
    colors: ['#06242b', '#0d4a52', '#0b1829', '#2dd4bf'],
    lyrics: '[00:00]Hít sâu một hơi, tách trà ấm trên bàn\n[00:06]Từng dòng suy nghĩ chậm rãi lắng lại\n[00:12]Chỉ còn nhịp gõ phím và ánh nắng sớm\n[00:18]Tập trung trọn vẹn cho khoảnh khắc này',
  },
  {
    slug: 'demo-focus-2',
    title: 'Dòng Code Mượt Mà',
    artist: 'Minh Khoa',
    mood: 'focus',
    duration: 22,
    bpm: 82,
    style: 'focus',
    chords: [
      [261.63, 329.63, 392.0, 493.88],
      [220.0, 261.63, 329.63, 392.0],
      [146.83, 220.0, 261.63, 329.63],
      [196.0, 246.94, 293.66, 349.23],
    ],
    colors: ['#0a192f', '#134e5e', '#112240', '#38bdf8'],
    lyrics: '[00:00]Không còn thông báo, chỉ có màn hình sáng\n[00:06]Từng hàm ghép lại thành bản nhạc riêng\n[00:12]Một nhịp đều đặn trôi qua không vội\n[00:18]Hoàn thành thêm một ý tưởng mới',
  },
  {
    slug: 'demo-latenight-1',
    title: 'Phố Lên Đèn',
    artist: 'An Nhiên',
    mood: 'latenight',
    duration: 24,
    bpm: 68,
    style: 'latenight',
    chords: [
      [196.0, 233.08, 293.66, 349.23],
      [155.56, 196.0, 233.08, 293.66],
      [174.61, 207.65, 261.63, 311.13],
      [146.83, 174.61, 220.0, 261.63],
    ],
    colors: ['#120924', '#2e1065', '#0f172a', '#a855f7'],
    lyrics: '[00:00]Ánh đèn vàng trải dài cuối con dốc\n[00:06]Thành phố chậm lại sau nửa đêm\n[00:12]Đeo tai nghe lên, thế giới như nhỏ lại\n[00:18]Chỉ còn giai điệu ru êm giấc mơ',
  },
  {
    slug: 'demo-latenight-2',
    title: 'Tín Hiệu 2 Giờ Sáng',
    artist: 'Nocturne Lab',
    mood: 'latenight',
    duration: 24,
    bpm: 72,
    style: 'latenight',
    chords: [
      [207.65, 246.94, 311.13, 369.99],
      [164.81, 196.0, 246.94, 311.13],
      [185.0, 220.0, 277.18, 329.63],
      [146.83, 185.0, 220.0, 277.18],
    ],
    colors: ['#0c0a24', '#312e81', '#1e1b4b', '#818cf8'],
    lyrics: '[00:00]Ngoài ban công gió thổi nhẹ qua rèm\n[00:06]Sóng radio phát lại bản nhạc quen\n[00:12]Mọi lo âu gửi lại cho màn đêm\n[00:18]Để mai thức dậy nhẹ nhàng hơn',
  },
  {
    slug: 'demo-happy-1',
    title: 'Nắng Đầu Ngày',
    artist: 'Hạ Vy',
    mood: 'happy',
    duration: 20,
    bpm: 108,
    style: 'happy',
    chords: [
      [261.63, 329.63, 392.0, 493.88],
      [196.0, 246.94, 293.66, 392.0],
      [220.0, 261.63, 329.63, 392.0],
      [174.61, 220.0, 261.63, 329.63],
    ],
    colors: ['#431407', '#9a3412', '#7c2d12', '#fbbf24'],
    lyrics: '[00:00]Mở rèm cửa đón tia nắng rực rỡ\n[00:05]Hôm nay sẽ là một ngày thật vui\n[00:10]Bật nhịp nhạc tươi, mỉm cười thật khẽ\n[00:15]Cả bầu trời đang cùng mình ngân nga',
  },
  {
    slug: 'demo-happy-2',
    title: 'Cà Phê Cuối Tuần',
    artist: 'Breeze Collective',
    mood: 'happy',
    duration: 22,
    bpm: 102,
    style: 'happy',
    chords: [
      [293.66, 369.99, 440.0, 523.25],
      [246.94, 293.66, 369.99, 440.0],
      [196.0, 246.94, 293.66, 369.99],
      [220.0, 277.18, 329.63, 440.0],
    ],
    colors: ['#4a1d1f', '#b45309', '#78350f', '#fb923c'],
    lyrics: '[00:00]Ly cà phê sữa đá tan chậm trong nắng\n[00:06]Tiếng cười giòn tan góc phố quen thuộc\n[00:12]Chẳng cần vội vã cuối tuần thảnh thơi\n[00:17]Nhạc hay và bạn hiền đủ làm ấm lòng',
  },
  {
    slug: 'demo-energy-1',
    title: 'Đường Chạy Đêm',
    artist: 'Pulse Runner',
    mood: 'energy',
    duration: 20,
    bpm: 124,
    style: 'energy',
    chords: [
      [164.81, 196.0, 246.94, 329.63],
      [130.81, 164.81, 196.0, 261.63],
      [196.0, 246.94, 293.66, 392.0],
      [146.83, 185.0, 220.0, 293.66],
    ],
    colors: ['#2e0516', '#881337', '#4c0519', '#fb7185'],
    lyrics: '[00:00]Tăng tốc nhịp thở, bước chân dứt khoát\n[00:05]Mọi giới hạn hôm qua đã ở phía sau\n[00:10]Giữ vững nhịp đập cháy hết năng lượng\n[00:15]Tiến thẳng về đích không chần chừ',
  },
  {
    slug: 'demo-energy-2',
    title: 'Nhịp Đập Neon',
    artist: 'Kaito VN',
    mood: 'energy',
    duration: 20,
    bpm: 128,
    style: 'energy',
    chords: [
      [220.0, 261.63, 329.63, 440.0],
      [174.61, 220.0, 261.63, 349.23],
      [130.81, 164.81, 196.0, 261.63],
      [196.0, 246.94, 293.66, 392.0],
    ],
    colors: ['#3b0764', '#9d174d', '#1f0828', '#f43f5e'],
    lyrics: '[00:00]Đèn neon bật sáng theo từng tiếng bass\n[00:05]Nguồn năng lượng dâng trào khắp căn phòng\n[00:10]Đẩy mọi cảm xúc lên đỉnh cao mới\n[00:15]Cháy hết mình cùng nhịp điệu đêm nay',
  },
  {
    slug: 'demo-chill-1',
    title: 'Mưa Rơi Bên Hiên',
    artist: 'Mây Trắng',
    mood: 'chill',
    duration: 24,
    bpm: 64,
    style: 'chill',
    chords: [
      [174.61, 220.0, 261.63, 329.63],
      [164.81, 196.0, 246.94, 329.63],
      [146.83, 174.61, 220.0, 261.63],
      [130.81, 164.81, 196.0, 246.94],
    ],
    colors: ['#06201a', '#065f46', '#0f2922', '#34d399'],
    lyrics: '[00:00]Từng giọt mưa gõ khẽ lên mái tôn xanh\n[00:06]Mùi đất ẩm ùa vào theo làn gió mát\n[00:12]Cuộn tròn trong chăn, nghe nhạc thật chậm\n[00:18]Mọi thứ bình yên đến lạ kỳ',
  },
  {
    slug: 'demo-chill-2',
    title: 'Gió Chiều Đồi Thông',
    artist: 'Đà Lạt Acoustic',
    mood: 'chill',
    duration: 24,
    bpm: 70,
    style: 'chill',
    chords: [
      [196.0, 246.94, 293.66, 369.99],
      [164.81, 196.0, 246.94, 329.63],
      [261.63, 329.63, 392.0, 493.88],
      [146.83, 185.0, 220.0, 293.66],
    ],
    colors: ['#052e16', '#14532d', '#0c241c', '#4ade80'],
    lyrics: '[00:00]Hoàng hôn buông nhẹ qua hàng thông cao\n[00:06]Sương mỏng phủ kín lối đi quanh đồi\n[00:12]Hít lấy hương rừng, thả trôi mệt mỏi\n[00:18]Nghe thời gian trôi êm như làn gió',
  },
];

export async function seedDemoTracks() {
  const existing = await queryOne('SELECT COUNT(*) AS count FROM tracks WHERE is_demo = 1');
  if (Number(existing?.count || 0) >= DEMO_TRACKS.length) {
    return;
  }

  const seedOne = async (track) => {
    const audioFilename = `${track.slug}.wav`;
    const coverFilename = `${track.slug}.svg`;

    const existingRow = await queryOne(
      'SELECT id FROM tracks WHERE is_demo = 1 AND title = ?',
      [track.title]
    );
    if (existingRow) return;

    let audioUrl = `/uploads/audio/${audioFilename}`;
    let coverUrl = `/uploads/covers/${coverFilename}`;

    const tasks = [];
    if (isCloudStorage() || !localFileExists('audio', audioFilename)) {
      const synth = makeTrackSynth({ chords: track.chords, bpm: track.bpm, style: track.style });
      const wavBuf = buildWavStereoBuffer(track.duration, synth);
      tasks.push(
        saveFile({
          kind: 'audio',
          filename: audioFilename,
          buffer: wavBuf,
          contentType: 'audio/wav',
        }).then((url) => {
          audioUrl = url;
        })
      );
    }

    if (isCloudStorage() || !localFileExists('covers', coverFilename)) {
      const [c1, c2, c3, ringColor] = track.colors;
      const svg = makeCoverSvg({
        title: track.title,
        subtitle: track.artist,
        c1,
        c2,
        c3,
        ringColor,
      });
      tasks.push(
        saveFile({
          kind: 'covers',
          filename: coverFilename,
          buffer: Buffer.from(svg, 'utf8'),
          contentType: 'image/svg+xml',
        }).then((url) => {
          coverUrl = url;
        })
      );
    }

    if (tasks.length) await Promise.all(tasks);

    await execute(
      `INSERT INTO tracks (title, artist, mood, duration, audio_path, cover_path, lyrics, is_demo, is_public, play_count)
       VALUES (?, ?, ?, ?, ?, ?, ?, 1, 1, ?)`,
      [
        track.title,
        track.artist,
        track.mood,
        track.duration,
        audioUrl,
        coverUrl,
        track.lyrics,
        Math.floor(Math.random() * 180) + 25,
      ]
    );
  };

  // Run in parallel batches of 5 so initial cloud seeding finishes quickly inside serverless limits
  for (let i = 0; i < DEMO_TRACKS.length; i += 5) {
    await Promise.all(DEMO_TRACKS.slice(i, i + 5).map(seedOne));
  }
}
