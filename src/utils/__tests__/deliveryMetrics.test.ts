import { describe, expect, it } from 'vitest';
import {
  analyzeDelivery,
  buildDeliveryTrend,
  describePace,
  describeSteadiness,
  type DeliveryTurnLike,
} from '../deliveryMetrics';

function playerTurn(text: string, extra: Partial<DeliveryTurnLike> = {}): DeliveryTurnLike {
  return { role: 'player', transcript: text, timing: { durationMs: 0 }, ...extra };
}

describe('analyzeDelivery', () => {
  it('counts only conservative filler words and phrases', () => {
    const result = analyzeDelivery([
      playerTurn('Um, so I basically think like this is right, uh, you know, sort of useful.'),
    ]);
    // um, basically, uh, "you know", "sort of" => 5. "so", "like", "right" are ignored.
    expect(result.fillerCount).toBe(5);
    expect(result.fillerWords).toEqual(
      expect.arrayContaining(['um', 'basically', 'uh', 'you know', 'sort of'])
    );
    expect(result.fillerWords).not.toContain('like');
    expect(result.fillerWords).not.toContain('so');
  });

  it('returns null pace when there is no reliable timing', () => {
    const result = analyzeDelivery([
      playerTurn('Hello there, this is a typed turn with enough words to count.'),
    ]);
    expect(result.wpm).toBeNull();
    expect(result.wpmReasonIfNull).toBeTruthy();
    expect(result.hasVoiceTiming).toBe(false);
  });

  it('computes pace from active voice timing', () => {
    const text = 'One two three four five six seven eight nine ten';
    const result = analyzeDelivery([playerTurn(text, { timing: { durationMs: 5000 } })]);
    // 10 words / (5s / 60) = 120 wpm
    expect(result.wpm).toBe(120);
  });

  it('aggregates audio pauses and steadiness across turns', () => {
    const result = analyzeDelivery([
      playerTurn('First short answer here.', {
        audio: {
          avgLevel: 0.05,
          peakLevel: 0.1,
          quietRatio: 0.2,
          longPauseCount: 1,
          longestPauseMs: 1400,
          volumeSteadiness: 0.8,
          sampleMs: 3000,
        },
      }),
      playerTurn('Second answer.', {
        audio: {
          avgLevel: 0.04,
          peakLevel: 0.08,
          quietRatio: 0.1,
          longPauseCount: 2,
          longestPauseMs: 2600,
          volumeSteadiness: 0.6,
          sampleMs: 1000,
        },
      }),
    ]);

    expect(result.hasVoiceTiming).toBe(true);
    expect(result.pauseCount).toBe(3);
    expect(result.longestPauseMs).toBe(2600);
    // Duration-weighted: (0.8*3000 + 0.6*1000) / 4000 = 0.75
    expect(result.volumeSteadiness).toBeCloseTo(0.75, 5);
  });

  it('ignores NPC turns', () => {
    const result = analyzeDelivery([
      { role: 'npc', transcript: 'Um, uh, basically you know.' },
      playerTurn('A clear answer.'),
    ]);
    expect(result.fillerCount).toBe(0);
    expect(result.totalWords).toBe(3);
  });
});

describe('descriptive labels', () => {
  it('never implies an ideal pace, only describes range', () => {
    expect(describePace(null)).toBeNull();
    expect(describePace(120)).toBe('relaxed conversational');
    expect(describePace(145)).toBe('steady conversational');
    expect(describePace(210)).toBe('very fast');
  });

  it('keeps volume steadiness neutral about expression', () => {
    expect(describeSteadiness(null)).toBeNull();
    expect(describeSteadiness(0.9)).toBe('very even');
    expect(describeSteadiness(0.2)).toContain('could be expressive');
  });
});

describe('buildDeliveryTrend', () => {
  it('returns nothing without a previous run', () => {
    const current = analyzeDelivery([playerTurn('Hello there.')]);
    expect(buildDeliveryTrend(undefined, current)).toEqual([]);
  });

  it('reports filler and pause changes honestly with direction', () => {
    const previous = analyzeDelivery([
      playerTurn('Um uh basically hello there friend.', { timing: { durationMs: 4000 } }),
    ]);
    const current = analyzeDelivery([
      playerTurn('Hello there friend.', {
        timing: { durationMs: 4000 },
        audio: {
          avgLevel: 0.05,
          peakLevel: 0.1,
          quietRatio: 0.1,
          longPauseCount: 1,
          longestPauseMs: 1200,
          volumeSteadiness: 0.7,
          sampleMs: 4000,
        },
      }),
    ]);

    const lines = buildDeliveryTrend(previous, current);
    expect(lines.some((l) => l.includes('Filler words down'))).toBe(true);
    expect(lines.some((l) => l.includes('Long pauses'))).toBe(true);
  });
});
