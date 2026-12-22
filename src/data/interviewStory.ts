import type { MissionDefinition } from '../types/game';

const FOCUS_TOPICS = [
  'Welcoming visitors at the entrance',
  'Helping artists set up their stalls',
  'Spreading the word around campus',
  'Keeping the schedule on track backstage',
];

export function interviewSpeaker(state: string) {
  return ['STORY', 'PANEL_QUESTION'].includes(state) ? 'Priya' : 'Rowan';
}

export function interviewBeat(
  mission: MissionDefinition,
  state: string,
  line: string,
  topic?: string
) {
  const step = mission.fallbackScript[state];
  const stay = (npcText: string, hint?: string) => ({
    npcText,
    proposedTransition: state,
    objectiveTags: [] as string[],
    hint,
  });
  const lower = line.toLowerCase();
  const words = line.trim().split(/\s+/).filter(Boolean).length;
  const focus = topic && FOCUS_TOPICS.includes(topic) ? topic.toLowerCase() : 'welcoming visitors';

  if (/\b(your name|who are you)\b/i.test(lower)) {
    return stay(
      state === 'STORY' || state === 'PANEL_QUESTION'
        ? 'I’m Priya Nair, the programme lead. I look after schedules, stalls, and making sure opening night runs on time.'
        : 'I’m Rowan Vale, the curator of the Echo City exhibition. I look after the artists and the story of the show.'
    );
  }
  if (/\b(nervous|scared|anxious|worried|shaking|butterflies|panic)\b/i.test(lower)) {
    return stay(
      'That’s completely okay—this is a low-stakes practice chat, and there are no trick questions. Take your time; one or two sentences is plenty.'
    );
  }
  if (/\b(real job|real interview|actually hiring|get the job|paid|salary)\b/i.test(lower)) {
    return stay(
      'Good question—it’s a fictional practice interview for the Echo City exhibition crew. No real hiring and no grades; it’s just a place to rehearse.'
    );
  }
  if (
    state === 'LOBBY' &&
    /\b(what.*role|what would i do|what do you do|about the role|the job|what is this)\b/i.test(lower)
  ) {
    return stay(
      'We’re looking for an extra pair of hands for exhibition week: greeting visitors, helping artists set up, and spreading the word. Shall we start with a quick hello?'
    );
  }

  if (state === 'LOBBY') {
    const checkedIn =
      /\b(hi|hello|hey|here|arrived|good morning|good afternoon|good evening|ready|nice to meet|pleasure|crew chat|interview)\b/i.test(
        lower
      );
    if (!checkedIn) {
      return stay('Hi! I’m Rowan, the curator. Come in—are you here for the exhibition crew chat?');
    }
    return {
      ...step,
      npcText:
        'Lovely to meet you. I’m Rowan, and this is the exhibition office. Priya, our programme lead, will join us in a moment. Before she does, tell me a little about yourself—your name, something you enjoy, and what made you stop by.',
    };
  }

  if (state === 'INTRO') {
    if (words < 3) {
      return stay(
        'No rush—even one sentence is plenty. What’s your name, and what do you enjoy doing?',
        mission.hints[1]
      );
    }
    return {
      ...step,
      npcText:
        'Thanks for sharing that. The crew is small, so everyone lends a hand somewhere different. Which part of putting the exhibition together would you enjoy most—welcoming visitors, helping artists set up, spreading the word, or keeping the backstage schedule on track?',
    };
  }

  if (state === 'STRENGTH') {
    if (words < 3 || /\b(not sure|no idea|anything|whatever|doesn.?t matter)\b/i.test(lower)) {
      return stay(
        `Let’s make it easy: imagine you’re at the exhibition door. Would you rather greet guests, help an artist fix a display, or tell people about the show? Picking “${focus}” is a perfectly good place to start.`,
        mission.hints[2]
      );
    }
    const hasFocus =
      /\b(welcome|greet|visitor|entrance|door|artist|stall|set up|setup|spread|word|promote|social|schedule|backstage|organis|organiz|plan|team|help|talk|meet|design|photo|art)\b/i.test(
        lower
      );
    if (!hasFocus && words < 6) {
      return stay(
        'Can you add one detail? For example: “I’d enjoy welcoming visitors because I like helping people find their way.”',
        mission.hints[2]
      );
    }
    return {
      ...step,
      npcText:
        'Priya looks up from her notes: “I’ll take this one. Tell us about a time you worked on something with other people—at school, online, or even a small plan with friends. What was the situation, what did you do, and how did it turn out?”',
    };
  }

  if (state === 'STORY') {
    if (/\b(no experience|never|don.?t have|nothing|can.?t think|can.?t remember)\b/i.test(lower)) {
      return stay(
        'No problem at all—an imagined or very small example works. Think of a time you helped a friend move, planned a study session, or sorted something out with a group. What was happening, what did you do, and how did it end?',
        mission.hints[3]
      );
    }
    if (words < 5) {
      return stay(
        'Give us a tiny bit more: where were you, what did you do, and how did it turn out?',
        mission.hints[3]
      );
    }
    const storyCue =
      /\b(we|team|group|friend|friends|class|classmate|club|planned|plan|helped|help|organis|organiz|worked|together|project|event|fixed|solved|moved|shared|divided|listened)\b/i.test(
        lower
      );
    if (!storyCue && words < 12) {
      return stay(
        'Try framing it as a tiny story: “When we were… I suggested… and in the end…” That makes it easy for the panel to follow.',
        mission.hints[3]
      );
    }
    return {
      ...step,
      npcText:
        'Priya nods: “Thanks—that gives us a clear picture of how you work with people. One last question: on opening night the café queue is long, a volunteer hasn’t arrived, and a visitor needs the ramp entrance. What would you do first?”',
    };
  }

  if (state === 'PANEL_QUESTION') {
    if (/\b(repeat|clarify|again|rephrase|pardon|sorry\?|didn.?t catch)\b/i.test(lower)) {
      return stay(
        'Of course. Here it is again, slowly: on opening night the café queue is long, a volunteer is late, and a visitor needs the ramp entrance. What would you do first?',
        mission.hints[4]
      );
    }
    if (/\b(pass|skip|not sure|no idea|move on|next question)\b/i.test(lower)) {
      return {
        ...step,
        npcText:
          'Priya smiles: “Passing is completely fine—you can always come back to it.” Rowan closes the folder: “That’s everything we needed today. We’re a small crew and we’d be glad to have you on the exhibition team. Priya will send the first shift details.”',
      };
    }
    if (words < 3) {
      return stay(
        'Take your time—what’s one first step you’d take? You can also ask me to repeat the question or say “pass”.',
        mission.hints[4]
      );
    }
    return {
      ...step,
      npcText:
        'Priya nods: “That’s a clear first move—we can work with that.” Rowan closes the folder: “That’s everything we needed. Welcome to the exhibition crew; Priya will send the first shift details.”',
    };
  }

  if (state === 'OFFER') {
    return { ...step, npcText: step.npcText };
  }

  return step ?? stay('Take your time—we’re listening.');
}
