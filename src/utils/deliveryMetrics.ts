import type { DeliveryMetrics, Turn, TurnAudioStats } from '../types/game';

export type DeliveryTurnLike = Pick<Turn, 'role' | 'transcript' | 'timing'> & {
  audio?: TurnAudioStats;
};

/**
 * Conservative filler list. Deliberately excludes ambiguous words like "so",
 * "right", and "like" so we do not shame normal speech patterns.
 */
const SINGLE_FILLERS = new Set([
  'um',
  'uh',
  'umm',
  'uhh',
  'uhm',
  'er',
  'erm',
  'hmm',
  'basically',
  'literally',
]);

const PHRASE_FILLERS = ['you know', 'i mean', 'sort of', 'kind of'];

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z'\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .split(' ')
    .filter(Boolean);
}

function countFillers(text: string): { count: number; words: Set<string> } {
  const normalized = text
    .toLowerCase()
    .replace(/[^a-z'\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const tokens = normalized ? normalized.split(' ') : [];
  const found = new Set<string>();
  let count = 0;

  for (const token of tokens) {
    if (SINGLE_FILLERS.has(token)) {
      count += 1;
      found.add(token);
    }
  }

  for (const phrase of PHRASE_FILLERS) {
    const pattern = new RegExp(`\\b${phrase.replace(/ /g, '\\s+')}\\b`, 'g');
    const matches = normalized.match(pattern);
    if (matches) {
      count += matches.length;
      found.add(phrase);
    }
  }

  return { count, words: found };
}

function aggregateAudio(turns: DeliveryTurnLike[]): {
  hasVoiceTiming: boolean;
  pauseCount: number;
  longestPauseMs: number | null;
  volumeSteadiness: number | null;
} {
  const withAudio = turns
    .map((t) => t.audio)
    .filter((a): a is TurnAudioStats => Boolean(a));

  if (withAudio.length === 0) {
    return { hasVoiceTiming: false, pauseCount: 0, longestPauseMs: null, volumeSteadiness: null };
  }

  let pauseCount = 0;
  let longestPauseMs = 0;
  let weightedSteadiness = 0;
  let weightSum = 0;

  for (const audio of withAudio) {
    pauseCount += audio.longPauseCount;
    longestPauseMs = Math.max(longestPauseMs, audio.longestPauseMs);
    if (audio.volumeSteadiness !== null && audio.sampleMs > 0) {
      weightedSteadiness += audio.volumeSteadiness * audio.sampleMs;
      weightSum += audio.sampleMs;
    }
  }

  return {
    hasVoiceTiming: true,
    pauseCount,
    longestPauseMs: longestPauseMs > 0 ? longestPauseMs : null,
    volumeSteadiness: weightSum > 0 ? weightedSteadiness / weightSum : null,
  };
}

/**
 * Builds descriptive delivery metrics from player turns. Never infers emotion,
 * confidence, or accent — only observable, countable features.
 */
export function analyzeDelivery(turns: DeliveryTurnLike[]): DeliveryMetrics {
  const playerTurns = turns.filter((t) => t.role === 'player');

  let totalWords = 0;
  let fillerCount = 0;
  const fillerWords = new Set<string>();
  let totalActiveMs = 0;

  for (const turn of playerTurns) {
    const text = turn.transcript ?? '';
    const words = tokenize(text);
    totalWords += words.length;

    const fillers = countFillers(text);
    fillerCount += fillers.count;
    fillers.words.forEach((w) => fillerWords.add(w));

    totalActiveMs += turn.timing?.durationMs ?? 0;
  }

  let wpm: number | null = null;
  let wpmReasonIfNull: string | undefined;

  if (totalActiveMs >= 3000 && totalWords >= 5) {
    wpm = Math.round(totalWords / (totalActiveMs / 60000));
  } else {
    wpmReasonIfNull =
      'Pace is only shown when voice timing covers enough active speech; typed or very brief turns keep this unset rather than showing zero.';
  }

  const audio = aggregateAudio(playerTurns);

  return {
    totalWords,
    fillerCount,
    fillerRate: totalWords > 0 ? fillerCount / totalWords : 0,
    fillerWords: [...fillerWords],
    wpm,
    wpmReasonIfNull,
    pauseCount: audio.pauseCount,
    longestPauseMs: audio.longestPauseMs,
    volumeSteadiness: audio.volumeSteadiness,
    hasVoiceTiming: audio.hasVoiceTiming,
  };
}

/** Descriptive pace label. No "ideal" speed is implied. */
export function describePace(wpm: number | null): string | null {
  if (wpm === null) return null;
  if (wpm < 100) return 'measured, with room to flow';
  if (wpm < 130) return 'relaxed conversational';
  if (wpm < 160) return 'steady conversational';
  if (wpm < 190) return 'brisk';
  return 'very fast';
}

/** Neutral steadiness label — expressiveness is not a fault. */
export function describeSteadiness(steadiness: number | null): string | null {
  if (steadiness === null) return null;
  if (steadiness >= 0.75) return 'very even';
  if (steadiness >= 0.55) return 'fairly even';
  if (steadiness >= 0.4) return 'varied';
  return 'quite uneven (could be expressive, or mic distance changed)';
}

function formatPause(ms: number): string {
  return `${(ms / 1000).toFixed(1)}s`;
}

/**
 * Short, honest trend lines comparing this run to a previous run of the same
 * mission. Self-comparison is the evidence base for growing confidence.
 */
export function buildDeliveryTrend(
  previous: DeliveryMetrics | undefined,
  current: DeliveryMetrics
): string[] {
  if (!previous) return [];
  const lines: string[] = [];

  if (previous.fillerCount !== current.fillerCount) {
    const direction = current.fillerCount < previous.fillerCount ? 'down' : 'up';
    lines.push(`Filler words ${direction}: ${previous.fillerCount} → ${current.fillerCount}.`);
  }

  if (
    previous.wpm !== null &&
    current.wpm !== null &&
    Math.abs(previous.wpm - current.wpm) >= 10
  ) {
    lines.push(`Pace shifted ${previous.wpm} → ${current.wpm} wpm.`);
  }

  if (previous.pauseCount !== current.pauseCount) {
    const direction = current.pauseCount < previous.pauseCount ? 'fewer' : 'more';
    lines.push(`Long pauses ${direction}: ${previous.pauseCount} → ${current.pauseCount}.`);
  }

  if (
    previous.longestPauseMs !== null &&
    current.longestPauseMs !== null &&
    Math.abs(previous.longestPauseMs - current.longestPauseMs) >= 800
  ) {
    lines.push(
      `Longest pause: ${formatPause(previous.longestPauseMs)} → ${formatPause(current.longestPauseMs)}.`
    );
  }

  return lines.slice(0, 3);
}
