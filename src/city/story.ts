import { extraBeats, type Beat } from './challenges';
import { MISSIONS } from '../data/missions';
import type { MissionDefinition } from '../types/game';

export const residents = {
  Jules: 'Art student',
  Mira: 'Café owner',
  Leo: 'Club organiser',
  Samira: 'Student reporter',
  Nadia: 'Channel producer',
  Priya: 'Local sponsor',
  Rowan: 'Council chair',
};
export type Resident = keyof typeof residents;
export const places = ['Campus', 'Café', 'Studio', 'City Hall'] as const;
export type Place = (typeof places)[number];
export const roles = [
  'New Student',
  'Regular Student',
  'Connector',
  'Club Founder',
  'Community Leader',
  'Creator',
  'Influencer',
  'Brand Partner',
  'City Hero',
  'Mayor',
];
export const mayor = roles.length - 1;

export interface Progress {
  chapter: number;
  bonds: Partial<Record<Resident, number>>;
  members: number;
  followers: number;
  badges: string[];
  focus?: 'art' | 'music';
  started?: boolean;
  first?: 'basic' | 'bonus'; // Legacy two-turn saves
  turns?: ('basic' | 'bonus')[];
  history: string[];
}
export function newJourney(): Progress {
  return { chapter: 0, bonds: {}, members: 0, followers: 0, badges: [], history: [] };
}

export function playedTurns(progress: Progress) {
  return progress.turns ?? (progress.first ? [progress.first] : []);
}

interface Story {
  title: string;
  task: string;
  place: Place;
  npc: Resident;
  opening: string;
  beats: Beat[];
  reply: string;
  result: string;
  members: number;
  followers: number;
}

const ask = /\?|\b(what|which|where|why|how|tell me|when|who|do you|can you|would you|could you)\b/i;
const include =
  /\b(join|meet|invite|together|come|welcome|bring|attend|host|visit|let['’]?s|gather|open to|everyone)\b/i;
const plan =
  /\b(today|tonight|tomorrow|morning|evening|noon|monday|tuesday|wednesday|thursday|friday|saturday|sunday|weekend|week|daily|weekly|monthly|after class|after school|lunchtime|lunch|every|by \d|\d+\s*(am|pm))\b/i;
const credit =
  /\b(credit|mention|name|tag|thank|thanks|recognize|recognise|acknowledge|shout.?out|feature|spotlight|introduce|attribut\w*)\b/i;
const access =
  /\b(free|accessible|ramp|caption\w*|translate\w*|translations?|subtitles?|everyone|all ages|no cost|no charge|quiet|online|seats?|wheelchair\w*|record\w*|stream\w*|borrow)\b/i;

function openingStory(progress: Progress): Story {
  const club = progress.focus === 'music' ? 'music' : 'art';
  const project = club === 'music' ? 'open mic' : 'sketch night';
  const stories: Story[] = [
    {
      title: 'First day on campus',
      place: 'Campus',
      npc: 'Jules',
      task: 'Meet Jules by the clock tower and find a shared interest.',
      opening: 'Hey! I’m Jules. I keep getting lost on this campus. Are you new here too?',
      beats: [
        {
          goal: 'Greet Jules or introduce yourself',
          example: 'Hi Jules! I’m new here too.',
          match:
            /\b(hi|hello|hey|yo|howdy|morning|afternoon|greetings|hiya|sup|yes|yeah|new|student|meet you|my name|i am|i['’]?m|jules)\b/i,
        },
        {
          goal: 'Choose art or music for your club',
          example: 'I like art. What do you draw?',
          match:
            /\b(art\w*|draw\w*|sketch\w*|paint\w*|photos?|music\w*|guitar|sing\w*|songs?|piano|band|jazz|concert\w*)\b/i,
        },
      ],
      reply:
        'Two new faces, then! I sketch between classes and play guitar. Which are you more into, art or music?',
      result: 'Let’s make this our usual spot. I’ll introduce you to Mira across the square!',
      members: 0,
      followers: 0,
    },
    {
      title: 'A table for two',
      place: 'Café',
      npc: 'Mira',
      task: 'Ask Mira about a meeting spot and invite a classmate.',
      opening: 'Jules told me you’re into ' + club + '. You’re looking for a place to meet, right?',
      beats: [
        { goal: 'Ask about the café', example: 'Where could we meet after class?', match: ask },
        {
          goal: 'Invite others to meet here',
          example: 'Come join us here after class tomorrow!',
          match: include,
        },
      ],
      reply:
        'The window table is free after class. Leo’s right over there. What would you say to invite him?',
      result: 'Leo pulled up a chair. Now you’ve got a table of regulars and a place to start.',
      members: 3,
      followers: 0,
    },
    {
      title: 'Start a club',
      place: 'Campus',
      npc: 'Leo',
      task: 'Pitch ' + (club === 'art' ? 'an art' : 'a music') + ' club and agree on a first meeting.',
      opening: 'Mira saved us a table! What could we do as a group that we can’t do alone?',
      beats: [
        {
          goal: 'Pitch a group activity',
          example: 'Let’s run a weekly ' + project + ' together.',
          match:
            /\b(club|group|share|run|start|workshop|create|jam|sketch|art|music|draw|play|meet|gather|perform|practice|practise|host|show|together)\b/i,
        },
        { goal: 'Suggest a time to meet', example: 'How about Friday after class?', match: plan },
      ],
      reply: 'I can put our ' + club + ' club on the campus board. When should I tell people to come?',
      result:
        'The sign-up sheet filled up! We’re officially the Echo ' +
        (club === 'music' ? 'Music' : 'Art') +
        ' Club.',
      members: 12,
      followers: 0,
    },
    {
      title: 'Beyond campus',
      place: 'Café',
      npc: 'Jules',
      task: 'Turn your club into a neighborhood community.',
      opening:
        'Remember our first day? Now we’re filling the café. How do we welcome people outside campus?',
      beats: [
        {
          goal: 'Invite the neighborhood',
          example: 'Everyone is welcome at our ' + project + '!',
          match: include,
        },
        {
          goal: 'Make it easier to take part',
          example: 'We’ll keep it free and stream it online.',
          match: access,
        },
      ],
      reply: 'Two neighbors asked about the cost and one can’t leave home. How can we include them?',
      result:
        'Families from across the canal signed up. Our little club is a neighborhood community now.',
      members: 65,
      followers: 0,
    },
    {
      title: 'Your first channel',
      place: 'Studio',
      npc: 'Samira',
      task: 'Launch a YouTube channel with your community.',
      opening:
        'The neighborhood wants to see our ' + project + '. What should our first YouTube video show?',
      beats: [
        {
          goal: 'Propose a video topic',
          example: 'Let’s film a tour of our ' + project + '.',
          match:
            /\b(film|show|video|tour|behind|interview|tutorial|club|art|music|sketch|mic|story|stories|record|vlog|share|community|introduce)\b/i,
        },
        {
          goal: 'Ask before recording',
          example: 'Would you like to be in our video? No pressure.',
          match:
            /\b(permission|consent|may i|can (i|we)|could (i|we)|would you|is it (okay|ok|fine)|are you|do you|opt in|ask first)\b/i,
        },
      ],
      reply: 'Jules is setting up. What would you say to check that she wants to be on camera?',
      result:
        'Jules opted in. Our first video is live on Echo City Stories, and the first subscribers just arrived!',
      members: 30,
      followers: 150,
    },
    {
      title: 'Pass the mic',
      place: 'Studio',
      npc: 'Nadia',
      task: 'Use viewer feedback to grow your audience.',
      opening: 'People keep sharing your channel. What could we ask viewers to find out what they need?',
      beats: [
        { goal: 'Ask viewers for ideas', example: 'What would you like us to cover next?', match: ask },
        {
          goal: 'Give a contributor credit',
          example: 'Thanks to Leo for the beginner lesson idea!',
          match: credit,
        },
      ],
      reply: 'Leo suggested lessons for beginners. How would you give him credit in the next episode?',
      result:
        'Viewers started their own clubs using our lesson. Your channel is reaching other districts!',
      members: 170,
      followers: 2500,
    },
    {
      title: 'An honest partnership',
      place: 'Studio',
      npc: 'Priya',
      task: 'Negotiate your first brand collaboration in public.',
      opening:
        'I’m with Harbor Supply. We’d like to sponsor an episode. What should we provide for your community?',
      beats: [
        {
          goal: 'Request something for the group',
          example: 'Could you offer free supplies for beginners?',
          match:
            /\b(suppl\w*|free|equipment|space|gear|fund\w*|support|discount\w*|materials?|kits?|tickets?|tools?|money|donat\w*|scholarships?|instruments?)\b/i,
        },
        {
          goal: 'Disclose the sponsorship to viewers',
          example: 'Harbor Supply sponsored this episode.',
          match: /\b(sponsor\w*|paid|partner\w*|ad|advert\w*|gifted|provided by|funded by|collab\w*)\b/i,
        },
      ],
      reply: 'We can do that. What will you tell viewers about our agreement before the video starts?',
      result: 'The partnership is public. Our first delivery just arrived at the café!',
      members: 230,
      followers: 5200,
    },
    {
      title: 'Rally the city',
      place: 'Café',
      npc: 'Mira',
      task: 'Organize a fundraiser to save the community hall.',
      opening: 'The old hall needs a new roof. Could your channel bring people together to help?',
      beats: [
        {
          goal: 'Call for volunteers or donations',
          example: 'Join our fundraiser this weekend to fix the roof!',
          match:
            /\b(join|come|help|fundrais\w*|donat\w*|volunteer\w*|raise|contribut\w*|event|benefit|charity|rebuild)\b/i,
        },
        {
          goal: 'Tell donors how to track the funds',
          example: 'We’ll publish receipts every week.',
          match:
            /\b(receipts?|report\w*|publish\w*|post|share|track\w*|budget|ledger|public|update\w*|show|list|online|transparen\w*)\b/i,
        },
      ],
      reply: 'People are signing up! How will everyone know where the money goes?',
      result:
        'The hall is open again. The neighborhood named you City Hero and nominated you for mayor!',
      members: 700,
      followers: 12500,
    },
    {
      title: 'The people’s vote',
      place: 'City Hall',
      npc: 'Rowan',
      task: 'Listen to residents and make a promise at the debate.',
      opening:
        'All four districts are listening. Before you make a campaign promise, what would you ask them?',
      beats: [
        {
          goal: 'Ask residents about their priorities',
          example: 'What would make our city more welcoming?',
          match: ask,
        },
        {
          goal: 'Promise an accessible event',
          example: 'I’ll hold a free town hall every month.',
          match: access,
        },
      ],
      reply:
        'The same request keeps coming up. Events cost too much and some people can’t get in. What will you change?',
      result: 'The votes are in. You’re the mayor of Echo City! Your first resident is already waiting.',
      members: 1600,
      followers: 40000,
    },
  ];
  if (progress.chapter < mayor) return stories[progress.chapter];

  const round = progress.chapter - mayor;
  const names = Object.keys(residents) as Resident[];
  const events = [
    'street festival',
    'river cleanup',
    'student showcase',
    'night market',
    'garden swap',
    'book drive',
    'music fair',
    'food drive',
    'makers’ fair',
  ];
  const event = events[round % events.length];
  const issues = [
    ['Some people can’t afford tickets. How could they participate?', stories[3].beats[1]],
    ['We need more hands. How would you invite volunteers?', stories[1].beats[1]],
    ['Last time the crew went unnoticed. How will you recognize them?', stories[5].beats[1]],
    ['Residents want a date for the planning meeting. When can you meet?', stories[2].beats[1]],
    ['People want to see what we spend. How will you share that?', stories[7].beats[1]],
  ] as const satisfies readonly (readonly [string, Beat])[];
  const [reply, beat] = issues[round % issues.length];
  return {
    title: 'The ' + event,
    task: 'Hear a resident’s request and agree on a plan for the ' + event + '.',
    place: places[round % places.length],
    npc: names[(round + 3) % names.length],
    opening: 'Mayor, we’re planning a ' + event + '. What would you like to know before we start?',
    beats: [
      { goal: 'Ask what the organizers need', example: 'What do you need from the city?', match: ask },
      beat,
    ],
    reply,
    result: 'We have a plan for the ' + event + '! I’ll share it with the organizing team.',
    members: 35,
    followers: 180,
  };
}

export function storyAt(progress: Progress) {
  const story = openingStory(progress);
  const beats = [...story.beats, ...extraBeats(progress.chapter, mayor)];
  const prompts = [story.opening, story.reply, ...beats.slice(2).map((beat) => beat.prompt!)];
  return { ...story, beats, prompts };
}

export function stateFor(index: number) {
  return index === 0 ? 'OPEN' : index === 1 ? 'FOLLOW_UP' : 'CHALLENGE_' + (index - 1);
}

export function cityMission(progress: Progress): MissionDefinition {
  const story = storyAt(progress);
  const tags = story.beats.map((_, i) =>
    i === 0 ? 'OPENED' : i === 1 ? 'RESPONDED' : 'SOLVED_' + (i - 1),
  );
  const fallbackScript: MissionDefinition['fallbackScript'] = {};
  const allowedTransitions: MissionDefinition['allowedTransitions'] = { RESOLUTION: ['RESOLUTION'] };
  story.beats.forEach((_, i) => {
    const state = stateFor(i);
    const completed = i === story.beats.length - 1;
    const next = completed ? 'RESOLUTION' : stateFor(i + 1);
    allowedTransitions[state] = [state, next];
    fallbackScript[state] = {
      npcText: story.prompts[i + 1] ?? story.result,
      objectiveTags: [tags[i]],
      proposedTransition: next,
      completed,
    };
  });
  return {
    id: 'city_' + progress.chapter,
    chapterId: progress.chapter + 1,
    title: story.title,
    subtitle: story.task,
    settingName: story.place,
    sceneAsset: '/assets/echo-city-map.jpg',
    npcPortrait: portrait(story.npc),
    npcConfig: {
      name: story.npc,
      role: residents[story.npc],
      persona:
        'You are ' +
        story.npc +
        ', a ' +
        residents[story.npc] +
        ' in fictional Echo City. ' +
        'You are talking to the ' +
        roles[Math.min(progress.chapter, mayor)] +
        '. Keep the same story outcome and follow-up question. ' +
        'Do not assess the player or discuss scores, XP, or rewards. Your opening was: ' +
        story.opening,
    },
    initialState: 'OPEN',
    openingLine: story.opening,
    objectives: story.beats.map((beat, i) => ({ label: beat.goal, tag: tags[i], required: true })),
    allowedTransitions,
    completionRule: { requiredTags: tags },
    difficultyModifiers: MISSIONS.the_stranger.difficultyModifiers,
    hints: story.beats.map((b) => b.goal),
    exampleValidAnswers: story.beats.map((b) => b.example),
    rubric: story.task,
    fallbackScript,
  };
}

export function portrait(name: Resident) {
  return (
    '/assets/' +
    (name === 'Mira' || name === 'Jules'
      ? name.toLowerCase() + '-counter.webp'
      : 'npc-' + name.toLowerCase() + '.svg')
  );
}
