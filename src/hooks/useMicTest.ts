import { useCallback, useEffect, useRef, useState } from 'react';

export interface MicTestState {
  active: boolean;
  level: number;
  error: 'unsupported' | 'denied' | null;
  start: () => Promise<void>;
  stop: () => void;
}

export function useMicTest(): MicTestState {
  const [active, setActive] = useState(false);
  const [level, setLevel] = useState(0);
  const [error, setError] = useState<'unsupported' | 'denied' | null>(null);

  const streamRef = useRef<MediaStream | null>(null);
  const ctxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);
  const tokenRef = useRef(0);

  const stop = useCallback(() => {
    tokenRef.current += 1;
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (ctxRef.current) {
      try {
        void ctxRef.current.close();
      } catch {
        // ignore
      }
      ctxRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setLevel(0);
    setActive(false);
  }, []);

  const start = useCallback(async () => {
    setError(null);
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setError('unsupported');
      return;
    }
    stop();
    const token = tokenRef.current;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (tokenRef.current !== token) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      streamRef.current = stream;

      const AudioCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtor) {
        setError('unsupported');
        stream.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
        return;
      }

      const ctx = new AudioCtor();
      ctxRef.current = ctx;
      if (ctx.state === 'suspended') {
        await ctx.resume().catch(() => {});
      }
      if (tokenRef.current !== token) {
        stop();
        return;
      }

      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 512;
      analyser.smoothingTimeConstant = 0.72;
      source.connect(analyser);
      const data = new Uint8Array(analyser.frequencyBinCount);
      let lastPaint = 0;

      const tick = (now: number) => {
        if (!ctxRef.current) return;
        analyser.getByteTimeDomainData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i += 1) {
          const centered = (data[i] - 128) / 128;
          sum += centered * centered;
        }
        if (now - lastPaint > 55) {
          lastPaint = now;
          const rms = Math.sqrt(sum / data.length);
          setLevel(Math.min(1, Math.max(0, rms * 3.4)));
        }
        rafRef.current = requestAnimationFrame(tick);
      };

      setActive(true);
      rafRef.current = requestAnimationFrame(tick);
    } catch {
      if (tokenRef.current === token) {
        setError('denied');
        setActive(false);
      }
    }
  }, [stop]);

  useEffect(() => {
    return () => stop();
  }, [stop]);

  return { active, level, error, start, stop };
}
