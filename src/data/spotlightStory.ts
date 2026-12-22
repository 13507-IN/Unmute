import type { MissionDefinition } from '../types/game';

const TOPIC_QUESTIONS: Array<{ match: RegExp; question: string }> = [
  {
    match: /small steps|practice|speak up/i,
    question: 'what do you think is the very first small step someone could try?',
  },
  {
    match: /hobby|skill|everyone tried/i,
    question: 'how would a total beginner take their first step into it?',
  },
  {
    match: /technology|app|tool|students/i,
    question: 'what is one simple way that technology helps students day to day?',
  },
  {
    match: /teamwork|team|quiet voices/i,
    question: 'how do you make sure quieter voices are heard in a team?',
  },
];

export function spotlightSpeaker(state: string) {
  if (state === 'PITCH') return 'Samira';
  if (state === 'Q_AND_A') return 'Samira & Leo';
  return 'Nadia';
}

function followUpQuestion(topic?: string) {
  const found = topic ? TOPIC_QUESTIONS.find((q) => q.match.test(topic)) : undefined;
  return found?.question ?? 'what is the very first step someone could try?';
}

export function spotlightBeat(
  mission: MissionDefinition,
  state: string,
  line: string,
  topic?: string
) {
  const step = mission.fallbackScript[state];
  const pitchStep = mission.fallbackScript.PITCH;
  const stay = (npcText: string, hint?: string) => ({
    npcText,
    proposedTransition: state,
    objectiveTags: [] as string[],
    hint,
  });
  const lower = line.toLowerCase();
  const words = line.trim().split(/\s+/).filter(Boolean).length;
  const question = followUpQuestion(topic);
  const topicLabel = topic ? ` on “${topic}”` : '';

  if (/\b(nervous|scared|anxious|worried|shaking|butterflies|panic)\b/i.test(lower)) {
    return stay(
      'Nadia smiles from the side of the stage: “Take a breath—everyone in this room is on your side. Whenever you’re ready, just tell us your topic or one thought about it.”'
    );
  }
  if (
    state === 'SETUP' &&
    /\b(your name|who are you|who is speaking|who are they)\b/i.test(lower)
  ) {
    return stay(
      'I’m Nadia, your host for Open Stage Night. In the front row are Samira, who takes notes for the student paper, and Leo, who helps organise the exhibition. We’re all glad you’re here.'
    );
  }

  if (state === 'SETUP') {
    if (words < 3) {
      return stay(
        'No rush—tell us your topic in a sentence, or just one idea you want to share.',
        mission.hints[0]
      );
    }
    if (words >= 12) {
      return {
        ...pitchStep,
        npcText: `Samira leans forward with her notebook: “That was a great start${topicLabel}! I have to ask—${question}” (You can answer, ask her to repeat, or say “pass”.)`,
      };
    }
    return {
      npcText: `Samira looks up from her notebook: “I like that start${topicLabel}. Tell us a little more—why does this idea matter to you?”`,
      proposedTransition: 'PITCH',
      objectiveTags: ['TOPIC_SHARED'],
      hint: mission.hints[1],
    };
  }

  if (state === 'PITCH') {
    if (words < 3) {
      return stay(
        'Take your time—add one example or one reason it matters, then we’ll open it up to questions.',
        mission.hints[1]
      );
    }
    return {
      ...pitchStep,
      npcText: `Samira raises her hand: “Thank you for sharing that! ${question.charAt(0).toUpperCase() + question.slice(1)}” (You can answer, ask her to repeat, or say “pass”.)`,
    };
  }

  if (state === 'Q_AND_A') {
    if (/\b(repeat|clarify|again|rephrase|pardon|sorry\?|didn.?t catch|what did you ask)\b/i.test(lower)) {
      return stay(
        `Samira smiles warmly: “Of course! To put it simply—${question}” (Feel free to answer or say “pass”.)`,
        mission.hints[2]
      );
    }
    if (/\b(pass|skip|next question|move on|rather not)\b/i.test(lower)) {
      return {
        ...step,
        npcText:
          'Leo nods respectfully: “Totally fair to pass on that one.” Nadia steps forward and leads the applause: “Thank you for stepping into the spotlight tonight—let’s hear it for them!”',
      };
    }
    if (words < 3) {
      return stay(
        'Take a moment—share one brief thought, ask Samira to repeat the question, or say “pass”.',
        mission.hints[2]
      );
    }
    return {
      ...step,
      npcText:
        'Leo nods and smiles: “That’s a clear answer—thank you.” Nadia steps forward and leads the applause: “What a way to close Open Stage Night! Thank you for sharing your voice in Echo City.”',
    };
  }

  if (state === 'CLOSING') {
    return { ...step, npcText: step.npcText };
  }

  return step ?? stay('The auditorium is listening whenever you’re ready.');
}
