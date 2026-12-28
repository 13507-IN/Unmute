import {
  evaluateCompletion,
  isDistressOrStopCue,
  isHintRequest,
  validateTransitionAndTags,
} from '../engine/missionEngine';
import type { PlayerProfile } from '../types/game';
import {
  cityMission,
  mayor,
  newJourney,
  roles,
  storyAt,
  playedTurns,
  stateFor,
  type Progress,
} from './story';
import { missingGoal } from './challenges';

export const techniques = [
  {
    name: 'Curious listener',
    tip: 'Ask a follow-up question',
    match: /\b(what|how|why|where|who|when|which|tell me|do you|would you)\b[\s’']+\w+/i,
  },
  {
    name: 'Clear purpose',
    tip: 'Explain why with “because” or “so that”',
    match: /\b(because|so that|in order to|since)\s+\w+/i,
  },
  {
    name: 'Shared credit',
    tip: 'Thank someone for their contribution',
    match: /\b(thank you|thanks|credit to|shout.out to)\s+\w+/i,
  },
  {
    name: 'Next steps',
    tip: 'Offer a concrete next step with “I’ll” or “we will”',
    match: /\b(i|we)(['’]ll| will| can)\s+\w+/i,
  },
];

export function beginStory(player: PlayerProfile): PlayerProfile {
  const progress = player.journey ?? newJourney();
  if (progress.started) return player;
  return { ...player, xp: player.xp + 50, journey: { ...progress, started: true } };
}

type TurnResult =
  | { type: 'pause' | 'retry' | 'hint'; text: string }
  | { type: 'reply' | 'complete'; player: PlayerProfile; text: string; skill?: string };

// One local turn per (chapter, beat). Only milestones and skill IDs survive reload.
export function playStoryTurn(player: PlayerProfile, expected: Progress, line: string): TurnResult {
  const p = player.journey;
  if (isDistressOrStopCue(line))
    return {
      type: 'pause',
      text: 'Take a break. Your progress is saved. You can reach out to someone you trust.',
    };
  if (
    !p?.started ||
    p.chapter !== expected.chapter ||
    playedTurns(p).length !== playedTurns(expected).length
  ) {
    return { type: 'retry', text: 'This turn has already been played.' };
  }
  const story = storyAt(p);
  const mission = cityMission(p);
  const turns = playedTurns(p);
  const index = turns.length;
  const state = stateFor(index);
  const beat = story.beats[index];
  if (isHintRequest(line)) return { type: 'hint', text: beat.hint ?? beat.example };
  const missing = missingGoal(beat, line);
  if (missing) return { type: 'retry', text: 'Try another approach. ' + missing + '.' };
  const step = mission.fallbackScript[state];
  const { validTags, validTransition } = validateTransitionAndTags(
    mission,
    state,
    step.proposedTransition,
    step.objectiveTags,
  );
  if (validTransition === state || !validTags.includes(mission.objectives[index].tag)) {
    return { type: 'retry', text: beat.goal };
  }
  const hits = techniques.filter((t) => t.match.test(line));
  const skill = hits.find((t) => !p.badges.includes(t.name))?.name ?? hits[0]?.name;
  const badges = [...new Set([...p.badges, ...hits.map((t) => t.name)])];
  const flags = Object.fromEntries(mission.objectives.slice(0, index).map((o) => [o.tag, true]));
  if (!evaluateCompletion(mission, { ...flags, [validTags[0]]: true })) {
    return {
      type: 'reply',
      text: step.npcText,
      skill,
      player: { ...player, journey: { ...p, badges, turns: [...turns, skill ? 'bonus' : 'basic'] } },
    };
  }
  const bonus = turns.filter((turn) => turn === 'bonus').length + Number(!!skill);
  const focus =
    p.chapter === 0
      ? /\b(music\w*|sing\w*|songs?|band|guitar|jazz|piano|concert\w*)\b/i.test(line)
        ? 'music'
        : 'art'
      : p.focus;
  const bond = (p.bonds[story.npc] ?? 0) + 1 + bonus;
  const journey: Progress = {
    chapter: p.chapter + 1,
    focus,
    badges,
    bonds: { ...p.bonds, [story.npc]: bond },
    followers: p.followers + Math.round(story.followers * (1 + bonus * 0.15)),
    members: p.members + Math.round(story.members * (1 + bonus * 0.15)),
    history: [story.title, ...p.history].slice(0, 12),
  };
  const achievement = {
    id: mission.id,
    title: roles[journey.chapter],
    criterion: story.task,
    associatedMissionId: mission.id,
    earnedAt: new Date().toISOString(),
  };
  return {
    type: 'complete',
    skill,
    text: p.chapter === 0 ? 'A fellow ' + focus + ' fan! ' + step.npcText : step.npcText,
    player: {
      ...player,
      xp: player.xp + 50,
      journey,
      achievements:
        journey.chapter <= mayor ? [...player.achievements, achievement] : player.achievements,
    },
  };
}
