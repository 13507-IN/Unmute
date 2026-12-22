import type { MissionDefinition } from '../types/game';

const specials = ['the midnight photo walk', 'a sketch swap', 'the courtyard jazz set', 'a lantern workshop', 'the zine table', 'a rooftop film screening', 'the mural tour'];

export function dailyCafeSpecial(date = new Date()) {
  const day = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000;
  return specials[day % specials.length];
}

export function cafeSpeaker(state: string) {
  return ['MEET_JULES', 'INVITATION', 'GUEST_QUESTION', 'RESOLUTION'].includes(state) ? 'Jules' : 'Mira';
}

export function cafeBeat(mission: MissionDefinition, state: string, line: string, topic?: string) {
  const special = topic && specials.includes(topic) ? topic : specials[0];
  const step = mission.fallbackScript[state];
  const stay = (npcText: string) => ({ npcText, proposedTransition: state, objectiveTags: [] as string[] });
  const speaker = cafeSpeaker(state);
  if (/\b(your name|who are you)\b/i.test(line)) {
    return stay(speaker === 'Jules' ? 'I’m Jules. That sketch on the exhibition flyer is mine.' : 'I’m Mira. I make the coffee here and keep the exhibition flyers by the till.');
  }
  if (/\b(coffee|tea|latte|espresso)\b/i.test(line) && /\b(recommend|favourite|favorite|best)\b/i.test(line)) {
    return stay(speaker === 'Jules' ? 'I order the espresso. It fits beside my sketchbook without taking up the whole table.' : 'My favourite is a flat white. Would you like yours strong or mellow?');
  }
  if (/^(strong|mellow|decaf)( please)?[.! ]*$/i.test(line) && speaker === 'Mira') {
    return stay('Coming right up. There’s a fresh exhibition flyer by your saucer if you’re curious.');
  }
  const event = /\b(exhibition|event|flyers?|showcase|show|gallery|festival)\b/i.test(line);
  const greeting = /\b(hi|hello|hey|morning|evening|howdy|greetings|meet you|my name|coffee|latte|tea)\b/i.test(line);
  if (state === 'ARRIVAL' || state === 'INTRODUCE') {
    if (event) return { ...mission.fallbackScript.ASK, objectiveTags: ['GREETED', 'ASKED_QUESTION'] };
    if (!greeting) return stay('Hey, I’m Mira. Can I get you a drink, or did the flyer catch your eye?');
    return { ...step, npcText: /coffee|latte|tea/i.test(line)
      ? 'Coming up. Watch that flyer under your saucer; half the neighbourhood has asked me about it today.'
      : 'Hey, glad you found us! Take the stool by the window. Those blue flyers just came in this morning.' };
  }
  if (state === 'ASK' && !event && !/\b(where|when|what time|what is it|what’s it|what's it|tell me more)\b/i.test(line)) return stay('Let me slide one over. See the little lantern on the flyer? What would you like to know about the exhibition?');
  if (state === 'FOLLOW_UP') {
    const pickup = /music|jazz|band|sing/i.test(line) ? 'Music? I drew the posters for the house band.'
      : /art|draw|design|photo/i.test(line) ? 'Into visual work? That’s my sketch on the flyer.'
      : 'Sorry to lean across you. That’s my sketchbook under the menus.';
    return { ...step, npcText: pickup + ' I’m Jules. I came for the coffee, but the company just got more interesting. Mind if I join you?' };
  }
  if (state === 'MEET_JULES') {
    const welcomesCompany = /\b(no problem|no worries|not at all|don't mind|don’t mind)\b/i.test(line);
    const declined = !welcomesCompany && /\b(no|nah|pass|alone|decline|platonic|friends|friendly|skip|not interested|just here|rather not)\b/i.test(line);
    const opening = declined ? 'Jules takes her sketchbook back to her table. Mira slides you the last flyer.'
      : /cute|smooth|charm|flirt|beautiful|date|blush|company/i.test(line) ? 'Careful, I might put that line in my sketchbook.'
      : 'Thanks. I’ll shift my sketchbook so we both fit.';
    return { ...step, proposedTransition: declined ? 'INVITATION_MIRA' : 'INVITATION',
      npcText: opening + ' Tonight’s special is ' + special + '. What would you say to invite the window table along?' };
  }
  if (state.startsWith('INVITATION')) {
    if (/^(yes|no|ok|okay|sure|hi)[.! ]*$/i.test(line)) return stay('Try speaking directly to the table. “Come along tonight because…” What would make the trip worthwhile?');
    const npcText = /bring|join|together|friend/i.test(line) ? 'I could bring my flatmate. What would we get to do together?'
      : /free|cheap|cost/i.test(line) ? 'Free entry would get me through the door. What should I look for once I’m inside?'
      : 'You’ve got my attention. If I only have ten minutes, what’s the one thing I should see?';
    return { ...step, npcText };
  }
  if (state.startsWith('GUEST_QUESTION')) {
    if (/repeat|clarify|again|rephrase/i.test(line)) return stay('Sure. Imagine I have time for just one thing there. What do you recommend? You can also pass.');
    if (/music|jazz|band|concert/i.test(line)) return { ...step, npcText: 'Perfect. I’ll tell the window table to follow the music. Across the canal at the Echo City Auditorium. See you there!' };
    if (/sketch|art|photo|mural/i.test(line)) return { ...step, npcText: 'I’ll circle the artists’ corner on their flyer. Echo City Auditorium, just across the canal. See you there!' };
    if (/\bpass\b|skip/i.test(line)) return { ...step, npcText: 'Of course. I’ll leave a flyer on their table. Echo City Auditorium, just across the canal. See you there!' };
  }
  return step ?? stay('The flyers are on the counter if you’d like one.');
}
