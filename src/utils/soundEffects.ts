let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!audioCtx) {
    audioCtx = new Ctor();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(freq: number, durationSec: number, volume: number, delaySec = 0) {
  if (volume <= 0) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime + delaySec;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = 'sine';
  osc.frequency.setValueAtTime(freq, now);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(Math.max(0.001, volume * 0.14), now + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + durationSec + 0.02);
}

export function playMicStartSfx(volume: number) {
  playTone(523.25, 0.12, volume, 0); // C5
  playTone(659.25, 0.15, volume, 0.06); // E5
}

export function playObjectiveSfx(volume: number) {
  playTone(587.33, 0.14, volume, 0); // D5
  playTone(880.0, 0.22, volume, 0.09); // A5
}

export function playMissionCompleteSfx(volume: number) {
  playTone(523.25, 0.18, volume, 0); // C5
  playTone(659.25, 0.18, volume, 0.1); // E5
  playTone(783.99, 0.24, volume, 0.2); // G5
  playTone(1046.5, 0.35, volume, 0.3); // C6
}
