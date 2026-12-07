let audioCtx = null;
let gestureListenersAttached = false;
let activeVoices = 0;

const MAX_ACTIVE_VOICES = 3;
const SOUND_STORAGE_KEY = 'hirelogix_sound';

const lastPlayedAt = {
  hover: 0,
  click: 0,
  success: 0
};

const COOLDOWN_MS = {
  hover: 90,
  click: 75,
  success: 220
};

function getStoredSound() {
  try {
    if (typeof localStorage === 'undefined') return true;
    const saved = localStorage.getItem(SOUND_STORAGE_KEY);
    return saved !== 'false';
  } catch {
    return true;
  }
}

let soundEnabled = getStoredSound();

function ensureAudioUnlockedOnGesture() {
  if (gestureListenersAttached || typeof window === 'undefined') return;
  gestureListenersAttached = true;

  const unlock = () => {
    try {
      const AudioContextCtor = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextCtor) return;
      if (!audioCtx) {
        audioCtx = new AudioContextCtor();
      }
      if (audioCtx.state === 'suspended') {
        audioCtx.resume().catch(() => {});
      }
    } catch {
      // Ignore browser autoplay restrictions
    }
  };

  window.addEventListener('pointerdown', unlock, { passive: true });
  window.addEventListener('keydown', unlock, { passive: true });
}

ensureAudioUnlockedOnGesture();

function getRunningAudioContext() {
  if (typeof window === 'undefined') return null;
  const AudioContextCtor = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextCtor) return null;

  if (!audioCtx) {
    try {
      audioCtx = new AudioContextCtor();
    } catch {
      return null;
    }
  }

  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
    // Do NOT queue oscillators onto a suspended context (causes burst/pop glitches)
    return null;
  }

  if (audioCtx.state !== 'running') {
    return null;
  }

  return audioCtx;
}

function shouldThrottle(kind) {
  const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const minGap = COOLDOWN_MS[kind] || 75;
  if (now - (lastPlayedAt[kind] || 0) < minGap) {
    return true;
  }
  lastPlayedAt[kind] = now;
  return false;
}

function scheduleCleanTone(ctx, { type = 'sine', startFreq, endFreq, peakGain, startOffset = 0, duration = 0.06 }) {
  if (activeVoices >= MAX_ACTIVE_VOICES) return;
  const now = ctx.currentTime + startOffset;
  const attackEnd = now + Math.min(0.008, duration * 0.25);
  const stopAt = now + duration;

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(startFreq, now);
  if (endFreq && endFreq !== startFreq) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), stopAt);
  }

  // Smooth attack and release envelope prevents DC offset pops/clicks
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(peakGain, attackEnd);
  gain.gain.exponentialRampToValueAtTime(0.0001, stopAt);

  osc.connect(gain);
  gain.connect(ctx.destination);

  activeVoices += 1;
  osc.onended = () => {
    activeVoices = Math.max(0, activeVoices - 1);
    try {
      osc.disconnect();
      gain.disconnect();
    } catch {
      // Ignore cleanup errors
    }
  };

  osc.start(now);
  osc.stop(stopAt + 0.005);
}

export function toggleSound(enabled) {
  soundEnabled = enabled !== undefined ? Boolean(enabled) : !soundEnabled;
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(SOUND_STORAGE_KEY, String(soundEnabled));
    }
  } catch {
    // Ignore storage failures
  }
  return soundEnabled;
}

export function isSoundEnabled() {
  return soundEnabled;
}

export function playHoverSound() {
  if (!soundEnabled || shouldThrottle('hover')) return;
  try {
    const ctx = getRunningAudioContext();
    if (!ctx) return;
    scheduleCleanTone(ctx, {
      type: 'sine',
      startFreq: 480,
      endFreq: 660,
      peakGain: 0.012,
      duration: 0.04
    });
  } catch {
    // Ignore audio errors
  }
}

export function playClickSound() {
  if (!soundEnabled || shouldThrottle('click')) return;
  try {
    const ctx = getRunningAudioContext();
    if (!ctx) return;
    scheduleCleanTone(ctx, {
      type: 'triangle',
      startFreq: 520,
      endFreq: 240,
      peakGain: 0.025,
      duration: 0.06
    });
  } catch {
    // Ignore audio errors
  }
}

export function playSuccessSound() {
  if (!soundEnabled || shouldThrottle('success')) return;
  try {
    const ctx = getRunningAudioContext();
    if (!ctx) return;
    [523.25, 659.25, 783.99].forEach((freq, i) => {
      scheduleCleanTone(ctx, {
        type: 'sine',
        startFreq: freq,
        endFreq: freq,
        peakGain: 0.02,
        startOffset: i * 0.065,
        duration: 0.14
      });
    });
  } catch {
    // Ignore audio errors
  }
}
