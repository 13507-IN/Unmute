import { cafeBeat } from '../data/cafeStory';
import { interviewBeat } from '../data/interviewStory';
import { spotlightBeat } from '../data/spotlightStory';
import { analyzeDelivery } from '../utils/deliveryMetrics';
import type {
  DialogueResponse,
  Difficulty,
  FeedbackRequest,
  FeedbackResponse,
  MissionDefinition,
} from '../types/game';

const DISTRESS_OR_STOP_PATTERNS = [
  /\bstop\b/i,
  /\bi want to stop\b/i,
  /\bneed a break\b/i,
  /\btake a break\b/i,
  /\bpanic(?:king)?\b/i,
  /\btoo anxious\b/i,
  /\bcan'?t breathe\b/i,
  /\boverwhelmed\b/i,
  /\bhurt myself\b/i,
  /\bquit this\b/i,
];

const HINT_PATTERNS = [
  /\bhint\b/i,
  /\bhelp me\b/i,
  /\bwhat should i say\b/i,
  /\bi don'?t know what to say\b/i,
  /\bnot sure what to say\b/i,
  /^(?:(?:give me|can i have) an? )?example[?!. ]*$/i,
];

export function isDistressOrStopCue(transcript: string): boolean {
  const cleaned = transcript.trim();
  if (!cleaned) return false;
  if (cleaned.toLowerCase() === 'stop') return true;
  return DISTRESS_OR_STOP_PATTERNS.some((rx) => rx.test(cleaned));
}

export function isHintRequest(transcript: string): boolean {
  return HINT_PATTERNS.some((rx) => rx.test(transcript.trim()));
}

/**
 * Enforces AGENTS.md hard constraint #2:
 * All objectiveTags and proposedTransition returned by an LLM or fallback
 * MUST be validated against the mission's allowlist before updating trusted state.
 */
export function validateTransitionAndTags(
  mission: MissionDefinition,
  currentState: string,
  proposedTransition: string | undefined,
  objectiveTags: string[] | undefined
): { validTransition: string; validTags: string[] } {
  const allowedNext = mission.allowedTransitions[currentState] ?? [currentState];
  const validTransition =
    proposedTransition && allowedNext.includes(proposedTransition)
      ? proposedTransition
      : currentState;

  const knownTags = new Set(mission.objectives.map((o) => o.tag));
  const validTags = Array.isArray(objectiveTags)
    ? Array.from(new Set(objectiveTags.filter((tag) => knownTags.has(tag))))
    : [];

  return { validTransition, validTags };
}

export function evaluateCompletion(
  mission: MissionDefinition,
  objectiveFlags: Record<string, boolean>
): boolean {
  return mission.completionRule.requiredTags.every((tag) => Boolean(objectiveFlags[tag]));
}

export function mergeObjectiveFlags(
  current: Record<string, boolean>,
  newTags: string[]
): Record<string, boolean> {
  const next = { ...current };
  for (const tag of newTags) {
    next[tag] = true;
  }
  return next;
}

/**
 * Deterministic, clearly-labelled scripted practice engine used when AI is
 * offline, unconfigured, or timed out. Never pretends to be live AI.
 */
export function evaluateScriptedTurn(params: {
  mission: MissionDefinition;
  currentState: string;
  transcript: string;
  turnId: string;
  objectiveFlags?: Record<string, boolean>;
  difficulty: Difficulty;
  selectedTopic?: string;
}): DialogueResponse {
  const { mission, currentState, transcript, turnId, objectiveFlags = {}, selectedTopic } = params;
  const trimmed = transcript.trim();

  if (isDistressOrStopCue(trimmed)) {
    return {
      npcText:
        'Of course—let’s pause right here. Take a breath or step away whenever you need. You’ve kept all of your earned progress, and you can always reach out to a friend or someone you trust if things feel heavy.',
      objectiveTags: [],
      proposedTransition: currentState,
      completed: false,
      safePause: true,
      source: 'scripted',
      turnId,
    };
  }

  if (!trimmed || trimmed.length < 2) {
    return {
      npcText:
        'I didn’t quite catch that—no rush at all. You can try speaking again, edit your text, or ask for a hint anytime.',
      objectiveTags: [],
      proposedTransition: currentState,
      hint: mission.hints[0],
      completed: false,
      source: 'scripted',
      turnId,
    };
  }

  if (isHintRequest(trimmed)) {
    const hintIdx = Math.min(
      Object.values(objectiveFlags).filter(Boolean).length,
      mission.hints.length - 1
    );
    return {
      npcText: `Here’s a gentle idea you can try in your own words: ${mission.hints[hintIdx]}`,
      objectiveTags: [],
      proposedTransition: currentState,
      hint: mission.hints[hintIdx],
      completed: false,
      source: 'scripted',
      turnId,
    };
  }

  // Mission-specific deterministic progression
  if (mission.id === 'the_stranger') {
    const beat = cafeBeat(mission, currentState, trimmed, selectedTopic);
    const { validTags, validTransition } = validateTransitionAndTags(
      mission, currentState, beat.proposedTransition, beat.objectiveTags
    );
    return {
      npcText: beat.npcText, objectiveTags: validTags, proposedTransition: validTransition,
      completed: evaluateCompletion(mission, mergeObjectiveFlags(objectiveFlags, validTags)),
      source: 'scripted', turnId,
    };
  }

  if (mission.id === 'the_interview' || mission.id === 'the_spotlight') {
    const beat =
      mission.id === 'the_interview'
        ? interviewBeat(mission, currentState, trimmed, selectedTopic)
        : spotlightBeat(mission, currentState, trimmed, selectedTopic);
    const { validTags, validTransition } = validateTransitionAndTags(
      mission, currentState, beat.proposedTransition, beat.objectiveTags
    );
    return {
      npcText: beat.npcText,
      objectiveTags: validTags,
      proposedTransition: validTransition,
      hint: beat.hint,
      completed: evaluateCompletion(mission, mergeObjectiveFlags(objectiveFlags, validTags)),
      source: 'scripted',
      turnId,
    };
  }

  // Generic safe fallback using mission.fallbackScript
  const fallback = mission.fallbackScript[currentState] ?? Object.values(mission.fallbackScript)[0];
  const { validTransition, validTags } = validateTransitionAndTags(
    mission,
    currentState,
    fallback.proposedTransition,
    fallback.objectiveTags
  );
  const merged = mergeObjectiveFlags(objectiveFlags, validTags);
  return {
    npcText: fallback.npcText,
    objectiveTags: validTags,
    proposedTransition: validTransition,
    hint: fallback.hint,
    completed: Boolean(fallback.completed) || evaluateCompletion(mission, merged),
    source: 'scripted',
    turnId,
  };
}

/**
 * Generates grounded, non-clinical feedback strictly from verified mission
 * outcomes and measured transcript timing (null when timing is unavailable).
 */
export function buildScriptedFeedback(
  mission: MissionDefinition,
  req: FeedbackRequest
): FeedbackResponse {
  const playerTurns = req.turns.filter((t) => t.role === 'player');
  const delivery = req.delivery ?? analyzeDelivery(req.turns);
  const totalWords =
    req.timing?.totalPlayerWords ??
    playerTurns.reduce(
      (sum, t) => sum + t.transcript.trim().split(/\s+/).filter(Boolean).length,
      0
    );

  const totalActiveMs =
    req.timing?.totalActiveMs ??
    playerTurns.reduce((sum, t) => sum + (t.timing?.durationMs ?? 0), 0);

  let wpmValue: number | null = null;
  let reasonIfNull: string | undefined;

  if (totalActiveMs >= 3000 && totalWords >= 5) {
    const minutes = totalActiveMs / 60000;
    wpmValue = Math.round(totalWords / minutes);
  } else {
    reasonIfNull =
      'Speaking pace is only shown when voice timing covers active speech; typed or very brief turns keep this unset rather than showing zero.';
  }

  const completedCount = req.completedObjectives.length;
  const totalReq = mission.completionRule.requiredTags.length;
  const isCafe = mission.id === 'the_stranger';
  const isInterview = mission.id === 'the_interview';

  const strengths: string[] = [];
  if (completedCount >= totalReq) {
    strengths.push(
      isCafe
        ? 'You moved from chatting with Mira to addressing a table of listeners. You gave them an invitation and handled their follow-up.'
        : isInterview
          ? 'You checked in with Rowan, introduced yourself, named a strength, told a teamwork story, and handled Priya’s opening-night question.'
          : 'You stepped up to the mic, introduced your topic, delivered a short pitch, and handled an audience follow-up.'
    );
  } else if (completedCount > 0) {
    strengths.push(
      `You completed ${completedCount} of ${totalReq} communication goals and practised expressing your thoughts in your own words.`
    );
  } else {
    strengths.push(
      'You stepped into the scene and took a genuine turn—starting is often the hardest step.'
    );
  }

  const baseNextStep = isCafe
    ? 'On your next visit, try opening your invitation with one vivid detail about the daily special. Finish by telling listeners where to meet.'
    : isInterview
      ? 'Next time, try framing your teamwork story as Situation → Action → Result so the panel can follow it in three quick beats.'
      : 'Next time, try opening with one vivid example before your main point—it gives the audience a picture to hold onto.';

  const fillerWordsPreview = delivery.fillerWords.slice(0, 4).join('”, “');
  const nextStep =
    delivery.fillerCount >= 3
      ? `${baseNextStep} You also used ${delivery.fillerCount} filler words${fillerWordsPreview ? ` (“${fillerWordsPreview}”)` : ''}—try a short silent breath instead.`
      : baseNextStep;

  const practiceGoal = isCafe
    ? 'Real-world mini-goal: Ask one everyday question to a classmate, coworker, or barista this week.'
    : isInterview
      ? 'Real-world mini-goal: Tell a friend about one time you worked with others in three sentences: what was happening, what you did, and how it ended.'
      : 'Real-world mini-goal: Explain one idea you care about to a friend in 30 seconds and end with one clear takeaway.';

  return {
    strengths,
    nextStep,
    practiceGoal,
    metrics: {
      wordsPerActiveMinute: {
        value: wpmValue,
        unit: 'wpm',
        reasonIfNull,
      },
      delivery,
    },
    source: 'scripted',
  };
}
