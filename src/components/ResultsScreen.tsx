import { Award, CheckCircle2, Loader2, Map, RotateCcw, Sparkles } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { requestFeedback } from '../services/apiClient';
import {
  analyzeDelivery,
  buildDeliveryTrend,
  describePace,
  describeSteadiness,
} from '../utils/deliveryMetrics';
import type {
  FeedbackResponse,
  MissionDefinition,
  MissionSession,
  PlayerProfile,
  Turn,
} from '../types/game';

interface ResultsScreenProps {
  mission: MissionDefinition;
  session: MissionSession;
  turns: Turn[];
  completionStatus: 'completed' | 'partial' | 'ended_early';
  xpEarnedThisRun: number;
  profile: PlayerProfile;
  forceScripted: boolean;
  onFeedbackReady: (feedback: FeedbackResponse) => void;
  onSubmitReflection: (data: {
    reflection: string;
    comfortBefore: number | null;
    comfortAfter: number | null;
    feedback: FeedbackResponse;
  }) => number;
  onReplay: () => void;
  onBackToMap: () => void;
}

export function ResultsScreen({
  mission,
  session,
  turns,
  completionStatus,
  xpEarnedThisRun,
  profile,
  forceScripted,
  onFeedbackReady,
  onSubmitReflection,
  onReplay,
  onBackToMap,
}: ResultsScreenProps) {
  const [feedback, setFeedback] = useState<FeedbackResponse | null>(null);
  const [reflection, setReflection] = useState('');
  const [comfortBefore, setComfortBefore] = useState<number | null>(null);
  const [comfortAfter, setComfortAfter] = useState<number | null>(null);
  const [reflectionSaved, setReflectionSaved] = useState(false);
  const [reflectionBonusXp, setReflectionBonusXp] = useState(0);

  const delivery = useMemo(() => analyzeDelivery(turns), [turns]);
  const previousSameMission = useMemo(
    () =>
      profile.sessionHistory.find(
        (s) => s.missionId === mission.id && s.sessionId !== session.id && s.delivery
      ),
    [profile.sessionHistory, mission.id, session.id]
  );
  const trendLines = useMemo(
    () => buildDeliveryTrend(previousSameMission?.delivery, delivery),
    [previousSameMission, delivery]
  );
  const paceLabel = describePace(delivery.wpm);
  const steadinessLabel = describeSteadiness(delivery.volumeSteadiness);

  useEffect(() => {
    let active = true;
    const playerTurns = turns.filter((t) => t.role === 'player');
    const totalActiveMs = playerTurns.reduce((s, t) => s + (t.timing?.durationMs ?? 0), 0);
    const totalPlayerWords = playerTurns.reduce(
      (s, t) => s + t.transcript.trim().split(/\s+/).filter(Boolean).length,
      0
    );
    const completedObjectives = Object.entries(session.objectiveFlags)
      .filter(([, v]) => v)
      .map(([k]) => k);

    requestFeedback({
      request: {
        sessionId: session.id,
        missionId: mission.id,
        completedObjectives,
        rubric: mission.rubric,
        turns: turns.map((t) => ({
          role: t.role,
          transcript: t.transcript,
          timing: t.timing,
        })),
        timing: {
          totalActiveMs,
          totalPlayerWords,
        },
        delivery,
      },
      mission,
      forceScripted,
    }).then((res) => {
      if (active) {
        setFeedback(res);
        onFeedbackReady(res);
      }
    });

    return () => {
      active = false;
    };
  }, [forceScripted, mission, session.id, delivery, turns]);

  const handleSaveReflection = (e: React.FormEvent) => {
    e.preventDefault();
    if (!feedback || reflectionSaved) return;
    const bonus = onSubmitReflection({
      reflection: reflection.trim(),
      comfortBefore,
      comfortAfter,
      feedback,
    });
    setReflectionBonusXp(bonus);
    setReflectionSaved(true);
  };

  const totalRunXp = xpEarnedThisRun + reflectionBonusXp;

  return (
    <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      <div className="echo-glass rounded-3xl p-6 sm:p-8 shadow-2xl space-y-6">
        {/* Header */}
        <div className="flex flex-col gap-4 border-b border-slate-800 pb-6 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-500/15 px-3 py-1 text-xs font-semibold text-teal-200 border border-teal-500/30">
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              {completionStatus === 'completed'
                ? 'Mission Completed'
                : 'Participation Saved'}
            </span>
            <h1 className="mt-2 font-display text-3xl font-bold text-white">
              {mission.title} — {mission.settingName}
            </h1>
          </div>

          <div className="rounded-2xl border border-amber-400/30 bg-amber-400/10 px-5 py-3 text-center">
            <p className="text-xs font-semibold uppercase tracking-wider text-amber-200">
              XP Earned This Run
            </p>
            <p className="font-display text-2xl font-extrabold text-amber-300">+{totalRunXp} XP</p>
            <p className="text-[11px] text-slate-300">Total Profile: {profile.xp} XP</p>
          </div>
        </div>

        {/* Grounded Coaching Feedback */}
        {!feedback ? (
          <div className="flex items-center gap-3 rounded-2xl border border-slate-800 bg-slate-900/60 p-6 text-sm text-slate-300">
            <Loader2 className="h-5 w-5 animate-spin text-teal-300" aria-hidden="true" />
            <span>Preparing grounded mission feedback...</span>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-white">Coaching Observations</h2>
              {feedback.source === 'scripted' && (
                <span className="rounded-full border border-slate-700 bg-slate-900 px-3 py-1 text-xs text-slate-300">
                  Scripted Coaching
                </span>
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-2xl border border-teal-500/30 bg-teal-500/10 p-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-teal-300">
                  1. Concrete Strength
                </p>
                <p className="mt-2 text-sm leading-relaxed text-slate-100">
                  {feedback.strengths[0]}
                </p>
              </div>

              <div className="rounded-2xl border border-amber-400/30 bg-amber-400/10 p-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-amber-300">
                  2. Practical Next Step
                </p>
                <p className="mt-2 text-sm leading-relaxed text-slate-100">{feedback.nextStep}</p>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Optional Real-World Mini-Goal
                </p>
                <p className="mt-1.5 text-sm text-slate-200">{feedback.practiceGoal}</p>
              </div>

              <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Descriptive Speaking Pace
                </p>
                {feedback.metrics.wordsPerActiveMinute.value !== null ? (
                  <p className="mt-1.5 text-sm text-slate-200">
                    <span className="font-display text-xl font-bold text-white">
                      {feedback.metrics.wordsPerActiveMinute.value} WPM
                    </span>{' '}
                    <span className="text-xs text-slate-400">
                      (descriptive only — no “ideal” speed)
                    </span>
                  </p>
                ) : (
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                    Unavailable —{' '}
                    {feedback.metrics.wordsPerActiveMinute.reasonIfNull ||
                      'voice timing data was not recorded.'}
                  </p>
                )}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Delivery Snapshot
                </p>
                <span className="text-[10px] text-slate-500">
                  Descriptive only — no “ideal” voice and no confidence score
                </span>
              </div>

              <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                    Pace
                  </p>
                  {delivery.wpm !== null ? (
                    <p className="mt-1 text-sm text-slate-100">
                      <span className="font-display text-lg font-bold text-white">
                        {delivery.wpm} WPM
                      </span>
                      {paceLabel && (
                        <span className="ml-1 text-[11px] text-slate-400">· {paceLabel}</span>
                      )}
                    </p>
                  ) : (
                    <p className="mt-1 text-[11px] leading-relaxed text-slate-400">
                      Needs a spoken turn with timing.
                    </p>
                  )}
                </div>

                <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                    Filler words
                  </p>
                  <p className="mt-1 text-sm text-slate-100">
                    <span className="font-display text-lg font-bold text-white">
                      {delivery.fillerCount}
                    </span>
                    <span className="ml-1 text-[11px] text-slate-400">
                      of {delivery.totalWords} words
                    </span>
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-400">
                    {delivery.fillerWords.length > 0
                      ? `Heard: ${delivery.fillerWords.join(', ')}`
                      : 'None counted from the transcript.'}
                  </p>
                </div>

                <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                    Long pauses
                  </p>
                  {delivery.hasVoiceTiming ? (
                    <>
                      <p className="mt-1 text-sm text-slate-100">
                        <span className="font-display text-lg font-bold text-white">
                          {delivery.pauseCount}
                        </span>
                        <span className="ml-1 text-[11px] text-slate-400">
                          over 1 second
                        </span>
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-400">
                        Longest:{' '}
                        {delivery.longestPauseMs !== null
                          ? `${(delivery.longestPauseMs / 1000).toFixed(1)}s`
                          : 'none recorded'}
                      </p>
                    </>
                  ) : (
                    <p className="mt-1 text-[11px] leading-relaxed text-slate-400">
                      Needs a recorded voice turn; text turns can’t measure pauses.
                    </p>
                  )}
                </div>

                <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-3">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                    Volume steadiness
                  </p>
                  {delivery.hasVoiceTiming && delivery.volumeSteadiness !== null ? (
                    <>
                      <p className="mt-1 text-sm text-slate-100">
                        <span className="font-display text-lg font-bold text-white">
                          {Math.round(delivery.volumeSteadiness * 100)}%
                        </span>
                        <span className="ml-1 text-[11px] text-slate-400">even</span>
                      </p>
                      {steadinessLabel && (
                        <p className="mt-0.5 text-[11px] text-slate-400">{steadinessLabel}</p>
                      )}
                    </>
                  ) : (
                    <p className="mt-1 text-[11px] leading-relaxed text-slate-400">
                      Needs a recorded voice turn; text turns can’t measure volume.
                    </p>
                  )}
                </div>
              </div>

              {trendLines.length > 0 && (
                <div className="mt-3 rounded-xl border border-teal-500/25 bg-teal-500/10 p-3">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-teal-300">
                    Compared with your last run of this mission
                  </p>
                  <ul className="mt-1 space-y-0.5 text-[11px] text-slate-200">
                    {trendLines.map((line) => (
                      <li key={line}>· {line}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Achievements Preview */}
        {profile.achievements.length > 0 && (
          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
            <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-amber-300">
              <Award className="h-4 w-4" aria-hidden="true" />
              <span>Unlocked Badges</span>
            </p>
            <div className="flex flex-wrap gap-2">
              {profile.achievements.map((ach) => (
                <span
                  key={ach.id}
                  className="rounded-full border border-amber-400/30 bg-amber-400/10 px-3 py-1 text-xs font-medium text-amber-100"
                >
                  {ach.title}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Optional Reflection & 1-5 Comfort Check (+25 XP) */}
        <form
          onSubmit={handleSaveReflection}
          className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-bold text-white">
                Optional Reflection (+25 XP)
              </h2>
              <p className="text-xs text-slate-400">
                Completely optional—stored only locally on your device.
              </p>
            </div>
            {reflectionSaved && (
              <span className="rounded-full bg-teal-500/20 px-3 py-1 text-xs font-semibold text-teal-200">
                Saved{reflectionBonusXp > 0 ? ` (+${reflectionBonusXp} XP)` : ''}
              </span>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2 text-xs">
            <div>
              <p className="font-medium text-slate-300">Comfort before starting (1–5, optional):</p>
              <div className="mt-2 flex gap-1.5">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    disabled={reflectionSaved}
                    onClick={() => setComfortBefore(n)}
                    aria-pressed={comfortBefore === n}
                    className={`h-8 w-8 rounded-lg font-semibold transition ${
                      comfortBefore === n
                        ? 'bg-amber-400 text-slate-950'
                        : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                    }`}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="font-medium text-slate-300">Comfort afterward (1–5, optional):</p>
              <div className="mt-2 flex gap-1.5">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    disabled={reflectionSaved}
                    onClick={() => setComfortAfter(n)}
                    aria-pressed={comfortAfter === n}
                    className={`h-8 w-8 rounded-lg font-semibold transition ${
                      comfortAfter === n
                        ? 'bg-teal-400 text-slate-950'
                        : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                    }`}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <label className="block text-xs text-slate-300">
            One quick note for yourself (what felt easier, or what you want to try next):
            <textarea
              rows={2}
              disabled={reflectionSaved}
              value={reflection}
              onChange={(e) => setReflection(e.target.value)}
              placeholder="e.g., Asking the first question felt easier once I edited my words."
              className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-950 p-3 text-sm text-white placeholder:text-slate-500"
            />
          </label>

          {!reflectionSaved && (
            <button
              type="submit"
              disabled={!feedback}
              className="inline-flex items-center gap-2 rounded-xl border border-amber-400/40 bg-amber-400/15 px-4 py-2 text-xs font-semibold text-amber-100 hover:bg-amber-400/25"
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Save Reflection & Claim +25 XP</span>
            </button>
          )}
        </form>

        {/* Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <button
            type="button"
            onClick={onReplay}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            <span>Replay Mission</span>
          </button>

          <button
            type="button"
            onClick={onBackToMap}
            className="inline-flex items-center gap-2 rounded-xl bg-amber-400 px-6 py-2.5 text-sm font-semibold text-slate-950 hover:bg-amber-300"
          >
            <Map className="h-4 w-4" aria-hidden="true" />
            <span>Back to Echo City Map</span>
          </button>
        </div>
      </div>
    </main>
  );
}
