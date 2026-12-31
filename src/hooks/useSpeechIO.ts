import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { PlayerProfile, TurnAudioStats } from '../types/game';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionErrorEventLike {
  error: string;
  message?: string;
}

interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

declare global {
  interface Window {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  }
}

export const SPEECH_LANGUAGES = [
  { code: 'en-US', label: 'English (US)' },
  { code: 'en-GB', label: 'English (UK)' },
  { code: 'en-IN', label: 'English (India)' },
  { code: 'en-AU', label: 'English (Australia)' },
  { code: 'en-CA', label: 'English (Canada)' },
];

export function isSpeechRecognitionSupported(): boolean {
  if (typeof window === 'undefined') return false;
  return Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);
}

export function isSpeechSynthesisSupported(): boolean {
  if (typeof window === 'undefined') return false;
  return 'speechSynthesis' in window && typeof window.SpeechSynthesisUtterance !== 'undefined';
}

function normalizeLang(lang: string): string {
  return (lang || 'en-US').toLowerCase().replace('_', '-');
}

/**
 * Ranks browser SpeechSynthesis voices to prefer realistic neural/natural voices
 * (e.g. Microsoft Online Natural, Google US/UK English, Apple enhanced voices)
 * while respecting the chosen accent/region.
 */
function scoreNaturalVoice(voice: SpeechSynthesisVoice, language = 'en-US'): number {
  const name = voice.name.toLowerCase();
  const lang = normalizeLang(voice.lang);
  const target = normalizeLang(language);
  const targetBase = target.slice(0, 2);
  let score = 0;

  if (lang === target) score += 40;
  else if (lang.startsWith(targetBase)) score += 20;
  else score -= 20;

  if (name.includes('natural')) score += 60;
  if (name.includes('online')) score += 30;
  if (name.includes('neural')) score += 30;
  if (name.includes('google')) score += 25;

  const preferredNames = [
    'aria',
    'jenny',
    'ava',
    'emma',
    'sonia',
    'libby',
    'samantha',
    'karen',
    'serena',
    'uk english female',
    'us english',
  ];
  if (preferredNames.some((p) => name.includes(p))) score += 20;

  if (name.includes('espeak') || name.includes('david') || name.includes('desktop')) {
    score -= 10;
  }

  return score;
}

export function pickBestNaturalVoice(
  voices: SpeechSynthesisVoice[],
  preferredVoiceUri?: string | null,
  language = 'en-US'
): SpeechSynthesisVoice | null {
  if (!voices.length) return null;
  if (preferredVoiceUri) {
    const exact = voices.find((v) => v.voiceURI === preferredVoiceUri);
    if (exact) return exact;
  }
  const sorted = [...voices].sort(
    (a, b) => scoreNaturalVoice(b, language) - scoreNaturalVoice(a, language)
  );
  return sorted[0] ?? null;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, Number.isFinite(value) ? value : min));
}

const SILENCE_LEVEL = 0.018;
const LONG_PAUSE_MS = 1000;

/**
 * Turns raw RMS frame samples into descriptive acoustic observations for a
 * single spoken turn: loudness range, silence ratio, long pauses, and how
 * even the voiced volume was. Purely signal-level — no emotion inference.
 */
function computeTurnAudioStats(
  samples: Array<{ t: number; level: number }>
): TurnAudioStats | undefined {
  if (samples.length < 3) return undefined;
  const sampleMs = samples[samples.length - 1].t - samples[0].t;
  if (sampleMs < 200) return undefined;

  let sum = 0;
  let peak = 0;
  let quiet = 0;
  const voiced: number[] = [];

  for (const sample of samples) {
    sum += sample.level;
    if (sample.level > peak) peak = sample.level;
    if (sample.level < SILENCE_LEVEL) {
      quiet += 1;
    } else {
      voiced.push(sample.level);
    }
  }

  let longPauseCount = 0;
  let longestPauseMs = 0;
  let runStart: number | null = null;
  let runLast = 0;

  const closeRun = () => {
    if (runStart === null) return;
    const duration = runLast - runStart;
    if (duration >= LONG_PAUSE_MS) {
      longPauseCount += 1;
      if (duration > longestPauseMs) longestPauseMs = duration;
    }
    runStart = null;
  };

  for (const sample of samples) {
    if (sample.level < SILENCE_LEVEL) {
      if (runStart === null) runStart = sample.t;
      runLast = sample.t;
    } else {
      closeRun();
    }
  }
  closeRun();

  let volumeSteadiness: number | null = null;
  if (voiced.length >= 5) {
    const mean = voiced.reduce((a, b) => a + b, 0) / voiced.length;
    if (mean > 1e-4) {
      const variance = voiced.reduce((a, b) => a + (b - mean) ** 2, 0) / voiced.length;
      const cv = Math.sqrt(variance) / mean;
      volumeSteadiness = clamp(1 - cv, 0, 1);
    }
  }

  return {
    avgLevel: sum / samples.length,
    peakLevel: peak,
    quietRatio: quiet / samples.length,
    longPauseCount,
    longestPauseMs,
    volumeSteadiness,
    sampleMs,
  };
}

function splitChunkByWords(text: string, maxLen: number): string[] {
  const words = text.split(/\s+/);
  const chunks: string[] = [];
  let current = '';
  for (const word of words) {
    if (!current) {
      current = word;
    } else if (`${current} ${word}`.length <= maxLen) {
      current = `${current} ${word}`;
    } else {
      chunks.push(current);
      current = word;
    }
  }
  if (current) chunks.push(current);
  return chunks;
}

/**
 * Long utterances are cut off by several browsers (notably Chrome around ~15s).
 * Splitting into sentence-sized chunks keeps the whole reply audible.
 */
export function splitIntoSpeechChunks(text: string, maxLen = 180): string[] {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  if (clean.length <= maxLen) return [clean];

  const sentences = clean.match(/[^.!?…]+[.!?…]+["')\]]*|[^.!?…]+$/g) ?? [clean];
  const chunks: string[] = [];
  let current = '';
  for (const raw of sentences) {
    const sentence = raw.trim();
    if (!sentence) continue;
    if (current && `${current} ${sentence}`.length > maxLen) {
      chunks.push(current);
      current = sentence;
    } else {
      current = current ? `${current} ${sentence}` : sentence;
    }
  }
  if (current) chunks.push(current);

  return chunks.flatMap((chunk) =>
    chunk.length <= maxLen ? [chunk] : splitChunkByWords(chunk, maxLen)
  );
}

function readAllVoices(): SpeechSynthesisVoice[] {
  if (!isSpeechSynthesisSupported()) return [];
  try {
    return [...window.speechSynthesis.getVoices()];
  } catch {
    return [];
  }
}

export function useSpeechIO(
  settingsOrVolume: number | PlayerProfile['settings'],
  preferredVoiceUri?: string
) {
  const voiceVolume =
    typeof settingsOrVolume === 'number' ? settingsOrVolume : settingsOrVolume.voiceVolume;
  const resolvedVoiceUri =
    typeof settingsOrVolume === 'number'
      ? preferredVoiceUri
      : (settingsOrVolume.speechVoiceURI ?? settingsOrVolume.preferredVoiceUri ?? preferredVoiceUri);
  const speechLanguage =
    typeof settingsOrVolume === 'number' ? 'en-US' : settingsOrVolume.speechLanguage || 'en-US';
  const speechRate =
    typeof settingsOrVolume === 'number' ? 0.97 : settingsOrVolume.speechRate || 0.98;
  const speechPitch =
    typeof settingsOrVolume === 'number' ? 1.03 : settingsOrVolume.speechPitch || 1.02;

  const [isSupported] = useState<boolean>(() => isSpeechRecognitionSupported());
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);
  const [liveTranscript, setLiveTranscript] = useState('');
  const [audioLevel, setAudioLevel] = useState(0);
  const [listeningMs, setListeningMs] = useState(0);
  const [allVoices, setAllVoices] = useState<SpeechSynthesisVoice[]>([]);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const listeningIntentRef = useRef(false);
  const fatalErrorRef = useRef(false);
  const restartCountRef = useRef(0);
  const listenStartMsRef = useRef<number | null>(null);
  const committedFinalRef = useRef('');
  const sessionFinalRef = useRef('');
  const interimRef = useRef('');
  const onStopCallbackRef = useRef<
    ((transcript: string, durationMs: number, audio?: TurnAudioStats) => void) | null
  >(null);
  const stopSafetyTimerRef = useRef<number | null>(null);

  const meterStreamRef = useRef<MediaStream | null>(null);
  const meterAudioCtxRef = useRef<AudioContext | null>(null);
  const meterRafRef = useRef<number | null>(null);
  const levelSamplesRef = useRef<Array<{ t: number; level: number }>>([]);

  const speakTokenRef = useRef(0);
  const speakOnEndRef = useRef<(() => void) | null>(null);
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);

  useEffect(() => {
    if (!isSpeechSynthesisSupported()) return;
    const loadVoices = () => setAllVoices(readAllVoices());
    loadVoices();
    try {
      window.speechSynthesis.addEventListener('voiceschanged', loadVoices);
    } catch {
      // Older browsers only support onvoiceschanged; the retries below cover them.
    }
    const timers = [
      window.setTimeout(loadVoices, 250),
      window.setTimeout(loadVoices, 900),
      window.setTimeout(loadVoices, 2000),
    ];
    return () => {
      try {
        window.speechSynthesis.removeEventListener('voiceschanged', loadVoices);
      } catch {
        // ignore
      }
      timers.forEach((id) => window.clearTimeout(id));
    };
  }, []);

  const availableVoices = useMemo(() => {
    const target = normalizeLang(speechLanguage);
    const targetBase = target.slice(0, 2);
    const rank = (voice: SpeechSynthesisVoice) => {
      const lang = normalizeLang(voice.lang);
      if (lang === target) return 0;
      if (lang.startsWith(targetBase)) return 1;
      return 2;
    };
    return [...allVoices].sort((a, b) => {
      const diff = rank(a) - rank(b);
      if (diff !== 0) return diff;
      return scoreNaturalVoice(b, speechLanguage) - scoreNaturalVoice(a, speechLanguage);
    });
  }, [allVoices, speechLanguage]);

  const stopAudioMeter = useCallback(() => {
    if (meterRafRef.current !== null) {
      cancelAnimationFrame(meterRafRef.current);
      meterRafRef.current = null;
    }
    if (meterStreamRef.current) {
      meterStreamRef.current.getTracks().forEach((t) => t.stop());
      meterStreamRef.current = null;
    }
    if (meterAudioCtxRef.current) {
      meterAudioCtxRef.current.close().catch(() => {});
      meterAudioCtxRef.current = null;
    }
    setAudioLevel(0);
  }, []);

  const startAudioMeter = useCallback(async () => {
    if (typeof window === 'undefined' || !navigator.mediaDevices?.getUserMedia) return;
    levelSamplesRef.current = [];
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!listeningIntentRef.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      meterStreamRef.current = stream;

      const Ctor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return;

      const ctx = new Ctor();
      meterAudioCtxRef.current = ctx;
      if (ctx.state === 'suspended') {
        await ctx.resume().catch(() => {});
      }
      if (!listeningIntentRef.current) return;
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 512;
      analyser.smoothingTimeConstant = 0.72;
      source.connect(analyser);

      const data = new Uint8Array(analyser.frequencyBinCount);
      let lastPaint = 0;
      const tick = (now: number) => {
        if (!meterAudioCtxRef.current) return;
        analyser.getByteTimeDomainData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i += 1) {
          const centered = (data[i] - 128) / 128;
          sum += centered * centered;
        }
        if (now - lastPaint > 55) {
          lastPaint = now;
          const rms = Math.sqrt(sum / data.length);
          const samples = levelSamplesRef.current;
          samples.push({ t: now, level: rms });
          if (samples.length > 6000) samples.shift();
          setAudioLevel(clamp(rms * 3.4, 0, 1));
        }
        meterRafRef.current = requestAnimationFrame(tick);
      };
      meterRafRef.current = requestAnimationFrame(tick);
    } catch {
      // Optional visual meter; SpeechRecognition handles mic permission
    }
  }, []);

  const stopSpeaking = useCallback(() => {
    speakTokenRef.current += 1;
    speakOnEndRef.current = null;
    utteranceRef.current = null;
    if (isSpeechSynthesisSupported()) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore cancel errors
      }
    }
    setIsSpeaking(false);
    setIsPaused(false);
  }, []);

  const speakText = useCallback(
    (text: string, onEnd?: () => void, speaker?: string) => {
      const chunks = splitIntoSpeechChunks(text);
      stopSpeaking();
      const token = speakTokenRef.current;

      if (chunks.length === 0) {
        onEnd?.();
        return;
      }
      if (!isSpeechSynthesisSupported() || voiceVolume <= 0) {
        onEnd?.();
        return;
      }

      try {
        const synth = window.speechSynthesis;
        const voices = readAllVoices();
        const primary = pickBestNaturalVoice(voices, resolvedVoiceUri, speechLanguage);
        const alternatives = voices.filter(voice => voice.voiceURI !== primary?.voiceURI &&
          normalizeLang(voice.lang).split('-')[0] === normalizeLang(speechLanguage).split('-')[0]);
        const bestVoice = speaker === 'Jules'
          ? pickBestNaturalVoice(alternatives, undefined, speechLanguage) ?? primary
          : primary;
        const queue = [...chunks];
        speakOnEndRef.current = onEnd ?? null;
        setIsSpeaking(true);
        setIsPaused(false);

        const finish = () => {
          if (speakTokenRef.current !== token) return;
          utteranceRef.current = null;
          setIsSpeaking(false);
          setIsPaused(false);
          const callback = speakOnEndRef.current;
          speakOnEndRef.current = null;
          callback?.();
        };

        const speakNext = () => {
          if (speakTokenRef.current !== token) return;
          const next = queue.shift();
          if (!next) {
            finish();
            return;
          }
          try {
            const utterance = new SpeechSynthesisUtterance(next);
            if (bestVoice) utterance.voice = bestVoice;
            utterance.lang = bestVoice?.lang ?? speechLanguage;
            utterance.volume = clamp(voiceVolume, 0, 1);
            utterance.rate = clamp(speechRate * (speaker === 'Jules' ? 1.07 : 1), 0.5, 1.6);
            utterance.pitch = clamp(speechPitch + (speaker === 'Jules' ? 0.15 : 0), 0.5, 1.5);
            utterance.onstart = () => {
              if (speakTokenRef.current === token) setIsSpeaking(true);
            };
            utterance.onend = () => {
              if (speakTokenRef.current === token) speakNext();
            };
            utterance.onerror = () => {
              if (speakTokenRef.current === token) finish();
            };
            // Keep a strong reference so some browsers don't garbage-collect mid-speech.
            utteranceRef.current = utterance;
            synth.speak(utterance);
          } catch {
            finish();
          }
        };

        if (synth.paused) synth.resume();
        speakNext();
      } catch {
        setIsSpeaking(false);
        onEnd?.();
      }
    },
    [resolvedVoiceUri, speechLanguage, speechPitch, speechRate, stopSpeaking, voiceVolume]
  );

  const pauseSpeaking = useCallback(() => {
    if (!isSpeechSynthesisSupported()) return;
    try {
      if (window.speechSynthesis.speaking && !window.speechSynthesis.paused) {
        window.speechSynthesis.pause();
        setIsPaused(true);
      }
    } catch {
      // ignore
    }
  }, []);

  const resumeSpeaking = useCallback(() => {
    if (!isSpeechSynthesisSupported()) return;
    try {
      if (window.speechSynthesis.paused) {
        window.speechSynthesis.resume();
        setIsPaused(false);
      }
    } catch {
      // ignore
    }
  }, []);

  const clearStopSafetyTimer = useCallback(() => {
    if (stopSafetyTimerRef.current !== null) {
      window.clearTimeout(stopSafetyTimerRef.current);
      stopSafetyTimerRef.current = null;
    }
  }, []);

  const resetCaptureRefs = useCallback(() => {
    listenStartMsRef.current = null;
    committedFinalRef.current = '';
    sessionFinalRef.current = '';
    interimRef.current = '';
    levelSamplesRef.current = [];
  }, []);

  const finalizeListening = useCallback(() => {
    clearStopSafetyTimer();
    listeningIntentRef.current = false;
    const durationMs = listenStartMsRef.current ? Date.now() - listenStartMsRef.current : 0;
    const audioStats = computeTurnAudioStats(levelSamplesRef.current);
    const captured = [
      committedFinalRef.current,
      sessionFinalRef.current,
      interimRef.current,
    ]
      .map((part) => part.trim())
      .filter(Boolean)
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim();
    const callback = onStopCallbackRef.current;
    onStopCallbackRef.current = null;
    recognitionRef.current = null;
    resetCaptureRefs();
    stopAudioMeter();
    setIsListening(false);
    setListeningMs(0);
    if (callback) callback(captured, durationMs, audioStats);
  }, [clearStopSafetyTimer, resetCaptureRefs, stopAudioMeter]);

  const abortListening = useCallback(() => {
    clearStopSafetyTimer();
    listeningIntentRef.current = false;
    onStopCallbackRef.current = null;
    const recognition = recognitionRef.current;
    recognitionRef.current = null;
    if (recognition) {
      try {
        recognition.abort();
      } catch {
        // ignore abort errors
      }
    }
    resetCaptureRefs();
    stopAudioMeter();
    setIsListening(false);
    setListeningMs(0);
    setLiveTranscript('');
  }, [clearStopSafetyTimer, resetCaptureRefs, stopAudioMeter]);

  const stopListening = useCallback(() => {
    listeningIntentRef.current = false;
    const recognition = recognitionRef.current;
    if (!recognition) {
      setIsListening(false);
      return;
    }
    try {
      recognition.stop();
    } catch {
      finalizeListening();
      return;
    }
    clearStopSafetyTimer();
    // Safety net: if the browser never fires onend, finish anyway.
    stopSafetyTimerRef.current = window.setTimeout(() => {
      if (recognitionRef.current === recognition) {
        try {
          recognition.abort();
        } catch {
          // ignore
        }
        finalizeListening();
      }
    }, 1800);
  }, [clearStopSafetyTimer, finalizeListening]);

  const startListening = useCallback(
    (onFinished: (transcript: string, durationMs: number, audio?: TurnAudioStats) => void) => {
      setMicError(null);
      stopSpeaking();
      stopAudioMeter();

      if (typeof window === 'undefined') return false;
      const Ctor = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!Ctor) {
        setMicError(
          'Voice recognition is not supported in this browser (try Chrome or Edge), or use the keyboard option.'
        );
        return false;
      }

      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // ignore
        }
        recognitionRef.current = null;
      }

      try {
        const recognition = new Ctor();
        recognition.continuous = true;
        recognition.interimResults = true;
        recognition.lang = speechLanguage;

        resetCaptureRefs();
        setLiveTranscript('');
        setListeningMs(0);
        listenStartMsRef.current = Date.now();
        onStopCallbackRef.current = onFinished;
        listeningIntentRef.current = true;
        fatalErrorRef.current = false;
        restartCountRef.current = 0;

        recognition.onresult = (event) => {
          if (recognitionRef.current !== recognition) return;
          let finals = '';
          let interim = '';
          for (let i = 0; i < event.results.length; i += 1) {
            const res = event.results[i];
            const piece = (res[0]?.transcript ?? '').trim();
            if (!piece) continue;
            if (res.isFinal) {
              finals += `${finals ? ' ' : ''}${piece}`;
            } else {
              interim += `${interim ? ' ' : ''}${piece}`;
            }
          }
          sessionFinalRef.current = finals;
          interimRef.current = interim;
          const combined = [committedFinalRef.current, finals, interim]
            .filter((part) => part.trim().length > 0)
            .join(' ');
          setLiveTranscript(combined);
        };

        recognition.onerror = (event) => {
          if (recognitionRef.current !== recognition) return;
          if (event.error === 'aborted') return;
          fatalErrorRef.current = true;
          listeningIntentRef.current = false;
          if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
            setMicError(
              'Microphone permission was denied. Enable your microphone in browser settings, or continue in Text Mode.'
            );
          } else if (event.error === 'no-speech') {
            setMicError('No speech was detected—tap the mic to try speaking again.');
          } else if (event.error === 'audio-capture') {
            setMicError(
              'No microphone was found. Check that a mic is connected, or type your response instead.'
            );
          } else if (event.error === 'network') {
            setMicError(
              'Voice recognition lost its network connection. Tap to retry, or type your response instead.'
            );
          } else if (event.error === 'language-not-supported') {
            setMicError(
              'This language is not supported by your browser’s speech recognition. Try another accent in Settings or use the keyboard.'
            );
          } else {
            setMicError(`Microphone error (${event.error}). Try tapping Speak again.`);
          }
          // Some browsers do not fire onend after an error; recover gracefully.
          window.setTimeout(() => {
            if (recognitionRef.current === recognition) finalizeListening();
          }, 400);
        };

        recognition.onend = () => {
          if (recognitionRef.current !== recognition) return;

          const shouldRestart =
            listeningIntentRef.current && !fatalErrorRef.current && restartCountRef.current < 8;

          if (shouldRestart) {
            const finalized = sessionFinalRef.current.trim();
            if (finalized) {
              committedFinalRef.current = [committedFinalRef.current, finalized]
                .filter(Boolean)
                .join(' ');
            }
            sessionFinalRef.current = '';
            interimRef.current = '';
            restartCountRef.current += 1;
            setLiveTranscript(committedFinalRef.current);
            window.setTimeout(() => {
              if (!listeningIntentRef.current || recognitionRef.current !== recognition) return;
              try {
                recognition.start();
              } catch {
                if (recognitionRef.current === recognition) finalizeListening();
              }
            }, 150);
            return;
          }

          finalizeListening();
        };

        recognitionRef.current = recognition;
        recognition.start();
        setIsListening(true);
        void startAudioMeter();
        return true;
      } catch {
        stopAudioMeter();
        listeningIntentRef.current = false;
        recognitionRef.current = null;
        setMicError('Could not start microphone capture.');
        setIsListening(false);
        return false;
      }
    },
    [finalizeListening, resetCaptureRefs, speechLanguage, startAudioMeter, stopAudioMeter, stopSpeaking]
  );

  useEffect(() => {
    if (!isListening) {
      setListeningMs(0);
      return;
    }
    const id = window.setInterval(() => {
      if (listenStartMsRef.current) {
        setListeningMs(Date.now() - listenStartMsRef.current);
      }
    }, 200);
    return () => window.clearInterval(id);
  }, [isListening]);

  useEffect(() => {
    if (voiceVolume <= 0) {
      stopSpeaking();
    }
  }, [stopSpeaking, voiceVolume]);

  useEffect(() => {
    return () => {
      clearStopSafetyTimer();
      abortListening();
      stopSpeaking();
    };
  }, [abortListening, clearStopSafetyTimer, stopSpeaking]);

  const activeVoiceName =
    pickBestNaturalVoice(availableVoices, resolvedVoiceUri, speechLanguage)?.name ?? 'Default';

  return {
    isSupported,
    isListening,
    isSpeaking,
    isPaused,
    micError,
    liveTranscript,
    audioLevel,
    listeningMs,
    availableVoices,
    activeVoiceName,
    setMicError,
    startListening,
    stopListening,
    abortListening,
    speakText,
    stopSpeaking,
    pauseSpeaking,
    resumeSpeaking,
  };
}
