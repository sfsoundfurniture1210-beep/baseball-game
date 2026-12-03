import { isSoundEnabled } from './state.js';

let ctx = null;
let unlocked = false;
let noiseBuffer = null;

function ensureContext() {
  if (typeof window === 'undefined') return null;
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return null;
  if (!ctx) {
    try {
      ctx = new AudioCtx();
    } catch {
      return null;
    }
  }
  if (ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }
  return ctx;
}

function getNoiseBuffer(audioCtx) {
  if (noiseBuffer && noiseBuffer.sampleRate === audioCtx.sampleRate) {
    return noiseBuffer;
  }
  const length = Math.floor(audioCtx.sampleRate * 0.6);
  const buffer = audioCtx.createBuffer(1, length, audioCtx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  noiseBuffer = buffer;
  return buffer;
}

function canPlay() {
  if (!isSoundEnabled()) return null;
  return ensureContext();
}

function runWithAudio(fn) {
  const audioCtx = canPlay();
  if (!audioCtx) return;
  if (audioCtx.state === 'running') {
    fn(audioCtx);
    return;
  }
  if (typeof audioCtx.resume === 'function') {
    audioCtx
      .resume()
      .then(() => {
        if (audioCtx.state === 'running' && isSoundEnabled()) {
          unlocked = true;
          fn(audioCtx);
        }
      })
      .catch(() => {});
  }
}

function playTone({
  freq = 440,
  endFreq = null,
  type = 'sine',
  duration = 0.12,
  gain = 0.16,
  delay = 0,
}) {
  runWithAudio((audioCtx) => {
    const t0 = audioCtx.currentTime + delay;
    const t1 = t0 + Math.max(0.02, duration);

    const osc = audioCtx.createOscillator();
    const amp = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(30, freq), t0);
    if (endFreq && endFreq > 0) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, endFreq), t1);
    }

    amp.gain.setValueAtTime(0.0001, t0);
    amp.gain.linearRampToValueAtTime(Math.max(0.001, gain), t0 + 0.01);
    amp.gain.exponentialRampToValueAtTime(0.0001, t1);

    osc.connect(amp);
    amp.connect(audioCtx.destination);
    osc.start(t0);
    osc.stop(t1 + 0.01);
  });
}

function playNoise({
  duration = 0.14,
  filterType = 'bandpass',
  filterFreq = 1200,
  endFilterFreq = null,
  q = 1.5,
  gain = 0.18,
  delay = 0,
}) {
  runWithAudio((audioCtx) => {
    const t0 = audioCtx.currentTime + delay;
    const t1 = t0 + Math.max(0.02, duration);

    const src = audioCtx.createBufferSource();
    src.buffer = getNoiseBuffer(audioCtx);

    const filter = audioCtx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(Math.max(60, filterFreq), t0);
    if (endFilterFreq && endFilterFreq > 0) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(60, endFilterFreq), t1);
    }
    filter.Q.setValueAtTime(q, t0);

    const amp = audioCtx.createGain();
    amp.gain.setValueAtTime(0.0001, t0);
    amp.gain.linearRampToValueAtTime(Math.max(0.001, gain), t0 + 0.01);
    amp.gain.exponentialRampToValueAtTime(0.0001, t1);

    src.connect(filter);
    filter.connect(amp);
    amp.connect(audioCtx.destination);
    src.start(t0);
    src.stop(t1 + 0.01);
  });
}

let unlockListenersBound = false;
let visibilityBound = false;

export function initAudioUnlock() {
  if (unlocked || unlockListenersBound) return;
  const events = ['pointerdown', 'touchstart', 'touchend', 'click', 'keydown'];
  const cleanup = () => {
    unlockListenersBound = false;
    events.forEach((ev) => window.removeEventListener(ev, unlock, true));
  };
  const playSilentUnlock = (audioCtx) => {
    try {
      const buffer = audioCtx.createBuffer(1, 1, 22050);
      const src = audioCtx.createBufferSource();
      src.buffer = buffer;
      src.connect(audioCtx.destination);
      src.start(0);
    } catch {
      // Ignore if context is not yet ready for buffer playback.
    }
  };
  const unlock = () => {
    const audioCtx = ensureContext();
    if (!audioCtx) return;
    playSilentUnlock(audioCtx);
    if (audioCtx.state === 'running') {
      unlocked = true;
      cleanup();
      return;
    }
    if (typeof audioCtx.resume === 'function') {
      audioCtx
        .resume()
        .then(() => {
          if (audioCtx.state === 'running') {
            playSilentUnlock(audioCtx);
            unlocked = true;
            cleanup();
          }
        })
        .catch(() => {});
    }
  };

  unlockListenersBound = true;
  events.forEach((ev) => window.addEventListener(ev, unlock, { capture: true, passive: true }));

  if (!visibilityBound && typeof document !== 'undefined') {
    visibilityBound = true;
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && ctx && ctx.state !== 'running') {
        unlocked = false;
        initAudioUnlock();
      }
    });
  }
}

export const sound = {
  tap() {
    playTone({ freq: 520, endFreq: 760, type: 'triangle', duration: 0.07, gain: 0.13 });
  },

  back() {
    playTone({ freq: 440, endFreq: 310, type: 'triangle', duration: 0.09, gain: 0.11 });
  },

  switch() {
    playTone({ freq: 620, endFreq: 880, type: 'sine', duration: 0.06, gain: 0.11 });
  },

  batCrack() {
    // Crisp metallic youth bat KAKIIN!
    playNoise({ duration: 0.06, filterType: 'highpass', filterFreq: 1800, gain: 0.25 });
    playTone({ freq: 180, endFreq: 75, type: 'triangle', duration: 0.09, gain: 0.28 });
    playTone({ freq: 1580, endFreq: 1490, type: 'sine', duration: 0.26, gain: 0.16 });
    playTone({ freq: 2360, endFreq: 2210, type: 'sine', duration: 0.2, gain: 0.09 });
  },

  batDull() {
    playNoise({ duration: 0.05, filterType: 'lowpass', filterFreq: 900, gain: 0.18 });
    playTone({ freq: 160, endFreq: 85, type: 'triangle', duration: 0.09, gain: 0.2 });
  },

  batBunt() {
    playTone({ freq: 310, endFreq: 190, type: 'triangle', duration: 0.07, gain: 0.14 });
  },

  swingMiss() {
    playNoise({
      duration: 0.16,
      filterType: 'bandpass',
      filterFreq: 950,
      endFilterFreq: 380,
      q: 1.8,
      gain: 0.2,
    });
  },

  pitchWhoosh() {
    playNoise({
      duration: 0.18,
      filterType: 'bandpass',
      filterFreq: 600,
      endFilterFreq: 1600,
      q: 2.2,
      gain: 0.12,
    });
  },

  mittPop() {
    playNoise({ duration: 0.045, filterType: 'bandpass', filterFreq: 1100, q: 1.2, gain: 0.22 });
    playTone({ freq: 155, endFreq: 65, type: 'sine', duration: 0.07, gain: 0.25 });
  },

  correct() {
    playTone({ freq: 659.25, type: 'triangle', duration: 0.12, gain: 0.16, delay: 0 });
    playTone({ freq: 880.0, type: 'triangle', duration: 0.22, gain: 0.18, delay: 0.09 });
  },

  wrong() {
    playTone({ freq: 240, endFreq: 200, type: 'triangle', duration: 0.14, gain: 0.14, delay: 0 });
    playTone({ freq: 190, endFreq: 160, type: 'triangle', duration: 0.2, gain: 0.14, delay: 0.12 });
  },

  countdown() {
    playTone({ freq: 780, endFreq: 720, type: 'sine', duration: 0.06, gain: 0.12 });
  },

  fanfare() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, idx) => {
      playTone({
        freq: f,
        type: 'triangle',
        duration: idx === notes.length - 1 ? 0.38 : 0.13,
        gain: 0.16,
        delay: idx * 0.1,
      });
    });
    playNoise({
      duration: 0.45,
      filterType: 'bandpass',
      filterFreq: 1100,
      q: 0.7,
      gain: 0.1,
      delay: 0.2,
    });
  },

  badge() {
    const notes = [587.33, 739.99, 880, 1174.66];
    notes.forEach((f, idx) => {
      playTone({
        freq: f,
        type: 'sine',
        duration: 0.22,
        gain: 0.15,
        delay: idx * 0.07,
      });
    });
  },

  cheer() {
    playNoise({
      duration: 0.52,
      filterType: 'bandpass',
      filterFreq: 850,
      endFilterFreq: 1450,
      q: 0.9,
      gain: 0.14,
      delay: 0,
    });
    playNoise({
      duration: 0.42,
      filterType: 'bandpass',
      filterFreq: 1200,
      endFilterFreq: 950,
      q: 1.1,
      gain: 0.1,
      delay: 0.14,
    });
    [523.25, 659.25, 783.99].forEach((f, idx) => {
      playTone({
        freq: f,
        type: 'triangle',
        duration: 0.24,
        gain: 0.09,
        delay: 0.04 + idx * 0.05,
      });
    });
  },

  safeCall() {
    playTone({ freq: 587.33, type: 'triangle', duration: 0.1, gain: 0.15, delay: 0 });
    playTone({ freq: 880.0, type: 'triangle', duration: 0.2, gain: 0.17, delay: 0.08 });
  },

  outCall() {
    playTone({ freq: 280, endFreq: 240, type: 'triangle', duration: 0.12, gain: 0.15, delay: 0 });
    playTone({ freq: 196, endFreq: 168, type: 'triangle', duration: 0.2, gain: 0.16, delay: 0.1 });
  },

  whistle() {
    runWithAudio((audioCtx) => {
      const t0 = audioCtx.currentTime;
      const t1 = t0 + 0.22;

      const osc = audioCtx.createOscillator();
      const lfo = audioCtx.createOscillator();
      const lfoGain = audioCtx.createGain();
      const amp = audioCtx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(2600, t0);

      lfo.type = 'sine';
      lfo.frequency.setValueAtTime(28, t0);
      lfoGain.gain.setValueAtTime(95, t0);
      lfo.connect(lfoGain);
      lfoGain.connect(osc.frequency);

      amp.gain.setValueAtTime(0.0001, t0);
      amp.gain.linearRampToValueAtTime(0.11, t0 + 0.02);
      amp.gain.setValueAtTime(0.11, t1 - 0.04);
      amp.gain.exponentialRampToValueAtTime(0.0001, t1);

      osc.connect(amp);
      amp.connect(audioCtx.destination);
      lfo.start(t0);
      osc.start(t0);
      lfo.stop(t1 + 0.01);
      osc.stop(t1 + 0.01);
    });
  },
};
