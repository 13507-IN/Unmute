import { CheckCircle2, Keyboard, Mic, Sparkles, Square, Volume2 } from 'lucide-react';
import { useState } from 'react';
import { useMicTest } from '../hooks/useMicTest';
import {
  isSpeechRecognitionSupported,
  isSpeechSynthesisSupported,
  useSpeechIO,
} from '../hooks/useSpeechIO';
import type { Difficulty, InputMode, PlayerProfile } from '../types/game';

interface OnboardingScreenProps {
  profile: PlayerProfile;
  onSavePreferences: (patch: {
    inputMode: InputMode;
    difficulty: Difficulty;
    captionsEnabled: boolean;
    reducedMotion: boolean;
    micExplained: boolean;
  }) => void;
  onBack: () => void;
}

export function OnboardingScreen({
  profile,
  onSavePreferences,
  onBack,
}: OnboardingScreenProps) {
  const [inputMode, setInputMode] = useState<InputMode>(profile.inputMode);
  const [difficulty, setDifficulty] = useState<Difficulty>(profile.difficulty);
  const [captionsEnabled, setCaptionsEnabled] = useState(profile.settings.captionsEnabled);
  const [reducedMotion, setReducedMotion] = useState(profile.settings.reducedMotion);
  const speechSupported = isSpeechRecognitionSupported();
  const speechOutputSupported = isSpeechSynthesisSupported();
  const micTest = useMicTest();
  const { speakText, stopSpeaking, isSpeaking } = useSpeechIO(profile.settings);

  const handleExplicitMicTest = () => {
    if (micTest.active) {
      micTest.stop();
      return;
    }
    void micTest.start();
  };

  const handleVoicePreview = () => {
    if (isSpeaking) {
      stopSpeaking();
      return;
    }
    speakText(
      'Hi! This is how Echo City characters will sound. You can personalise the voice, speed, and pitch anytime in Settings.'
    );
  };

  return (
    <main className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      <div className="echo-glass rounded-3xl p-6 sm:p-8 shadow-2xl">
        <div className="flex items-center gap-4 border-b border-slate-800 pb-6">
          <img
            src="/assets/npc-echo.jpg"
            alt="Echo welcoming you"
            className="h-16 w-16 rounded-2xl border border-teal-400/30 object-cover"
          />
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-teal-300">
              Comfort & Setup
            </p>
            <h1 className="font-display text-2xl font-bold text-white sm:text-3xl">
              Choose how you’d like to play
            </h1>
            <p className="mt-1 text-sm text-slate-300">
              You can change any of these anytime during a mission.
            </p>
          </div>
        </div>

        <div className="mt-6 space-y-6">
          {/* Input preference */}
          <fieldset>
            <legend className="text-sm font-semibold text-white">1. How would you like to respond?</legend>
            <div className="mt-3 grid gap-3 sm:grid-cols-3">
              {[
                {
                  id: 'voice' as const,
                  title: 'Voice + Text',
                  desc: 'Push-to-talk mic with editable transcript and text fallback.',
                  icon: Mic,
                },
                {
                  id: 'text' as const,
                  title: 'Text Only',
                  desc: 'Type all replies quietly at your own pace.',
                  icon: Keyboard,
                },
                {
                  id: 'rehearsal' as const,
                  title: 'Rehearsal Mode',
                  desc: 'See helpful outlines and example phrases on screen.',
                  icon: Sparkles,
                },
              ].map((opt) => {
                const Icon = opt.icon;
                const active = inputMode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setInputMode(opt.id)}
                    aria-pressed={active}
                    className={`rounded-2xl border p-4 text-left transition ${
                      active
                        ? 'border-amber-400 bg-amber-400/15 text-white'
                        : 'border-slate-800 bg-slate-900/60 text-slate-300 hover:border-slate-600'
                    }`}
                  >
                    <Icon
                      className={`h-5 w-5 ${active ? 'text-amber-300' : 'text-slate-400'}`}
                      aria-hidden="true"
                    />
                    <p className="mt-2 font-semibold">{opt.title}</p>
                    <p className="mt-1 text-xs text-slate-400">{opt.desc}</p>
                  </button>
                );
              })}
            </div>
          </fieldset>

          {/* Difficulty */}
          <fieldset>
            <legend className="text-sm font-semibold text-white">2. Preferred comfort level</legend>
            <div className="mt-3 grid gap-3 sm:grid-cols-3">
              {[
                {
                  id: 'gentle' as const,
                  title: 'Gentle (Recommended)',
                  desc: 'Supportive prompts, visible examples, unlimited time.',
                },
                {
                  id: 'standard' as const,
                  title: 'Standard',
                  desc: 'Natural follow-up questions with hints when asked.',
                },
                {
                  id: 'challenge' as const,
                  title: 'Challenge',
                  desc: 'Optional pacing timer & larger audience—zero mockery.',
                },
              ].map((opt) => {
                const active = difficulty === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setDifficulty(opt.id)}
                    aria-pressed={active}
                    className={`rounded-2xl border p-4 text-left transition ${
                      active
                        ? 'border-teal-400 bg-teal-400/15 text-white'
                        : 'border-slate-800 bg-slate-900/60 text-slate-300 hover:border-slate-600'
                    }`}
                  >
                    <p className="font-semibold">{opt.title}</p>
                    <p className="mt-1 text-xs text-slate-400">{opt.desc}</p>
                  </button>
                );
              })}
            </div>
          </fieldset>

          {/* Accessibility & Explicit Mic Check */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4 space-y-3">
              <p className="text-sm font-semibold text-white">3. Accessibility</p>
              <label className="flex items-center justify-between gap-3 text-sm text-slate-300 cursor-pointer">
                <span>Show dialogue captions</span>
                <input
                  type="checkbox"
                  checked={captionsEnabled}
                  onChange={(e) => setCaptionsEnabled(e.target.checked)}
                  className="h-4 w-4 accent-teal-400"
                />
              </label>
              <label className="flex items-center justify-between gap-3 text-sm text-slate-300 cursor-pointer">
                <span>Reduce screen motion</span>
                <input
                  type="checkbox"
                  checked={reducedMotion}
                  onChange={(e) => setReducedMotion(e.target.checked)}
                  className="h-4 w-4 accent-teal-400"
                />
              </label>
            </div>

            <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
              <p className="text-sm font-semibold text-white">4. Optional microphone test</p>
              <p className="mt-1 text-xs text-slate-400">
                {speechSupported
                  ? 'Browser voice input is supported. Test only if you want to.'
                  : 'Your browser does not support Web Speech recognition—Text Mode works everywhere.'}
              </p>
              <button
                type="button"
                onClick={handleExplicitMicTest}
                className="mt-3 inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-800 px-3.5 py-2 text-xs font-semibold text-white transition hover:border-amber-400/50"
              >
                {micTest.active ? (
                  <Square className="h-4 w-4 text-rose-300" aria-hidden="true" />
                ) : (
                  <Mic className="h-4 w-4 text-amber-300" aria-hidden="true" />
                )}
                <span>{micTest.active ? 'Stop Mic Test' : 'Test Microphone'}</span>
              </button>

              {micTest.active && (
                <div className="mt-3 space-y-2">
                  <div
                    className="flex h-8 items-end gap-1"
                    role="meter"
                    aria-label="Microphone test level"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={Math.round(micTest.level * 100)}
                  >
                    {Array.from({ length: 16 }).map((_, index) => {
                      const height = Math.max(12, Math.min(100, (0.15 + micTest.level * 2.4) * 100));
                      return (
                        <span
                          key={index}
                          style={{ height: `${height}%` }}
                          className={`flex-1 rounded-full transition-[height] duration-75 ${
                            micTest.level > 0.05 ? 'bg-teal-300' : 'bg-teal-400/25'
                          }`}
                        />
                      );
                    })}
                  </div>
                  <p className="text-xs text-teal-200">
                    {micTest.level > 0.05
                      ? 'We can hear you — microphone is working!'
                      : 'Say a few words to see the level meter move.'}
                  </p>
                </div>
              )}

              {micTest.error === 'denied' && (
                <p className="mt-2 text-xs text-amber-300">
                  Mic permission was declined or unavailable—no worries, Text Mode is ready to use.
                </p>
              )}
              {micTest.error === 'unsupported' && (
                <p className="mt-2 text-xs text-amber-300">
                  Audio device check is unavailable here—Text Mode works smoothly.
                </p>
              )}

              <div className="mt-4 border-t border-slate-800 pt-3">
                <p className="text-xs font-semibold text-slate-200">5. Optional voice output preview</p>
                <p className="mt-1 text-xs text-slate-400">
                  {speechOutputSupported
                    ? 'Hear a sample line with your current voice settings.'
                    : 'This browser can’t play synthetic voices—captions always work.'}
                </p>
                <button
                  type="button"
                  disabled={!speechOutputSupported}
                  onClick={handleVoicePreview}
                  className="mt-2 inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-800 px-3.5 py-2 text-xs font-semibold text-white transition hover:border-teal-400/50 disabled:opacity-40"
                >
                  <Volume2 className="h-4 w-4 text-teal-300" aria-hidden="true" />
                  <span>{isSpeaking ? 'Stop Preview' : 'Play Voice Sample'}</span>
                </button>
                {isSpeaking && (
                  <p className="mt-2 flex items-center gap-1.5 text-xs text-teal-300">
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    Playing preview voice…
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 pt-5">
          <button
            type="button"
            onClick={onBack}
            className="rounded-xl border border-slate-700 px-4 py-2.5 text-sm font-medium text-slate-300 transition hover:bg-slate-800 hover:text-white"
          >
            Back
          </button>
          <button
            type="button"
            onClick={() =>
              onSavePreferences({
                inputMode,
                difficulty,
                captionsEnabled,
                reducedMotion,
                micExplained: true,
              })
            }
            className="rounded-xl bg-amber-400 px-6 py-2.5 text-sm font-semibold text-slate-950 shadow-lg shadow-amber-500/20 transition hover:bg-amber-300"
          >
            Enter Echo City Map
          </button>
        </div>
      </div>
    </main>
  );
}
