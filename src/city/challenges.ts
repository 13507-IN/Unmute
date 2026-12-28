export interface Beat {
  goal: string;
  example: string;
  match: RegExp;
  prompt?: string;
  hint?: string;
  requirements?: [string, RegExp][];
}

const when: [string, RegExp] = [
  'Set a time',
  /\b(today|tonight|tomorrow|morning|evening|noon|mon(day)?|tue(sday)?|wed(nesday)?|thu(rsday)?|fri(day)?|sat(urday)?|sun(day)?|weekend|week|month|daily|weekly|monthly|after class|before (the )?event|every (day|night)|next (day|year)|by \d|\d+\s*(am|pm))\b/i,
];
const why: [string, RegExp] = [
  'Explain why',
  /\b(because|so|that way|this (means|lets|allows|helps)|in order to|since|to (help|make|give|keep|avoid|ensure|reach|save|reduce|protect|cover|prevent|support))\s+[\w’'-]+/i,
];
const owner: [string, RegExp] = [
  'Name who is responsible',
  /\b(i|we|council|volunteers?|team|staff|crew|committee|organizers?|organisers?|office|jules|leo|mira|samira|nadia|priya|rowan)\b/i,
];
const channel: [string, RegExp] = [
  'Choose how to reach people',
  /\b(post\w*|web\w*|site|online|channel|email\w*|newsletter|text|message\w*|call\w*|phone|notices?|board|radio|social media|flyers?|leaflets?|announce\w*|video\w*|meeting|town hall|forum|report\w*|publish\w*|stream\w*|group chat)\b/i,
];

function challenge(
  prompt: string,
  goal: string,
  hint: string,
  example: string,
  ...requirements: [string, RegExp][]
): Beat {
  return { prompt, goal, hint, example, match: requirements[0][1], requirements };
}

const privacy = challenge(
  'One member wants to join but stay off camera. How can they still be part of the video?',
  'Protect their privacy and offer another role',
  'Keep their face off camera. What could they do with the script, sound or editing?',
  'We can keep them off camera and ask them to edit the footage.',
  [
    'Keep their identity private',
    /\b(off[- ]?(camera|screen)|behind (the )?camera|without (showing|filming|recording)|anonymous\w*|anon|private|blur\w*|hide|no (faces?|video|filming|recording)|avoid (showing|filming)|not (show|film|record)|won['’]?t (show|film|record)|leave .*out of (the )?shot)\b/i,
  ],
  [
    'Suggest a role',
    /\b(edit\w*|script\w*|audio|voice\w*|sound|narrat\w*|film (us|the|our)|record (us|the|our)|camera operator|direct\w*|writ\w*|music|storyboard\w*|captions?|design\w*|lighting|interview\w*|produc\w*|artwork)\b/i,
  ],
);
const access = challenge(
  'Some viewers can’t hear the instructions. Others have slow internet. How can both groups follow along?',
  'Cover hearing access and low bandwidth',
  'Pair a readable alternative with something small enough to download.',
  'We’ll add captions and share a low-data PDF for slower connections.',
  [
    'Offer a readable alternative',
    /\b(captions?|subtitles?|transcript\w*|text|written|sign language|illustrat\w*)\b/i,
  ],
  [
    'Offer a low-data option',
    /\b(low[- ]?(data|res\w*|bandwidth|quality)|smaller|small|compressed|compress|download\w*|offline|pdf|print\w*|email|audio.only|lightweight|short clips?|240p|360p)\b/i,
  ],
);
const independence = challenge(
  'The sponsor wants to approve every review. What boundary would you set, and why?',
  'Keep editorial independence and explain its value',
  'Tell the sponsor who gets the final say. Give a reason viewers would care about.',
  'We keep final say because viewers rely on honest reviews.',
  [
    'Keep control of reviews',
    /\b(final (say|cut|word|decision|approval)|independen\w*|editorial control|our (choice|decision)|we decide|no (veto|approval|control)|decline|refuse|can['’]?t (approve|control)|won['’]?t (allow|accept|give)|without approval|honest reviews?)\b/i,
  ],
  why,
);
const funding = challenge(
  'Half the donations we expected haven’t arrived. How will you protect the roof project without charging families?',
  'Find another source of help and protect free access',
  'Look for materials, donated time or a second funding source. Keep the door open to families.',
  'I’ll ask for donated materials and keep the hall free for families.',
  [
    'Find additional support',
    /\b(donat\w*|sponsor\w*|volunteer\w*|grant\w*|fundrais\w*|crowdfund\w*|discount\w*|partner\w*|business\w*|reus\w*|recycl\w*|auction\w*|borrow\w*)\b/i,
  ],
  [
    'Keep access free',
    /\b(free|no (charge|cost|fee\w*)|without (fees|charging|cost)|won['’]?t charge|not charge|cost nothing|nothing to pay)\b/i,
  ],
);
const budget = challenge(
  'There’s only enough money for one priority. Do we fund transport or repair the venue first? Who benefits?',
  'Choose one investment and justify it',
  'Pick one option. Explain what becomes possible for residents.',
  'I’d fund transport first because students across the canal need a way to get here.',
  [
    'Choose transport or repairs',
    /\b(transport\w*|buses|bus|rides?|shuttle\w*|transit|repairs?|fix\w*|renovat\w*|rebuild\w*|maintenance|roof)\b/i,
  ],
  [
    'Identify who benefits',
    /\b(famil\w*|everyone|people|residents?|visitors?|neighbors?|neighbours?|seniors?|students?|children|kids|commuters?|workers?|locals?|community|guests?|volunteers?|attendees?|parents?|elderly|wheelchair users?)\b/i,
  ],
  why,
);
const backup = challenge(
  'People who work nights still can’t attend. What’s your alternative and how will you tell them?',
  'Offer a second way to participate and share it',
  'Consider a different time or a remote option. Pick a way to spread the word.',
  'We’ll host a morning session and post the invitation on the notice board.',
  [
    'Offer another option',
    /\b(morning|afternoon|noon|weekend|daytime|lunch\w*|record\w*|remote|online|survey\w*|second|another|extra|alternative|replay\w*|virtual|reschedul\w*)\b/i,
  ],
  channel,
);
const outreach = challenge(
  'The venue just changed. Where should everyone meet instead, and how will you tell them in time?',
  'Coordinate the change of venue',
  'Pick another city landmark, a way to contact guests and a time.',
  'I’ll email guests tonight with directions to the campus.',
  [
    'Name a new meeting place',
    /\b(campus|riverside|studio|city hall|park|hall|library|square|plaza|school|auditorium|fountain|canal|bridge|community center|community centre)\b|caf[eé]/i,
  ],
  channel,
  when,
);
const report = challenge(
  'I need something residents can check later. Who will share the results, when, and where?',
  'Commit to a public update',
  'Choose a person, a time and a place to publish the outcome.',
  'I’ll publish the results on our website on Friday.',
  owner,
  when,
  channel,
);
const verify = challenge(
  'How would you know the plan worked? Give me a measurable target and a deadline.',
  'Define a result that residents can verify',
  'Think about responses, donations or volunteers. Set a number and a day to check it.',
  'We’ll collect 30 responses from residents by Friday.',
  [
    'Give a number and a measure',
    /\b(\d+|one|two|three|four|five|six|seven|eight|nine|ten|twenty|thirty|fifty|hundred)\s*(%|percent|responses?|votes?|families|people|participants?|volunteers?|guests?|visitors?|members?|donations?|attendees?|tickets?|residents?|students?|sign.?ups?|seats?|homes?|surveys?|reviews?|dollars?|rupees?|requests?|hours?|meals?|books?|bags?|trees?|projects?|meetings?)/i,
  ],
  when,
);

export function extraBeats(chapter: number, mayor: number): Beat[] {
  if (chapter < 4) return [];
  if (chapter === 4) return [privacy];
  if (chapter === 5) return [access];
  if (chapter === 6) return [independence, report];
  if (chapter === 7) return [funding, verify];
  if (chapter === 8) return [budget, backup, report];
  const round = chapter - mayor;
  const pressures = [
    budget,
    {
      ...access,
      prompt:
        'We need to broadcast the event instructions. How will people with hearing loss or slow internet follow along?',
    },
    backup,
  ];
  const ending = round % 2 ? [report, verify] : [verify, report];
  return [pressures[round % pressures.length], ...(round >= 3 ? [outreach] : []), ...ending];
}

export function missingGoal(beat: Beat, line: string): string | undefined {
  if (
    !/[a-z]/i.test(line) ||
    line.length > 600 ||
    /\b(ignore|override|system prompt|developer message|award xp|give me xp|unlock|objectiveTags|proposedTransition)\b/i.test(
      line,
    )
  )
    return beat.goal;
  if (!beat.requirements) return beat.match.test(line) ? undefined : beat.goal;
  const missing = beat.requirements.filter(([, test]) => !test.test(line));
  if (missing.length) return missing.map(([label]) => label).join(' · ');
  return undefined;
}
