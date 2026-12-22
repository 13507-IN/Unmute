import type { ChapterOverview, MissionDefinition } from '../types/game';

export const ECHO_CITY_CHAPTERS: ChapterOverview[] = [
  {
    chapterId: 1,
    missionId: 'the_safe_room',
    title: 'The Safe Room',
    settingName: 'Private Room',
    challenge: 'Expressing an idea',
    summary: 'Meet Echo, learn the controls in private, and share a hobby or greeting.',
    playable: false,
  },
  {
    chapterId: 2,
    missionId: 'the_stranger',
    title: 'The Stranger',
    settingName: 'Echo City Café',
    challenge: 'Initiating conversation',
    summary: 'Meet Mira and sketchbook artist Jules. Help them talk the café regulars into visiting tonight’s exhibition.',
    playable: true,
    sceneAsset: '/assets/cafe-arrival.webp',
  },
  {
    chapterId: 3,
    missionId: 'the_classroom',
    title: 'The Classroom',
    settingName: 'University Hall',
    challenge: 'Speaking to a group',
    summary: 'Explain an everyday idea to a professor and classmates and answer one follow-up.',
    playable: false,
  },
  {
    chapterId: 4,
    missionId: 'the_interview',
    title: 'The Interview',
    settingName: 'Exhibition Office',
    challenge: 'Thinking under pressure',
    summary: 'Sit a friendly practice interview with curator Rowan and programme lead Priya, share a teamwork story, and handle a surprise opening-night question.',
    playable: true,
    sceneAsset: '/assets/exhibition-office.webp',
  },
  {
    chapterId: 5,
    missionId: 'the_spotlight',
    title: 'The Spotlight',
    settingName: 'Echo City Auditorium',
    challenge: 'Public presentation',
    summary: 'Step onto the Open Stage with host Nadia, deliver a short pitch to Samira and Leo, and handle a live audience follow-up.',
    playable: true,
    sceneAsset: '/assets/auditorium-stage.webp',
  },
];

export const MISSIONS: Record<string, MissionDefinition> = {
  the_stranger: {
    id: 'the_stranger',
    chapterId: 2,
    title: 'The Stranger',
    subtitle: 'The Café',
    settingName: 'Echo City Café',
    sceneAsset: '/assets/cafe-arrival.webp',
    npcPortrait: '/assets/mira-counter.webp',
    initialState: 'ARRIVAL',
    openingLine: 'Hey! What brings you here today? Mind the wet ink on those exhibition flyers.',
    npcConfig: {
      name: 'Mira',
      role: 'Barista & local resident',
      persona:
        'Warm, friendly café barista in Echo City. Keeps replies concise (1–3 sentences), asks at most one natural follow-up question, and reveals clues about the student exhibition once the player greets her, asks about the exhibition, and responds to her follow-up.',
      voiceStyle: 'warm-friendly',
    },
    objectives: [
      {
        tag: 'GREETED',
        label: 'Say hello or introduce yourself to Mira',
        required: true,
      },
      {
        tag: 'ASKED_QUESTION',
        label: 'Ask Mira about the student exhibition',
        required: true,
      },
      {
        tag: 'RESPONDED',
        label: 'Answer Mira’s follow-up about your interest',
        required: true,
      },
      { tag: 'MET_JULES', label: 'Reply to Jules in your own style', required: true },
      { tag: 'INVITED_ROOM', label: 'Give the room a one-sentence invitation', required: true },
      { tag: 'ANSWERED_GUEST', label: 'Answer a listener or pass the question', required: true },
    ],
    allowedTransitions: {
      ARRIVAL: ['ASK', 'FOLLOW_UP', 'ARRIVAL'],
      INTRODUCE: ['ASK', 'FOLLOW_UP', 'INTRODUCE'],
      ASK: ['FOLLOW_UP', 'ASK'],
      FOLLOW_UP: ['MEET_JULES', 'FOLLOW_UP'],
      MEET_JULES: ['INVITATION', 'INVITATION_MIRA', 'MEET_JULES'],
      INVITATION: ['GUEST_QUESTION', 'INVITATION'],
      INVITATION_MIRA: ['GUEST_QUESTION_MIRA', 'INVITATION_MIRA'],
      GUEST_QUESTION: ['RESOLUTION', 'GUEST_QUESTION'],
      GUEST_QUESTION_MIRA: ['RESOLUTION_MIRA', 'GUEST_QUESTION_MIRA'],
      RESOLUTION_MIRA: ['RESOLUTION_MIRA'],
      RESOLUTION: ['RESOLUTION'],
    },
    completionRule: {
      requiredTags: ['GREETED', 'ASKED_QUESTION', 'RESPONDED', 'MET_JULES', 'INVITED_ROOM', 'ANSWERED_GUEST'],
      allowPassOnQuestion: false,
    },
    difficultyModifiers: {
      gentle: {
        showExamples: true,
        hintsOnDemand: true,
        timeLimitSec: null,
        description: 'Visible example phrases, unlimited time, and hints whenever you want.',
      },
      standard: {
        showExamples: false,
        hintsOnDemand: true,
        timeLimitSec: null,
        description: 'Natural follow-up conversation with hints available if you ask.',
      },
      challenge: {
        showExamples: false,
        hintsOnDemand: true,
        timeLimitSec: 45,
        description: 'Optional 45-second turn pacing for practising quicker replies—no penalties.',
      },
    },
    hints: [
      'Start with a simple greeting like: "Hi Mira! I’m visiting the city today."',
      'Ask about the event: "Do you know where the student exhibition is taking place?"',
      'Share any small interest: "I’d love to see creative projects or talk with other students."',
      'Try a joke, say hello, or say “Just here for the exhibition.”',
      'Address the room directly: “Come along tonight because…”',
      'Give one concrete detail, ask for a repeat, or say “pass”.',
    ],
    exampleValidAnswers: [
      'Hi Mira! Nice to meet you. I heard there is a student exhibition nearby—do you know where it is?',
      'Hello! Do you happen to know anything about Echo City’s student exhibition?',
      'I’m especially curious to see design and community projects, and meet people gently.',
    ],
    rubric:
      'Practise opening a conversation, asking a specific question, naming an interest, responding to a new person, inviting a small audience, and handling a follow-up or passing.',
    fallbackScript: {
      ARRIVAL: {
        npcText:
          'Nice to meet you! Feel free to take your time. Are you looking for a coffee, or did you hear about something happening around the city?',
        objectiveTags: ['GREETED'],
        proposedTransition: 'ASK',
        hint: 'Try asking Mira where the student exhibition is taking place.',
      },
      INTRODUCE: {
        npcText:
          'Glad you stopped by! A lot of students have been passing through today—are you trying to find a specific event?',
        objectiveTags: ['GREETED'],
        proposedTransition: 'ASK',
      },
      ASK: {
        npcText:
          'Oh, the student exhibition! Yes, I know the spot—the organisers actually left flyers here this morning. What kind of projects or ideas are you hoping to see there?',
        objectiveTags: ['ASKED_QUESTION'],
        proposedTransition: 'FOLLOW_UP',
        hint: 'Tell Mira one thing you are curious to see or share.',
      },
      FOLLOW_UP: {
        npcText: 'I’m Jules, the one who drew that flyer. I was going to draw the view, but the company just got more interesting. Mind if I join you?',
        objectiveTags: ['RESPONDED'], proposedTransition: 'MEET_JULES',
      },
      MEET_JULES: {
        npcText: 'Pull up a chair. Two regulars are deciding where to go tonight. How would you invite them along?',
        objectiveTags: ['MET_JULES'], proposedTransition: 'INVITATION',
      },
      INVITATION: {
        npcText: 'You’ve got their attention. What would you show a first-time visitor first?',
        objectiveTags: ['INVITED_ROOM'], proposedTransition: 'GUEST_QUESTION',
      },
      INVITATION_MIRA: {
        npcText: 'The table by the window is listening. What should they look for first?',
        objectiveTags: ['INVITED_ROOM'], proposedTransition: 'GUEST_QUESTION_MIRA',
      },
      GUEST_QUESTION: {
        npcText: 'I’ll pin the flyer up. See you across the canal at the Echo City Auditorium!',
        objectiveTags: ['ANSWERED_GUEST'], proposedTransition: 'RESOLUTION', completed: true,
      },
      GUEST_QUESTION_MIRA: {
        npcText: 'I’ll put a map by the till. Across the canal, Echo City Auditorium. Thanks for introducing the evening!',
        objectiveTags: ['ANSWERED_GUEST'], proposedTransition: 'RESOLUTION_MIRA', completed: true,
      },
    },
  },

  the_interview: {
    id: 'the_interview',
    chapterId: 4,
    title: 'The Interview',
    subtitle: 'The Exhibition Office',
    settingName: 'Echo City Exhibition Office',
    sceneAsset: '/assets/exhibition-office.webp',
    npcPortrait: '/assets/npc-rowan.svg',
    initialState: 'LOBBY',
    openingLine:
      'You must be here for the exhibition crew chat. I’m Rowan, the curator. Priya will join us in a moment—how was your walk over?',
    briefingLine:
      'Two nights before the Echo City exhibition, the crew needs an extra pair of hands. This is a fictional practice interview with curator Rowan and programme lead Priya—there are no wrong answers.',
    topicPrompt: 'Pick the part of the exhibition you’d most like to talk about:',
    startLabel: 'Enter the Office',
    speakerByState: {
      LOBBY: 'Rowan',
      INTRO: 'Rowan',
      STRENGTH: 'Rowan',
      STORY: 'Priya',
      PANEL_QUESTION: 'Priya',
      OFFER: 'Rowan',
    },
    portraitBySpeaker: {
      Rowan: '/assets/npc-rowan.svg',
      Priya: '/assets/npc-priya.svg',
    },
    npcConfig: {
      name: 'Rowan & Priya',
      role: 'Exhibition curator and programme lead',
      persona:
        'Rowan Vale is the warm, precise curator of the Echo City exhibition. Priya Nair is the practical, encouraging programme lead who runs the panel follow-up. They keep replies to 1–3 sentences, ask one question at a time, accept real or imagined examples, and never judge the player. This is a fictional practice interview, not a real hiring evaluation.',
      voiceStyle: 'warm-professional',
    },
    objectives: [
      {
        tag: 'CHECKED_IN',
        label: 'Check in and greet Rowan at the exhibition office',
        required: true,
      },
      {
        tag: 'INTRODUCED_SELF',
        label: 'Introduce yourself and what brings you in',
        required: true,
      },
      {
        tag: 'SHARED_STRENGTH',
        label: 'Name a strength or exhibition role you’d enjoy',
        required: true,
      },
      {
        tag: 'SHARED_STORY',
        label: 'Share a short teamwork example (situation, action, result)',
        required: true,
      },
      {
        tag: 'HANDLED_PANEL_QUESTION',
        label: 'Answer Priya’s opening-night question (or ask to clarify / pass)',
        required: true,
      },
    ],
    allowedTransitions: {
      LOBBY: ['INTRO', 'LOBBY'],
      INTRO: ['STRENGTH', 'INTRO'],
      STRENGTH: ['STORY', 'STRENGTH'],
      STORY: ['PANEL_QUESTION', 'STORY'],
      PANEL_QUESTION: ['OFFER', 'PANEL_QUESTION'],
      OFFER: ['OFFER'],
    },
    completionRule: {
      requiredTags: [
        'CHECKED_IN',
        'INTRODUCED_SELF',
        'SHARED_STRENGTH',
        'SHARED_STORY',
        'HANDLED_PANEL_QUESTION',
      ],
      allowPassOnQuestion: true,
    },
    difficultyModifiers: {
      gentle: {
        showExamples: true,
        hintsOnDemand: true,
        timeLimitSec: null,
        description:
          'Visible example phrases, a 3-part story outline, unlimited time, and hints whenever you want.',
      },
      standard: {
        showExamples: false,
        hintsOnDemand: true,
        timeLimitSec: null,
        description: 'A natural two-person panel chat with hints available if you ask.',
      },
      challenge: {
        showExamples: false,
        hintsOnDemand: true,
        timeLimitSec: 60,
        description:
          'Optional 60-second pacing for a quicker panel answer—no penalties, and passing is always allowed.',
      },
    },
    topicOptions: [
      'Welcoming visitors at the entrance',
      'Helping artists set up their stalls',
      'Spreading the word around campus',
      'Keeping the schedule on track backstage',
    ],
    outlinePrompts: [
      {
        key: 'situation',
        label: '1. Situation',
        tip: 'Where were you, and who were you working with?',
      },
      { key: 'action', label: '2. Action', tip: 'What did you do or suggest?' },
      { key: 'result', label: '3. Result', tip: 'How did it turn out?' },
      { key: 'closing', label: '4. Takeaway', tip: 'One thing you learned or would do again.' },
    ],
    hints: [
      'Start with a simple check-in: “Hi Rowan, I’m here for the exhibition crew chat.”',
      'Introduce yourself in one or two sentences: your name, something you enjoy, and why the exhibition caught your eye.',
      'Pick one strength and connect it to the exhibition: welcoming people, helping artists, or spreading the word.',
      'For the teamwork story, try: “When we were planning… I suggested… and in the end…”',
      'On Priya’s question, answer with one first step, ask her to repeat it, or say “I’ll pass on that one.”',
    ],
    exampleValidAnswers: [
      'Hi Rowan, I’m here for the exhibition crew chat. I’m Alex—I enjoy organising small events with friends, and I’d love to see how a show comes together.',
      'I think I’d enjoy welcoming visitors at the entrance because I like helping people feel at home and pointing them toward what to see first.',
      'When our class planned a charity stall, we disagreed about the layout, so I suggested splitting the tasks and asking each person what they enjoyed. In the end we set up faster and more people stopped by.',
      'On opening night I’d check the visitor at the ramp first, because they need help right now, then ask Priya to cover the queue while someone calls the late volunteer.',
    ],
    rubric:
      'Player checks in with Rowan, introduces themselves, names a strength or exhibition interest, shares a short teamwork example (real or imagined), and handles one panel follow-up—asking to repeat, clarify, or respectfully passing all count. This is a fictional practice scenario, not a real employment assessment.',
    fallbackScript: {
      LOBBY: {
        npcText:
          'Lovely to meet you. I’m Rowan, and this is the exhibition office. Priya, our programme lead, will join us in a moment. Before she does, tell me a little about yourself—your name, something you enjoy, and what made you stop by.',
        objectiveTags: ['CHECKED_IN'],
        proposedTransition: 'INTRO',
        hint: 'Try: “Hi Rowan, I’m here for the exhibition crew chat.”',
      },
      INTRO: {
        npcText:
          'Thanks for sharing that. The crew is small, so everyone lends a hand somewhere different. Which part of putting the exhibition together would you enjoy most—welcoming visitors, helping artists set up, spreading the word, or keeping the backstage schedule on track?',
        objectiveTags: ['INTRODUCED_SELF'],
        proposedTransition: 'STRENGTH',
        hint: 'Name one thing you enjoy doing and link it to the exhibition.',
      },
      STRENGTH: {
        npcText:
          'Priya looks up from her notes: “I’ll take this one. Tell us about a time you worked on something with other people—at school, online, or even a small plan with friends. What was the situation, what did you do, and how did it turn out?”',
        objectiveTags: ['SHARED_STRENGTH'],
        proposedTransition: 'STORY',
        hint: 'Pick one strength and say why it fits exhibition week.',
      },
      STORY: {
        npcText:
          'Priya nods: “Thanks—that gives us a clear picture of how you work with people. One last question: on opening night the café queue is long, a volunteer hasn’t arrived, and a visitor needs the ramp entrance. What would you do first?”',
        objectiveTags: ['SHARED_STORY'],
        proposedTransition: 'PANEL_QUESTION',
        hint: 'Use Situation → Action → Result: “When we were… I suggested… and in the end…”',
      },
      PANEL_QUESTION: {
        npcText:
          'Priya nods: “That’s a clear first move—we can work with that.” Rowan closes the folder: “That’s everything we needed. Welcome to the exhibition crew; Priya will send the first shift details.”',
        objectiveTags: ['HANDLED_PANEL_QUESTION'],
        proposedTransition: 'OFFER',
        hint: 'Share one first step, ask Priya to repeat, or say “I’ll pass”.',
        completed: true,
      },
      OFFER: {
        npcText:
          'Rowan smiles: “Thanks again for coming in. Priya will send the first shift details, and welcome to the exhibition crew.”',
        objectiveTags: ['HANDLED_PANEL_QUESTION'],
        proposedTransition: 'OFFER',
        completed: true,
      },
    },
  },

  the_spotlight: {
    id: 'the_spotlight',
    chapterId: 5,
    title: 'The Spotlight',
    subtitle: 'The Auditorium',
    settingName: 'Echo City Auditorium',
    sceneAsset: '/assets/auditorium-stage.webp',
    npcPortrait: '/assets/npc-nadia.svg',
    initialState: 'SETUP',
    openingLine:
      'Welcome to Open Stage Night at the Echo City Auditorium! I’m Nadia, your host. When you’re ready, step up to the mic, tell us your topic, and share one thought you care about.',
    briefingLine:
      'Open Stage Night is about to begin. Host Nadia waves you toward the mic while student reporter Samira and organiser Leo listen from the front row. Pick a topic, take a breath, and share a short pitch whenever you’re ready.',
    topicPrompt: 'Pick a topic you care about:',
    startLabel: 'Step Into the Spotlight',
    speakerByState: {
      SETUP: 'Nadia',
      PITCH: 'Samira',
      Q_AND_A: 'Samira & Leo',
      CLOSING: 'Nadia',
    },
    portraitBySpeaker: {
      Nadia: '/assets/npc-nadia.svg',
      Samira: '/assets/npc-samira.svg',
      Leo: '/assets/npc-leo.svg',
      'Samira & Leo': '/assets/npc-audience.jpg',
    },
    npcConfig: {
      name: 'Nadia, Samira & Leo',
      role: 'Open Stage host, student reporter, and event organiser',
      persona:
        'Nadia is the warm host of Open Stage Night. Samira is a curious student reporter with a notebook, and Leo is a calm event organiser. They listen respectfully, ask at most one clear follow-up question, happily repeat or clarify if asked, and accept "pass" gracefully without judgment. Polished English is never required.',
      voiceStyle: 'supportive-curious',
    },
    objectives: [
      {
        tag: 'TOPIC_SHARED',
        label: 'Introduce your chosen topic or idea',
        required: true,
      },
      {
        tag: 'PITCH_DELIVERED',
        label: 'Share a short pitch (example, reason, or takeaway)',
        required: true,
      },
      {
        tag: 'FOLLOWUP_HANDLED',
        label: 'Respond to an audience question (or ask to clarify / pass)',
        required: true,
      },
    ],
    allowedTransitions: {
      SETUP: ['PITCH', 'Q_AND_A', 'SETUP'],
      PITCH: ['Q_AND_A', 'CLOSING', 'PITCH'],
      Q_AND_A: ['CLOSING', 'Q_AND_A'],
      CLOSING: ['CLOSING'],
    },
    completionRule: {
      requiredTags: ['TOPIC_SHARED', 'PITCH_DELIVERED', 'FOLLOWUP_HANDLED'],
      allowPassOnQuestion: true,
    },
    difficultyModifiers: {
      gentle: {
        showExamples: true,
        hintsOnDemand: true,
        timeLimitSec: null,
        audienceSize: 8,
        description: 'Small friendly room, visible 4-part outline, unlimited time.',
      },
      standard: {
        showExamples: false,
        hintsOnDemand: true,
        timeLimitSec: null,
        audienceSize: 20,
        description: 'Medium audience, one thoughtful follow-up question, optional outline.',
      },
      challenge: {
        showExamples: false,
        hintsOnDemand: true,
        timeLimitSec: 60,
        audienceSize: 45,
        description: 'Full auditorium, varied follow-up, optional 60-second response pacing.',
      },
    },
    topicOptions: [
      'Why small steps help people speak up',
      'A hobby or skill I wish everyone tried',
      'One everyday technology that helps students',
      'Why teamwork works best when quiet voices are heard',
    ],
    outlinePrompts: [
      { key: 'problem', label: '1. Problem', tip: 'What everyday situation or question are you talking about?' },
      { key: 'idea', label: '2. Idea', tip: 'What is your main point or suggestion?' },
      { key: 'example', label: '3. Example', tip: 'Share one brief real or imagined example.' },
      { key: 'conclusion', label: '4. Conclusion', tip: 'One sentence wrapping up why it matters.' },
    ],
    hints: [
      'Start simply: “Hi everyone, I’m here to share a quick thought about…”',
      'Even 2–3 sentences counts! Mention what the idea is, one example or reason, and why it matters to you.',
      'In Q&A, you can answer briefly, say “Could you repeat that?”, or even say “I’ll pass on that one for now.”',
    ],
    exampleValidAnswers: [
      'Hi everyone! Today I’m sharing why small practice steps help quiet students speak up. Even one short question in a safe space makes the next moment easier.',
      'For example, when someone tries a 30-second rehearsal first, they don’t have to improvise everything at once. Thanks for listening!',
      'That’s a great question—I think starting with small groups makes a big difference. Thank you!',
    ],
    rubric:
      'Player steps onto the Open Stage, introduces a topic, delivers an attempted short pitch in their own words (polished English is NOT required), and responds to at least one audience follow-up—including asking to repeat, clarify, or respectfully passing.',
    fallbackScript: {
      SETUP: {
        npcText:
          'Samira looks up from her notebook: “I like that start. Tell us a little more—why does this idea matter to you?”',
        objectiveTags: ['TOPIC_SHARED'],
        proposedTransition: 'PITCH',
        hint: 'Add one example or reason, then wrap up your short pitch.',
      },
      PITCH: {
        npcText:
          'Samira raises her hand: “Thank you for sharing that! What do you think is the very first step someone could try?” (You can answer, ask her to repeat, or say “pass”.)',
        objectiveTags: ['TOPIC_SHARED', 'PITCH_DELIVERED'],
        proposedTransition: 'Q_AND_A',
        hint: 'Share one small practical step, ask Samira to repeat/clarify, or say “pass”.',
      },
      Q_AND_A: {
        npcText:
          'Leo nods and smiles: “That’s a clear answer—thank you.” Nadia steps forward and leads the applause: “What a way to close Open Stage Night! Thank you for sharing your voice in Echo City.”',
        objectiveTags: ['FOLLOWUP_HANDLED'],
        proposedTransition: 'CLOSING',
        completed: true,
      },
      CLOSING: {
        npcText:
          'Warm applause fills the auditorium. Nadia grins: “Thank you for sharing your voice in Echo City!”',
        objectiveTags: ['FOLLOWUP_HANDLED'],
        proposedTransition: 'CLOSING',
        completed: true,
      },
    },
  },
};
