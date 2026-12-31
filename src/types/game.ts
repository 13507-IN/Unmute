export type InputMode = 'voice' | 'text' | 'rehearsal';
export type Difficulty = 'gentle' | 'standard' | 'challenge';

/**
 * Descriptive, non-clinical acoustic observations for a single spoken turn.
 * These are raw delivery measurements (loudness, silence, steadiness), never
 * inferences about emotion, confidence, personality, or accent.
 */
export interface TurnAudioStats {
  avgLevel: number; // 0..1 relative RMS
  peakLevel: number; // 0..1 relative RMS
  quietRatio: number; // 0..1 fraction of frames below the silence threshold
  longPauseCount: number; // silent runs >= ~1s
  longestPauseMs: number;
  volumeSteadiness: number | null; // 0..1 (1 = very even), null if too little speech
  sampleMs: number;
}

/**
 * Aggregate delivery metrics for a whole session. Only observable features:
 * filler words, pace, pauses, and volume steadiness. Never a "confidence score".
 */
export interface DeliveryMetrics {
  totalWords: number;
  fillerCount: number;
  fillerRate: number; // 0..1 fillers per word
  fillerWords: string[];
  wpm: number | null;
  wpmReasonIfNull?: string;
  pauseCount: number;
  longestPauseMs: number | null;
  volumeSteadiness: number | null; // 0..1
  hasVoiceTiming: boolean;
}

export type MissionRuntimeState =
  | 'IDLE'
  | 'BRIEFING'
  | 'NPC_SPEAKING'
  | 'AWAIT_INPUT'
  | 'LISTENING'
  | 'TYPING'
  | 'REVIEW'
  | 'PROCESSING'
  | 'COMPLETED'
  | 'RESULTS'
  | 'PAUSED'
  | 'ERROR';

export interface PlayerProfile {
  avatar?: import('../city/appearance').Appearance;
  nightMode?: boolean;
  cityStop?: import('../city/streets').Stop;
  journey?: import('../city/story').Progress;
  id: string;
  inputMode: InputMode;
  difficulty: Difficulty;
  xp: number;
  completedMissionIds: string[];
  awardedMilestones: string[]; // e.g. 'start:the_stranger', 'complete:the_stranger', 'reflect:the_stranger'
  achievements: UnlockAchievement[];
  sessionHistory: SessionSummary[];
  settings: {
    captionsEnabled: boolean;
    reducedMotion: boolean;
    sfxVolume: number; // 0..1
    voiceVolume: number; // 0..1
    preferredVoiceUri?: string;
    saveTranscripts: boolean; // default false for privacy
    speechLanguage: string; // BCP-47 language tag for mic input & NPC voice
    speechVoiceURI: string | null; // preferred speechSynthesis voice, null = auto
    speechRate: number; // 0.5..1.5
    speechPitch: number; // 0.6..1.4
    autoSpeak: boolean; // auto-play NPC voice replies
  };
  optionalConsentFlags: {
    micExplained: boolean;
    historyOptIn: boolean;
  };
}

export interface MissionObjective {
  tag: string;
  label: string;
  required: boolean;
}

export interface FallbackStep {
  npcText: string;
  objectiveTags: string[];
  proposedTransition: string;
  hint?: string;
  completed?: boolean;
}

export interface MissionDefinition {
  id: string;
  chapterId: number;
  title: string;
  subtitle: string;
  settingName: string;
  sceneAsset: string;
  npcPortrait: string;
  openingLine: string;
  initialState: string;
  briefingLine?: string;
  topicPrompt?: string;
  startLabel?: string;
  speakerByState?: Record<string, string>;
  portraitBySpeaker?: Record<string, string>;
  npcConfig: {
    name: string;
    role: string;
    persona: string;
    voiceStyle?: string;
  };
  objectives: MissionObjective[];
  allowedTransitions: Record<string, string[]>;
  completionRule: {
    requiredTags: string[];
    allowPassOnQuestion?: boolean;
  };
  difficultyModifiers: Record<
    Difficulty,
    {
      showExamples: boolean;
      hintsOnDemand: boolean;
      timeLimitSec: number | null;
      audienceSize?: number;
      description: string;
    }
  >;
  hints: string[];
  exampleValidAnswers: string[];
  topicOptions?: string[];
  outlinePrompts?: Array<{ key: string; label: string; tip: string }>;
  rubric: string;
  fallbackScript: Record<string, FallbackStep>;
}

export interface ChapterOverview {
  chapterId: number;
  missionId: string;
  title: string;
  settingName: string;
  challenge: string;
  summary: string;
  playable: boolean;
  sceneAsset?: string;
}

export interface MissionSession {
  id: string;
  missionId: string;
  status: 'active' | 'paused' | 'completed' | 'abandoned';
  currentState: string;
  objectiveFlags: Record<string, boolean>;
  selectedDifficulty: Difficulty;
  selectedTopic?: string;
  processedTurnIds: string[];
  startedAt: string;
  completedAt?: string;
}

export interface Turn {
  id: string;
  sessionId: string;
  role: 'player' | 'npc' | 'system';
  transcript: string;
  source: 'voice' | 'text' | 'scripted' | 'ai';
  timing?: {
    durationMs?: number;
    wordCount?: number;
  };
  audio?: TurnAudioStats;
  createdAt: string;
}

export interface Feedback {
  sessionId: string;
  completionStatus: 'completed' | 'partial' | 'ended_early';
  strengths: string[];
  nextStep: string;
  practiceGoal: string;
  optionalMetrics: {
    wordsPerActiveMinute: number | null;
    reasonIfNull?: string;
    comfortBefore?: number | null;
    comfortAfter?: number | null;
  };
  missingDataReasons: string[];
  playerReflection?: string;
  source: 'ai' | 'scripted';
}

export interface UnlockAchievement {
  id: string;
  title: string;
  criterion: string;
  earnedAt: string;
  associatedMissionId: string;
}

export interface SessionSummary {
  sessionId: string;
  missionId: string;
  missionTitle: string;
  difficulty: Difficulty;
  completionStatus: 'completed' | 'partial' | 'ended_early';
  xpEarned: number;
  strength: string;
  nextStep: string;
  wordsPerActiveMinute: number | null;
  delivery?: DeliveryMetrics;
  comfortBefore?: number | null;
  comfortAfter?: number | null;
  playerReflection?: string;
  savedTranscripts?: Array<{ role: string; text: string }>;
  completedAt: string;
}

export interface DialogueRequest {
  sessionId: string;
  missionId: string;
  state: string;
  turnId: string;
  transcript: string;
  difficulty: Difficulty;
  selectedTopic?: string;
  objectiveFlags?: Record<string, boolean>;
  recentTurns?: Array<{ role: 'player' | 'npc'; transcript: string }>;
}

export interface DialogueResponse {
  npcText: string;
  objectiveTags: string[];
  proposedTransition: string;
  hint?: string;
  completed: boolean;
  safePause?: boolean;
  source: 'ai' | 'scripted';
  turnId: string;
}

export interface FeedbackRequest {
  sessionId: string;
  missionId: string;
  completedObjectives: string[];
  rubric: string;
  turns: Array<{
    role: 'player' | 'npc' | 'system';
    transcript: string;
    timing?: { durationMs?: number; wordCount?: number };
  }>;
  timing?: {
    totalActiveMs: number;
    totalPlayerWords: number;
  };
  delivery?: DeliveryMetrics;
}

export interface FeedbackResponse {
  strengths: string[];
  nextStep: string;
  practiceGoal: string;
  metrics: {
    wordsPerActiveMinute: {
      value: number | null;
      unit: 'wpm';
      reasonIfNull?: string;
    };
    delivery: DeliveryMetrics;
  };
  source: 'ai' | 'scripted';
}

export interface HealthResponse {
  status: 'ok';
  aiAvailable: boolean;
  provider?: 'gemini' | 'openai' | 'openrouter' | 'none';
}
