import { describe, expect, it } from 'vitest';
import { pickBestNaturalVoice, splitIntoSpeechChunks } from '../useSpeechIO';

function voice(name: string, lang: string): SpeechSynthesisVoice {
  return {
    name,
    lang,
    voiceURI: name,
    default: false,
    localService: true,
  } as SpeechSynthesisVoice;
}

describe('Voice output helpers', () => {
  it('keeps short lines in a single chunk', () => {
    expect(splitIntoSpeechChunks('Hello there!')).toEqual(['Hello there!']);
    expect(splitIntoSpeechChunks('   ')).toEqual([]);
  });

  it('splits long replies without dropping words', () => {
    const longText = Array.from(
      { length: 12 },
      (_, i) => `Sentence number ${i + 1} shares a calm, practical idea about speaking up.`
    ).join(' ');
    const chunks = splitIntoSpeechChunks(longText, 120);
    expect(chunks.length).toBeGreaterThan(1);
    expect(chunks.every((chunk) => chunk.length <= 120)).toBe(true);
    expect(chunks.join(' ')).toBe(longText);
  });

  it('prefers natural voices matching the chosen accent', () => {
    const voices = [
      voice('Legacy Desktop Voice', 'en-US'),
      voice('Google US English', 'en-US'),
      voice('Microsoft Libby Online (Natural) - English (United Kingdom)', 'en-GB'),
    ];
    const best = pickBestNaturalVoice(voices, null, 'en-GB');
    expect(best?.lang).toBe('en-GB');
    expect(best?.name).toContain('Natural');
  });

  it('honours an explicitly selected voice over the automatic pick', () => {
    const voices = [voice('Microsoft Aria Online (Natural)', 'en-US'), voice('Google UK English Female', 'en-GB')];
    const chosen = pickBestNaturalVoice(voices, 'Google UK English Female', 'en-US');
    expect(chosen?.name).toBe('Google UK English Female');
  });
});
