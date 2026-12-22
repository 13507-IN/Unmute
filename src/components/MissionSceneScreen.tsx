import { cafeSpeaker, dailyCafeSpecial } from '../data/cafeStory';
import { motion } from 'framer-motion';
import {
  CheckCircle2,
  ChevronDown,
  Coffee,
  HelpCircle,
  Keyboard,
  Loader2,
  Mic,
  Pause,
  Play,
  RotateCcw,
  Send,
  Sparkles,
  Square,
  Target,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  evaluateCompletion,
  mergeObjectiveFlags,
  validateTransitionAndTags,
} from '../engine/missionEngine';
import { newTurnId } from '../engine/storage';
import { useSpeechIO } from '../hooks/useSpeechIO';
import { sendDialogueTurn } from '../services/apiClient';
import type {
  HealthResponse,
  MissionDefinition,
  MissionRuntimeState,
  MissionSession,
  PlayerProfile,
  Turn,
  TurnAudioStats,
} from '../types/game';
import { playMicStartSfx, playMissionCompleteSfx, playObjectiveSfx } from '../utils/soundEffects';

interface MissionSceneScreenProps {
  mission: MissionDefinition;
  profile: PlayerProfile;
  health: HealthResponse;
  onMissionStart: (missionId: string) => void;
  onToggleMute: () => void;
  onFinishMission: (result: {
    session: MissionSession;
    turns: Turn[];
    completionStatus: 'completed' | 'partial' | 'ended_early';
    lastSource: 'ai' | 'scripted';
  }) => void;
  onExitToMap: () => void;
}

function formatDuration(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, '0')}`;
}

export function MissionSceneScreen({
  mission,
  profile,
  health,
  onMissionStart,
  onToggleMute,
  onFinishMission,
  onExitToMap,
}: MissionSceneScreenProps) {
  const [runtimeState, setRuntimeState] = useState<MissionRuntimeState>('BRIEFING');
  const [questState, setQuestState] = useState<string>(mission.initialState);
  const [objectiveFlags, setObjectiveFlags] = useState<Record<string, boolean>>({});
  const [turns, setTurns] = useState<Turn[]>([]);
  const isCafe = mission.id === 'the_stranger';
  const speaker = isCafe
    ? cafeSpeaker(questState)
    : mission.speakerByState?.[questState] ?? mission.npcConfig.name;
  const speakerPortrait = isCafe
    ? mission.npcPortrait
    : mission.portraitBySpeaker?.[speaker] ?? mission.npcPortrait;
  const [selectedTopic, setSelectedTopic] = useState<string>(() => isCafe ? dailyCafeSpecial() : mission.topicOptions?.[0] ?? '');
  const [draftTranscript, setDraftTranscript] = useState('');
  const [draftSource, setDraftSource] = useState<'voice' | 'text'>('voice');
  const [draftDurationMs, setDraftDurationMs] = useState<number>(0);
  const [draftAudio, setDraftAudio] = useState<TurnAudioStats | null>(null);
  const [pendingTurnId, setPendingTurnId] = useState<string>(() => newTurnId());

  const [goalsOpen, setGoalsOpen] = useState(false);
  const [hintOpen, setHintOpen] = useState(false);
  const [keyboardFallbackOpen, setKeyboardFallbackOpen] = useState(
    profile.inputMode === 'text'
  );
  const [currentHint, setCurrentHint] = useState<string | null>(null);
  const [forceScripted, setForceScripted] = useState<boolean>(false);
  const [lastReplySource, setLastReplySource] = useState<'ai' | 'scripted'>(
    'scripted'
  );
  const [toastNotice, setToastNotice] = useState<string | null>(null);
  const [safePauseReason, setSafePauseReason] = useState<boolean>(false);
  const [parallax, setParallax] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  const sessionRef = useRef<MissionSession>({
    id: newTurnId(),
    missionId: mission.id,
    status: 'active',
    currentState: mission.initialState,
    objectiveFlags: {},
    selectedDifficulty: profile.difficulty,
    selectedTopic: mission.topicOptions?.[0],
    processedTurnIds: [],
    startedAt: new Date().toISOString(),
  });

  const inFlightAbortRef = useRef<AbortController | null>(null);
  const processedTurnIdsRef = useRef<Set<string>>(new Set());
  const mountedRef = useRef<boolean>(true);

  const {
    isSupported: speechSupported,
    isSpeaking,
    micError,
    liveTranscript,
    audioLevel,
    listeningMs,
    setMicError,
    startListening,
    stopListening,
    abortListening,
    speakText,
    stopSpeaking,
  } = useSpeechIO(profile.settings);

  const isMuted = profile.settings.sfxVolume === 0 && profile.settings.voiceVolume === 0;
  const shouldAutoSpeak = profile.settings.autoSpeak && profile.settings.voiceVolume > 0;

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      inFlightAbortRef.current?.abort();
      spaceCapture.current = 'idle';
      abortListening();
      stopSpeaking();
    };
  }, [abortListening, stopSpeaking]);

  // If browser lacks speech recognition, automatically reveal compact keyboard bar
  useEffect(() => {
    if (!speechSupported) {
      setKeyboardFallbackOpen(true);
    }
  }, [speechSupported]);

  const spaceCapture = useRef<'idle' | 'held' | 'released'>('idle');
  const shortcutHandlersRef = useRef<{
    state: MissionRuntimeState;
    startVoice: () => void;
    stopVoice: () => void;
    submitReview: () => void;
    cancelVoice: () => void;
    hasDraft: boolean;
  }>({
    state: runtimeState,
    startVoice: () => {},
    stopVoice: () => {},
    submitReview: () => {},
    cancelVoice: () => {},
    hasDraft: false,
  });

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      const isEditable =
        tag === 'INPUT' ||
        tag === 'TEXTAREA' ||
        tag === 'SELECT' ||
        Boolean(target?.isContentEditable);

      if (isEditable || target?.closest('button:not([data-talk]), a, [role="button"]')) return;

      const { state, startVoice, stopVoice, submitReview, cancelVoice, hasDraft } =
        shortcutHandlersRef.current;

      if (e.code === 'Space' && (state === 'AWAIT_INPUT' || state === 'NPC_SPEAKING')) {
        e.preventDefault();
        spaceCapture.current = 'held';
        startVoice();
        return;
      }

      if (e.code === 'Enter' && state === 'LISTENING') {
        e.preventDefault();
        stopVoice();
        return;
      }

      if (e.code === 'Enter' && state === 'REVIEW' && hasDraft) {
        if (target?.getAttribute('aria-label') === 'Cancel reply') return;
        e.preventDefault();
        submitReview();
        return;
      }

      if (e.code === 'Escape' && (state === 'LISTENING' || state === 'REVIEW')) {
        e.preventDefault();
        cancelVoice();
      }
    };

    const onKeyUp = (event: KeyboardEvent) => {
      if (event.code !== 'Space' || spaceCapture.current !== 'held') return;
      event.preventDefault();
      spaceCapture.current = 'released';
      shortcutHandlersRef.current.stopVoice();
    };
    const cancelHold = () => {
      if (spaceCapture.current === 'idle') return;
      spaceCapture.current = 'idle';
      shortcutHandlersRef.current.cancelVoice();
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', cancelHold);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', cancelHold);
    };
  }, []);

  const completedCount = useMemo(
    () => mission.objectives.filter((o) => objectiveFlags[o.tag]).length,
    [mission.objectives, objectiveFlags]
  );

  const handleBeginMission = () => {
    onMissionStart(mission.id);
    sessionRef.current.selectedTopic = selectedTopic || undefined;

    const openingTurn: Turn = {
      id: newTurnId(),
      sessionId: sessionRef.current.id,
      role: 'npc',
      transcript: mission.openingLine,
      source: 'scripted',
      createdAt: new Date().toISOString(),
    };

    setTurns([openingTurn]);
    if (!shouldAutoSpeak) {
      setRuntimeState('AWAIT_INPUT');
      return;
    }
    setRuntimeState('NPC_SPEAKING');
    speakText(mission.openingLine, () => {
      if (mountedRef.current) {
        setRuntimeState((prev) => (prev === 'NPC_SPEAKING' ? 'AWAIT_INPUT' : prev));
      }
    }, speaker);
  };

  const handleStartVoiceCapture = () => {
    if (runtimeState === 'PROCESSING' || runtimeState === 'COMPLETED') return;
    if (runtimeState === 'NPC_SPEAKING') {
      stopSpeaking();
    }
    setToastNotice(null);
    setGoalsOpen(false);
    setHintOpen(false);
    playMicStartSfx(profile.settings.sfxVolume);
    setRuntimeState('LISTENING');

    const started = startListening((capturedText, durationMs, audio) => {
      if (!mountedRef.current) return;
      const sendOnRelease = spaceCapture.current === 'released';
      spaceCapture.current = 'idle';
      if (!capturedText.trim()) {
        setToastNotice('Didn’t catch any words—tap Speak to try again.');
        setRuntimeState('AWAIT_INPUT');
        return;
      }
      if (sendOnRelease) {
        void handleSubmitTurn({ text: capturedText, durationMs, id: newTurnId(), audio });
        return;
      }
      setDraftTranscript(capturedText);
      setDraftSource('voice');
      setDraftDurationMs(durationMs);
      setDraftAudio(audio ?? null);
      setPendingTurnId(newTurnId());
      setRuntimeState('REVIEW');
    });

    if (!started) {
      spaceCapture.current = 'idle';
      setKeyboardFallbackOpen(true);
      setRuntimeState('AWAIT_INPUT');
    }
  };

  const handleCancelCaptureOrReview = () => {
    spaceCapture.current = 'idle';
    abortListening();
    inFlightAbortRef.current?.abort();
    setDraftTranscript('');
    setDraftDurationMs(0);
    setDraftAudio(null);
    setToastNotice(null);
    setRuntimeState('AWAIT_INPUT');
  };

  const handleSubmitTurn = async (capture?: {
    text: string;
    durationMs: number;
    id: string;
    audio?: TurnAudioStats;
  }) => {
    const finalTranscript = (capture?.text ?? draftTranscript).trim();
    const durationMs = capture?.durationMs ?? draftDurationMs;
    const audio = capture?.audio ?? draftAudio ?? undefined;
    if (!finalTranscript) return;
    if (runtimeState === 'PROCESSING') return;

    const turnId = capture?.id ?? pendingTurnId;
    if (processedTurnIdsRef.current.has(turnId)) return;
    processedTurnIdsRef.current.add(turnId);

    setRuntimeState('PROCESSING');
    setToastNotice(null);

    const playerTurn: Turn = {
      id: turnId,
      sessionId: sessionRef.current.id,
      role: 'player',
      transcript: finalTranscript,
      source: capture ? 'voice' : draftSource,
      timing: {
        durationMs: durationMs > 0 ? durationMs : undefined,
        wordCount: finalTranscript.split(/\s+/).filter(Boolean).length,
      },
      audio,
      createdAt: new Date().toISOString(),
    };

    const nextTurns = [...turns, playerTurn];
    setTurns(nextTurns);
    setDraftTranscript('');
    setDraftDurationMs(0);
    setDraftAudio(null);

    const controller = new AbortController();
    inFlightAbortRef.current = controller;

    try {
      const { response, apiError } = await sendDialogueTurn({
        request: {
          sessionId: sessionRef.current.id,
          missionId: mission.id,
          state: questState,
          turnId,
          transcript: finalTranscript,
          difficulty: profile.difficulty,
          selectedTopic: selectedTopic || undefined,
          objectiveFlags,
          recentTurns: turns
            .filter((t) => t.role === 'player' || t.role === 'npc')
            .slice(-6)
            .map((t) => ({
              role: t.role as 'player' | 'npc',
              transcript: t.transcript,
            })),
        },
        mission,
        forceScripted: forceScripted || !health.aiAvailable,
        externalSignal: controller.signal,
      });

      if (!mountedRef.current || controller.signal.aborted) {
        return;
      }

      if (apiError) {
        setForceScripted(true);
      }
      setLastReplySource(response.source);

      const { validTransition, validTags } = validateTransitionAndTags(
        mission,
        questState,
        response.proposedTransition,
        response.objectiveTags
      );
      const updatedFlags = mergeObjectiveFlags(objectiveFlags, validTags);
      const newlyEarnedTags = validTags.filter((tag) => !objectiveFlags[tag]);

      setQuestState(validTransition);
      setObjectiveFlags(updatedFlags);
      sessionRef.current.currentState = validTransition;
      sessionRef.current.objectiveFlags = updatedFlags;
      sessionRef.current.processedTurnIds.push(turnId);

      setCurrentHint(response.hint ?? null);

      const npcTurn: Turn = {
        id: newTurnId(),
        sessionId: sessionRef.current.id,
        role: 'npc',
        transcript: response.npcText,
        source: response.source,
        createdAt: new Date().toISOString(),
      };

      const turnsWithNpc = [...nextTurns, npcTurn];
      setTurns(turnsWithNpc);

      const nextSpeaker = isCafe
        ? cafeSpeaker(validTransition)
        : mission.speakerByState?.[validTransition] ?? mission.npcConfig.name;
      if (response.safePause) {
        setSafePauseReason(true);
        setRuntimeState('PAUSED');
        if (shouldAutoSpeak) speakText(response.npcText, undefined, nextSpeaker);
        return;
      }

      const isCompleted = evaluateCompletion(mission, updatedFlags);
      if (isCompleted) {
        playMissionCompleteSfx(profile.settings.sfxVolume);
        sessionRef.current.status = 'completed';
        sessionRef.current.completedAt = new Date().toISOString();
        setRuntimeState('COMPLETED');
        if (shouldAutoSpeak) speakText(response.npcText, undefined, nextSpeaker);
      } else {
        if (newlyEarnedTags.length > 0) {
          playObjectiveSfx(profile.settings.sfxVolume);
          setToastNotice(`Goal reached (${Object.keys(updatedFlags).length}/${mission.objectives.length})`);
        }
        if (!shouldAutoSpeak) {
          setRuntimeState('AWAIT_INPUT');
        } else {
          setRuntimeState('NPC_SPEAKING');
          speakText(response.npcText, () => {
            if (mountedRef.current) {
              setRuntimeState((prev) => (prev === 'NPC_SPEAKING' ? 'AWAIT_INPUT' : prev));
            }
          }, nextSpeaker);
        }
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      if (mountedRef.current) {
        setToastNotice('Connection paused—switched to Scripted Practice Mode.');
        setForceScripted(true);
        setRuntimeState('AWAIT_INPUT');
      }
    } finally {
      if (inFlightAbortRef.current === controller) {
        inFlightAbortRef.current = null;
      }
    }
  };

  const handleCompleteAndViewResults = (endedEarly = false) => {
    inFlightAbortRef.current?.abort();
    spaceCapture.current = 'idle';
    abortListening();
    stopSpeaking();

    const completedAll = evaluateCompletion(mission, objectiveFlags);
    const completionStatus = endedEarly
      ? completedAll
        ? 'completed'
        : completedCount > 0
          ? 'partial'
          : 'ended_early'
      : 'completed';

    sessionRef.current.status = completionStatus === 'completed' ? 'completed' : 'paused';
    sessionRef.current.completedAt = new Date().toISOString();

    onFinishMission({
      session: sessionRef.current,
      turns,
      completionStatus,
      lastSource: lastReplySource,
    });
  };

  const handleSafeExitToMap = () => {
    inFlightAbortRef.current?.abort();
    spaceCapture.current = 'idle';
    abortListening();
    stopSpeaking();
    onExitToMap();
  };

  const currentGoal = mission.objectives.find(goal => goal.required && !objectiveFlags[goal.tag]);
  const latestNpcLine =
    [...turns].reverse().find((t) => t.role === 'npc')?.transcript ?? mission.openingLine;

  shortcutHandlersRef.current = {
    state: runtimeState,
    startVoice: handleStartVoiceCapture,
    stopVoice: stopListening,
    submitReview: () => handleSubmitTurn(),
    cancelVoice: handleCancelCaptureOrReview,
    hasDraft: Boolean(draftTranscript.trim()),
  };

  const liveWordCount = liveTranscript.trim() ? liveTranscript.trim().split(/\s+/).length : 0;

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col justify-between overflow-hidden bg-[#0B0F1A]"
      onMouseMove={(e) => {
        if (profile.settings.reducedMotion) return;
        const rect = e.currentTarget.getBoundingClientRect();
        const nx = (e.clientX - rect.left) / rect.width - 0.5;
        const ny = (e.clientY - rect.top) / rect.height - 0.5;
        setParallax({ x: nx * -16, y: ny * -12 });
      }}
    >
      {/* FULL-SCREEN 2.5D SCENE BACKGROUND */}
      <motion.div
        className="pointer-events-none absolute inset-0"
        animate={
          profile.settings.reducedMotion
            ? { x: 0, y: 0, scale: 1 }
            : { x: parallax.x, y: parallax.y, scale: 1.05 }
        }
        transition={{ type: 'spring', stiffness: 70, damping: 22 }}
      >
        <img
          src={isCafe && speaker === 'Jules' ? '/assets/cafe-counter.webp' : mission.sceneAsset}
          alt={isCafe && speaker === 'Jules' ? 'Jules joins you and Mira at the café counter.' : mission.settingName}
          style={isCafe ? { objectPosition: speaker === 'Jules' ? '76% 25%' : '34% 25%', transition: profile.settings.reducedMotion ? 'none' : 'object-position 650ms ease' } : undefined}
          className="h-full w-full object-cover"
        />
        <div
          className={isCafe ? 'absolute inset-0 bg-gradient-to-b from-black/25 via-transparent to-black/80' : 'absolute inset-0 bg-gradient-to-b from-[#0B0F1A]/65 via-[#0B0F1A]/15 to-[#0B0F1A]/90'}
          aria-hidden="true"
        />
      </motion.div>

      {/* TOP HUD INSIDE THE SCENE IMAGE */}
      <header className="relative z-30 flex items-start justify-between gap-3 p-4 sm:p-6">
        {/* Top-Left: Mission Goals Dropdown Button inside the scene */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setGoalsOpen((o) => !o);
              setHintOpen(false);
            }}
            aria-expanded={goalsOpen}
            className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-[#0B0F1A]/75 px-4 py-2 text-xs font-semibold text-white backdrop-blur-md shadow-lg transition hover:border-amber-400/60"
          >
            <Target className="h-4 w-4 text-teal-300" aria-hidden="true" />
            <span>Mission Goals</span>
            <span className="rounded-full bg-teal-400/20 px-2 py-0.5 text-[11px] text-teal-200">
              {completedCount}/{mission.objectives.length}
            </span>
            <ChevronDown
              className={`h-3.5 w-3.5 text-slate-300 transition ${goalsOpen ? 'rotate-180' : ''}`}
              aria-hidden="true"
            />
          </button>

          {goalsOpen && (
            <div className="mt-2 w-72 sm:w-80 rounded-2xl border border-white/15 bg-[#0F152A]/95 p-4 backdrop-blur-xl shadow-2xl">
              <div className="flex items-center justify-between mb-2.5">
                <span className="text-xs font-semibold uppercase tracking-wider text-amber-300">
                  {mission.settingName}
                </span>
                {lastReplySource === 'scripted' && (
                  <span className="text-[11px] text-slate-400">Scripted Mode</span>
                )}
              </div>
              <ul className="space-y-2">
                {mission.objectives.map((obj) => {
                  const done = Boolean(objectiveFlags[obj.tag]);
                  return (
                    <li
                      key={obj.tag}
                      className={`flex items-start gap-2.5 rounded-xl p-2 text-xs ${
                        done ? 'bg-teal-500/15 text-teal-100' : 'bg-white/5 text-slate-200'
                      }`}
                    >
                      <CheckCircle2
                        className={`mt-0.5 h-4 w-4 shrink-0 ${
                          done ? 'text-teal-300' : 'text-slate-500'
                        }`}
                        aria-hidden="true"
                      />
                      <span>{obj.label}</span>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </div>

        {/* Top-Right: Minimal Scene Controls inside the image */}
        <div className="relative flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setHintOpen((h) => !h);
              setGoalsOpen(false);
            }}
            aria-label="Show hint"
            title="Need a hint?"
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/20 bg-[#0B0F1A]/75 text-amber-200 backdrop-blur-md transition hover:border-amber-400/60"
          >
            <HelpCircle className="h-4 w-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={isMuted ? 'Unmute audio' : 'Mute audio'}
            title={isMuted ? 'Unmute audio' : 'Mute audio'}
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/20 bg-[#0B0F1A]/75 text-slate-200 backdrop-blur-md transition hover:border-teal-400/60"
          >
            {isMuted ? (
              <VolumeX className="h-4 w-4 text-rose-300" aria-hidden="true" />
            ) : (
              <Volume2 className="h-4 w-4 text-teal-300" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              spaceCapture.current = 'idle';
              inFlightAbortRef.current?.abort();
              abortListening();
              stopSpeaking();
              setSafePauseReason(false);
              setRuntimeState('PAUSED');
            }}
            aria-label="Pause mission"
            title="Take a break / Pause"
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/20 bg-[#0B0F1A]/75 text-slate-200 backdrop-blur-md transition hover:border-white/50"
          >
            <Pause className="h-4 w-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={handleSafeExitToMap}
            aria-label="Exit to Echo City Map"
            title="Exit to City Map"
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-white/20 bg-[#0B0F1A]/75 text-slate-200 backdrop-blur-md transition hover:border-rose-400/60 hover:text-rose-200"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>

          {/* Optional Hint Popover (only when user taps ?) */}
          {hintOpen && (
            <div className="absolute right-0 top-12 w-72 rounded-2xl border border-amber-400/30 bg-[#0F152A]/95 p-4 text-xs text-slate-200 backdrop-blur-xl shadow-2xl">
              <p className="font-semibold text-amber-200 mb-1.5">Gentle Suggestion</p>
              <p className="leading-relaxed text-slate-200">
                {currentHint ?? mission.hints[Math.min(completedCount, mission.hints.length - 1)]}
              </p>
            </div>
          )}
        </div>
      </header>

      {/* CENTER & BOTTOM IMMERSIVE CHARACTER + VOICE STAGE */}
      <main className="relative z-20 mx-auto flex w-full max-w-4xl flex-1 flex-col justify-end px-4 pb-6 sm:px-6 sm:pb-8">
        {/* Toast feedback / Mic error (only shown briefly when needed) */}
        {(toastNotice || micError) && (
          <div
            role="status"
            className="mx-auto mb-3 inline-flex items-center gap-2 rounded-full border border-amber-400/40 bg-[#0F152A]/90 px-4 py-1.5 text-xs text-amber-100 backdrop-blur-md shadow-lg"
          >
            <span>{micError || toastNotice}</span>
            <button
              type="button"
              onClick={() => {
                setMicError(null);
                setToastNotice(null);
              }}
              aria-label="Dismiss"
              className="text-amber-300 hover:text-white"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        )}

        {/* BRIEFING OVERLAY */}
        {runtimeState === 'BRIEFING' && (
          <div className="mx-auto w-full max-w-xl rounded-3xl border border-white/15 bg-[#0F152A]/88 p-6 text-center backdrop-blur-xl shadow-2xl space-y-5">
            <div className="flex flex-col items-center gap-3">
              <img
                src={mission.npcPortrait}
                alt={mission.npcConfig.name}
                className="h-24 w-24 rounded-full border-2 border-amber-400/60 object-cover shadow-lg"
              />
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-amber-300">
                  {mission.settingName}
                </p>
                <h1 className="font-display text-2xl font-bold text-white">{mission.title}</h1>
                <p className="mt-1 text-sm text-slate-300">
                  {mission.briefingLine ? (
                    mission.briefingLine
                  ) : isCafe ? (
                    <>Tonight’s flyer features <strong>{selectedTopic}</strong>. Meet the regulars and invite the room. A different flyer goes up each day.</>
                  ) : (
                    <>Speak naturally with <strong>{mission.npcConfig.name}</strong>.</>
                  )}
                </p>
              </div>
            </div>

            {mission.topicOptions && (
              <div className="text-left space-y-2">
                <p className="text-xs font-medium text-slate-300">
                  {mission.topicPrompt ?? 'Pick your topic:'}
                </p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {mission.topicOptions.map((topic) => (
                    <button
                      key={topic}
                      type="button"
                      onClick={() => setSelectedTopic(topic)}
                      className={`rounded-xl border px-3 py-2 text-left text-xs transition ${
                        selectedTopic === topic
                          ? 'border-amber-400 bg-amber-400/20 text-white'
                          : 'border-white/10 bg-white/5 text-slate-300 hover:border-white/30'
                      }`}
                    >
                      {topic}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {mission.outlinePrompts && (
              <div className="text-left space-y-2">
                <p className="text-xs font-medium text-slate-300">Optional outline to lean on:</p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {mission.outlinePrompts.map((prompt) => (
                    <div
                      key={prompt.key}
                      className="rounded-xl border border-white/10 bg-white/5 px-3 py-2"
                    >
                      <p className="text-[11px] font-semibold text-teal-200">{prompt.label}</p>
                      <p className="mt-0.5 text-[11px] leading-relaxed text-slate-300">
                        {prompt.tip}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={handleBeginMission}
              className="inline-flex items-center gap-2 rounded-full bg-amber-400 px-8 py-3.5 text-sm font-bold text-slate-950 shadow-xl shadow-amber-500/25 transition hover:bg-amber-300"
            >
              <Play className="h-4 w-4" aria-hidden="true" />
              <span>{mission.startLabel ?? 'Start Conversation'}</span>
            </button>
          </div>
        )}

        {/* PAUSED OVERLAY */}
        {runtimeState === 'PAUSED' && (
          <div className="mx-auto w-full max-w-lg rounded-3xl border border-amber-400/40 bg-[#0F152A]/95 p-6 text-center backdrop-blur-xl shadow-2xl space-y-4">
            <Coffee className="mx-auto h-8 w-8 text-amber-300" aria-hidden="true" />
            <h2 className="font-display text-xl font-bold text-white">
              {safePauseReason ? 'Safe Pause — Take a Breath' : 'Paused'}
            </h2>
            <p className="text-sm text-slate-300">
              {safePauseReason
                ? 'You’re always in control and keep all earned progress. Reach out to someone you trust anytime if things feel heavy.'
                : 'Take a moment whenever you want. Resume right here or head back to Echo City.'}
            </p>
            <div className="flex flex-wrap justify-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => {
                  setSafePauseReason(false);
                  setRuntimeState('AWAIT_INPUT');
                }}
                className="rounded-full bg-amber-400 px-5 py-2.5 text-sm font-semibold text-slate-950 hover:bg-amber-300"
              >
                Resume
              </button>
              <button
                type="button"
                onClick={() => handleCompleteAndViewResults(true)}
                className="rounded-full border border-teal-400/40 bg-teal-500/15 px-4 py-2.5 text-sm font-semibold text-teal-100 hover:bg-teal-500/25"
              >
                Finish & See Feedback
              </button>
              <button
                type="button"
                onClick={handleSafeExitToMap}
                className="rounded-full border border-white/20 px-4 py-2.5 text-sm text-slate-300 hover:bg-white/10"
              >
                Exit
              </button>
            </div>
          </div>
        )}

        {/* ACTIVE CONVERSATION: CHARACTER + SUBTITLE + VOICE CONTROL */}
        {runtimeState !== 'BRIEFING' && runtimeState !== 'PAUSED' && (
          <div className="space-y-4">
            {/* Character Portrait + Clean Subtitle Bar */}
            <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-end">
              <motion.div
                animate={
                  profile.settings.reducedMotion
                    ? {}
                    : { y: isSpeaking || runtimeState === 'NPC_SPEAKING' ? [0, -4, 0] : 0 }
                }
                transition={{ repeat: Infinity, duration: 2.8, ease: 'easeInOut' }}
                className={isCafe ? 'hidden' : 'relative shrink-0'}
              >
                <img
                  src={speakerPortrait}
                  alt={speaker}
                  className={`h-32 w-32 sm:h-40 sm:w-40 rounded-3xl border-2 object-cover shadow-2xl transition ${
                    isSpeaking || runtimeState === 'NPC_SPEAKING'
                      ? 'border-amber-400 shadow-amber-500/35'
                      : 'border-white/20'
                  }`}
                />
                {(isSpeaking || runtimeState === 'NPC_SPEAKING') && (
                  <span className="absolute -bottom-2 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-amber-400 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-950 shadow">
                    Speaking
                  </span>
                )}
              </motion.div>

              <div data-speaker={speaker} className={`${isCafe ? 'cafe-speech' : 'w-full'} rounded-3xl border border-white/15 bg-[#0B0F1A]/82 p-4 sm:p-5 backdrop-blur-xl shadow-2xl`}>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-amber-300">
                    {isCafe && <img src={speaker === 'Jules' ? '/assets/jules-counter.webp' : mission.npcPortrait} alt="" className="mr-2 inline-block h-9 w-9 rounded-full object-cover" />}
                    {speaker}
                    {isCafe && lastReplySource === 'scripted' && <small className="ml-2 text-slate-300">Scripted</small>}
                  </span>

                  <button
                    type="button"
                    onClick={() => {
                      if (isSpeaking) {
                        stopSpeaking();
                        setRuntimeState((prev) =>
                          prev === 'NPC_SPEAKING' ? 'AWAIT_INPUT' : prev
                        );
                      } else {
                        speakText(latestNpcLine, undefined, speaker);
                      }
                    }}
                    aria-label={isSpeaking ? 'Stop voice' : 'Replay character voice'}
                    className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-medium text-teal-200 hover:bg-white/20"
                  >
                    {isSpeaking ? (
                      <>
                        <Square className="h-3 w-3" aria-hidden="true" />
                        <span>Stop</span>
                      </>
                    ) : (
                      <>
                        <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Listen</span>
                      </>
                    )}
                  </button>
                </div>

                {profile.settings.captionsEnabled && (
                  <p
                    key={latestNpcLine}
                    className="dialogue-appear mt-2 text-base sm:text-lg leading-relaxed text-white"
                    aria-live="polite"
                  >
                    “{latestNpcLine}”
                  </p>
                )}
              </div>
            </div>

            {currentGoal && (
              <p key={currentGoal.tag} className="dialogue-appear mx-auto w-fit rounded-xl bg-slate-950/85 px-3 py-1.5 text-center text-sm text-teal-100" aria-live="polite">
                <span className="mr-2 font-semibold text-teal-300">Your goal</span>{currentGoal.label}
              </p>
            )}

            {/* COMPLETED ACTION */}
            {runtimeState === 'COMPLETED' && (
              <div className="flex flex-col items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => handleCompleteAndViewResults(false)}
                  className="inline-flex items-center gap-2 rounded-full bg-teal-400 px-8 py-3.5 text-sm font-bold text-slate-950 shadow-xl shadow-teal-500/25 transition hover:bg-teal-300"
                >
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                  <span>Mission Complete — View Results</span>
                </button>
              </div>
            )}

            {/* PROCESSING INDICATOR */}
            {runtimeState === 'PROCESSING' && (
              <div className="flex flex-col items-center gap-2 pt-2">
                <div className="inline-flex items-center gap-2 rounded-full border border-indigo-400/40 bg-[#0F152A]/85 px-5 py-2.5 text-sm text-indigo-100 backdrop-blur-md">
                  <Loader2 className="h-4 w-4 animate-spin text-indigo-300" aria-hidden="true" />
                  <span>{speaker} is thinking...</span>
                </div>
                <button
                  type="button"
                  onClick={handleCancelCaptureOrReview}
                  className="text-xs text-slate-300 underline hover:text-white"
                >
                  Cancel
                </button>
              </div>
            )}

            {/* SLEEK REVIEW PILL (only right after speaking, 1 compact line) */}
            {runtimeState === 'REVIEW' && (
              <div className="mx-auto flex w-full max-w-2xl items-center gap-2 rounded-full border border-teal-400/40 bg-[#0F152A]/92 p-2 pl-4 backdrop-blur-xl shadow-2xl">
                <input
                  type="text"
                  aria-label="Edit your reply before sending"
                  value={draftTranscript}
                  onChange={(e) => setDraftTranscript(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && draftTranscript.trim()) {
                      e.preventDefault();
                      handleSubmitTurn();
                    }
                  }}
                  className="min-w-0 flex-1 bg-transparent text-sm text-white placeholder:text-slate-400 focus:outline-none"
                  placeholder="Edit your words if needed..."
                />
                <button
                  type="button"
                  onClick={handleCancelCaptureOrReview}
                  aria-label="Cancel reply"
                  title="Cancel reply"
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/10 text-slate-300 hover:bg-white/20 hover:text-white"
                >
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  disabled={!draftTranscript.trim()}
                  onClick={() => handleSubmitTurn()}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-teal-400 px-5 py-2 text-xs font-bold text-slate-950 transition hover:bg-teal-300 disabled:opacity-40"
                >
                  <Send className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Send</span>
                </button>
              </div>
            )}

            {/* PRIMARY VOICE CONTROL (LISTENING or READY TO SPEAK) */}
            {(runtimeState === 'AWAIT_INPUT' ||
              runtimeState === 'NPC_SPEAKING' ||
              runtimeState === 'LISTENING') && (
              <div className="flex flex-col items-center gap-3 pt-1">
                {runtimeState === 'LISTENING' && (
                  <div className="flex flex-col items-center gap-1.5">
                    <p className="max-w-xl rounded-full border border-white/15 bg-[#0F152A]/85 px-4 py-1.5 text-center text-xs text-slate-100 backdrop-blur-md">
                      {liveTranscript || 'Listening... speak naturally'}
                    </p>
                    <p className="text-[11px] text-slate-400">
                      <span className="font-mono text-slate-300">{formatDuration(listeningMs)}</span>
                      {liveWordCount > 0
                        ? ` · ${liveWordCount} ${liveWordCount === 1 ? 'word' : 'words'} captured`
                        : ' · listening for your words'}
                    </p>
                  </div>
                )}

                <div className="relative flex items-center justify-center gap-4">
                  {/* Live Voice Level Halo */}
                  {runtimeState === 'LISTENING' && (
                    <span
                      className="pointer-events-none absolute h-16 w-48 rounded-full bg-rose-500/30 blur-md transition-transform duration-75"
                      style={{
                        transform: `scale(${1 + audioLevel * 0.45})`,
                      }}
                      aria-hidden="true"
                    />
                  )}

                  {runtimeState === 'LISTENING' ? (
                    <button
                      type="button"
                      onClick={stopListening}
                      className="relative inline-flex items-center gap-2.5 rounded-full bg-rose-500 px-8 py-4 text-sm font-bold text-white shadow-xl shadow-rose-500/30 transition hover:bg-rose-400"
                    >
                      <Square className="h-4 w-4" aria-hidden="true" />
                      <span>Done Speaking</span>
                      <kbd className="hidden sm:inline rounded-md bg-rose-950/50 px-2 py-0.5 font-mono text-[11px] font-semibold text-rose-100">
                        {spaceCapture.current === 'held' ? 'Release Space to send' : 'Enter to review'}
                      </kbd>
                    </button>
                  ) : (
                    <button
                      type="button"
                      data-talk
                      onClick={handleStartVoiceCapture}
                      className="relative inline-flex items-center gap-2.5 rounded-full bg-amber-400 px-8 py-4 text-sm font-bold text-slate-950 shadow-xl shadow-amber-500/30 transition hover:scale-[1.02] hover:bg-amber-300"
                    >
                      <Mic className="h-5 w-5" aria-hidden="true" />
                      <span>
                        {runtimeState === 'NPC_SPEAKING' ? 'Interrupt & Speak' : 'Tap to Speak'}
                      </span>
                      <kbd className="hidden sm:inline rounded-md bg-slate-950/15 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-900">
                        Hold Space · release to send
                      </kbd>
                    </button>
                  )}

                  {/* Discreet accessibility keyboard toggle (only opens if clicked or mic unsupported) */}
                  {runtimeState !== 'LISTENING' && (
                    <button
                      type="button"
                      onClick={() => setKeyboardFallbackOpen((k) => !k)}
                      aria-label="Toggle keyboard input"
                      title="Keyboard accessibility input"
                      className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/15 bg-[#0F152A]/75 text-slate-400 backdrop-blur-md transition hover:border-white/40 hover:text-white"
                    >
                      <Keyboard className="h-4 w-4" aria-hidden="true" />
                    </button>
                  )}
                </div>

                {/* Hidden unless mic is unsupported/denied or keyboard icon clicked */}
                {keyboardFallbackOpen && runtimeState !== 'LISTENING' && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!draftTranscript.trim()) return;
                      setDraftSource('text');
                      setDraftDurationMs(0);
                      setDraftAudio(null);
                      setPendingTurnId(newTurnId());
                      stopSpeaking();
                      setRuntimeState('REVIEW');
                    }}
                    className="mx-auto flex w-full max-w-xl items-center gap-2 rounded-full border border-white/20 bg-[#0F152A]/90 p-1.5 pl-4 backdrop-blur-xl"
                  >
                    <input
                      type="text"
                      value={draftTranscript}
                      onChange={(e) => setDraftTranscript(e.target.value)}
                      aria-label="Your reply" placeholder="Type your reply…"
                      className="min-w-0 flex-1 bg-transparent text-xs text-white placeholder:text-slate-400 focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={!draftTranscript.trim()}
                      className="rounded-full bg-teal-400 px-4 py-1.5 text-xs font-bold text-slate-950 disabled:opacity-40"
                    >
                      Review
                    </button>
                  </form>
                )}
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
