// Web Audio API analyser + live ambient noise generator (Rain, Night Wind, Vinyl Crackle)

class VibeAudioEngine {
  constructor() {
    this.ctx = null;
    this.analyser = null;
    this.source = null;
    this.connectedAudio = null;
    this.ambient = {
      rain: null,
      wind: null,
      vinyl: null,
    };
  }

  ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  connectAudioElement(audioEl) {
    if (!audioEl || this.connectedAudio === audioEl) return this.analyser;
    const ctx = this.ensureContext();
    this.analyser = ctx.createAnalyser();
    this.analyser.fftSize = 128;
    this.analyser.smoothingTimeConstant = 0.82;

    this.source = ctx.createMediaElementSource(audioEl);
    this.source.connect(this.analyser);
    this.analyser.connect(ctx.destination);
    this.connectedAudio = audioEl;
    return this.analyser;
  }

  createNoiseBuffer(type) {
    const ctx = this.ensureContext();
    const length = ctx.sampleRate * 3;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);

    if (type === 'vinyl') {
      for (let i = 0; i < length; i++) {
        const hiss = (Math.random() * 2 - 1) * 0.04;
        const pop = Math.random() > 0.9994 ? (Math.random() * 2 - 1) * 0.85 : 0;
        data[i] = hiss + pop;
      }
    } else if (type === 'rain') {
      // Pink-ish noise
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.969 * b2 + white * 0.153852;
        b3 = 0.8665 * b3 + white * 0.3104856;
        b4 = 0.55 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.016898;
        data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.08;
        b6 = white * 0.115926;
      }
    } else {
      // Soft wind (brown noise)
      let lastOut = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        lastOut = (lastOut + 0.02 * white) / 1.02;
        data[i] = lastOut * 1.9;
      }
    }

    return buffer;
  }

  setAmbientLevel(type, level) {
    const clamped = Math.max(0, Math.min(1, Number(level) || 0));
    if (clamped === 0) {
      const node = this.ambient[type];
      if (node) {
        try {
          node.gain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.08);
        } catch {
          // ignore
        }
      }
      return;
    }

    const ctx = this.ensureContext();
    let entry = this.ambient[type];

    if (!entry) {
      const src = ctx.createBufferSource();
      src.buffer = this.createNoiseBuffer(type);
      src.loop = true;

      const filter = ctx.createBiquadFilter();
      if (type === 'rain') {
        filter.type = 'bandpass';
        filter.frequency.value = 1150;
        filter.Q.value = 0.45;
      } else if (type === 'wind') {
        filter.type = 'lowpass';
        filter.frequency.value = 420;
      } else {
        filter.type = 'highpass';
        filter.frequency.value = 900;
      }

      const gain = ctx.createGain();
      gain.gain.value = 0;

      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start();

      entry = { src, filter, gain };
      this.ambient[type] = entry;
    }

    const maxGain = type === 'rain' ? 0.35 : type === 'wind' ? 0.42 : 0.25;
    entry.gain.gain.setTargetAtTime(clamped * maxGain, ctx.currentTime, 0.1);
  }
}

export const audioEngine = new VibeAudioEngine();
