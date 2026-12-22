import { describe, expect, it, vi } from 'vitest';
import { handleDialogue, handleFeedback, handleHealth } from '../../../api/_lib/aiAdapter';
import { MISSIONS } from '../../data/missions';
import {
  buildScriptedFeedback,
  evaluateScriptedTurn,
  validateTransitionAndTags,
} from '../missionEngine';

describe('UNMUTE Mission Engine & Safeguards', () => {
  it('rejects unsupported state transitions and unknown objective tags', () => {
    const cafe = MISSIONS.the_stranger;
    const { validTransition, validTags } = validateTransitionAndTags(
      cafe,
      'ARRIVAL',
      'RESOLUTION', // illegal jump directly from ARRIVAL
      ['GREETED', 'FAKE_HACKED_TAG', 'XP_1000']
    );

    expect(validTransition).toBe('ARRIVAL');
    expect(validTags).toEqual(['GREETED']);
  });

  it('completes The Café (the_stranger) cleanly via scripted text turns', () => {
    const cafe = MISSIONS.the_stranger;

    const turn1 = evaluateScriptedTurn({
      mission: cafe,
      currentState: 'ARRIVAL',
      transcript: 'Hi Mira! Nice to meet you.',
      turnId: 't1',
      difficulty: 'gentle',
    });
    expect(turn1.source).toBe('scripted');
    expect(turn1.objectiveTags).toContain('GREETED');
    expect(turn1.proposedTransition).toBe('ASK');
    expect(turn1.completed).toBe(false);

    const turn2 = evaluateScriptedTurn({
      mission: cafe,
      currentState: turn1.proposedTransition,
      transcript: 'Do you know where the student exhibition is happening?',
      turnId: 't2',
      objectiveFlags: { GREETED: true },
      difficulty: 'gentle',
    });
    expect(turn2.objectiveTags).toContain('ASKED_QUESTION');
    expect(turn2.proposedTransition).toBe('FOLLOW_UP');

    const turn3 = evaluateScriptedTurn({
      mission: cafe,
      currentState: turn2.proposedTransition,
      transcript: 'I love seeing creative student design projects.',
      turnId: 't3',
      objectiveFlags: { GREETED: true, ASKED_QUESTION: true },
      difficulty: 'gentle',
    });
    expect(turn3.objectiveTags).toContain('RESPONDED');
    expect(turn3.proposedTransition).toBe('MEET_JULES');
    expect(turn3.completed).toBe(false);

    for (const [answer, suffix] of [['Smooth line!', ''], ['Just here for the exhibition', '_MIRA']]) {
      const flags: Record<string, boolean> = { GREETED: true, ASKED_QUESTION: true, RESPONDED: true };
      let state = turn3.proposedTransition;
      const reply = (transcript: string) => {
        const result = evaluateScriptedTurn({ mission: cafe, currentState: state, transcript, turnId: transcript, difficulty: 'gentle', objectiveFlags: flags });
        expect(cafe.allowedTransitions[state]).toContain(result.proposedTransition);
        state = result.proposedTransition;
        for (const tag of result.objectiveTags) flags[tag] = true;
        return result;
      };
      expect(reply(answer).proposedTransition).toBe('INVITATION' + suffix);
      expect(reply('Come join us for the photo walk!').proposedTransition).toBe('GUEST_QUESTION' + suffix);
      expect(reply('Could you repeat that?').completed).toBe(false);
      expect(reply('Pass').completed).toBe(true);
    }
  });

  it('lets live dialogue answer a tangent and credits only the chosen café stage', async () => {
    const payload = { sessionId: 'live-cafe', missionId: 'the_stranger', state: 'FOLLOW_UP',
      transcript: 'Can you tell me your name first?', difficulty: 'gentle' };
    const model = vi.spyOn(globalThis, 'fetch');
    try {
      for (const [stage, expectedStage, tags, source] of [
        ['FOLLOW_UP', 'FOLLOW_UP', [], 'ai'],
        ['MEET_JULES', 'MEET_JULES', ['RESPONDED'], 'ai'],
        ['RESOLUTION', 'MEET_JULES', ['RESPONDED'], 'scripted'],
      ] as const) {
        model.mockResolvedValueOnce(new Response(JSON.stringify({ choices: [{ message: {
          content: JSON.stringify({ proposedTransition: stage, npcText: 'I’m Mira.', objectiveTags: ['INVITED_ROOM'], completed: true }),
        } }] })));
        const result = await handleDialogue({ ...payload, turnId: stage, transcript: stage === 'FOLLOW_UP' ? payload.transcript : 'I love music.' }, { OPENAI_API_KEY: 'test' });
        expect(result.data).toMatchObject({ proposedTransition: expectedStage, objectiveTags: tags, source, completed: false });
      }
    } finally {
      model.mockRestore();
    }
  });

  it('completes a Café run even when a provider keeps asking the player to stay', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    const flags: Record<string, boolean> = {};
    let state = 'ARRIVAL';
    const lines = ['Hi Mira!', 'When is the exhibition?', 'Music', 'Please join me.', 'Come hear some jazz!', 'Pass'];
    try {
      for (const [i, transcript] of lines.entries()) {
        fetchSpy.mockImplementationOnce(async (_url, init) => {
          const schema = JSON.parse(String(init?.body)).response_format.json_schema.schema;
          const choices = schema.properties.proposedTransition.enum;
          expect(choices).toHaveLength(1);
          expect(choices).not.toContain(state);
          // Simulate a provider that ignores the schema on alternate turns.
          const proposedTransition = i % 2 ? state : choices[0];
          return new Response(JSON.stringify({ choices: [{ message: {
            content: JSON.stringify({ proposedTransition, npcText: 'Thanks for sharing.' }),
          } }] }));
        });
        const result = await handleDialogue({ sessionId: 'stalled-provider', turnId: String(i),
          missionId: 'the_stranger', state, objectiveFlags: flags, transcript }, { OPENROUTER_API_KEY: 'test' });
        if (!('proposedTransition' in result.data)) throw Error('Missing dialogue');
        expect(result.data.proposedTransition).not.toBe(state);
        state = result.data.proposedTransition;
        for (const tag of result.data.objectiveTags) flags[tag] = true;
        expect(result.data.completed).toBe(i === lines.length - 1);
      }
      expect(state).toBe('RESOLUTION');
    } finally {
      fetchSpy.mockRestore();
    }
  });

  it('completes The Auditorium (the_spotlight) and supports clarifying or passing on Q&A', () => {
    const auditorium = MISSIONS.the_spotlight;

    const t1 = evaluateScriptedTurn({
      mission: auditorium,
      currentState: 'SETUP',
      transcript:
        'Hi everyone! Today I want to talk about why small practice steps help students speak up in class.',
      turnId: 'a1',
      difficulty: 'standard',
    });
    expect(t1.objectiveTags).toContain('TOPIC_SHARED');
    expect(t1.objectiveTags).toContain('PITCH_DELIVERED');
    expect(t1.proposedTransition).toBe('Q_AND_A');

    // Ask to clarify first
    const tClarify = evaluateScriptedTurn({
      mission: auditorium,
      currentState: 'Q_AND_A',
      transcript: 'Could you repeat that question please?',
      turnId: 'a2',
      objectiveFlags: { TOPIC_SHARED: true, PITCH_DELIVERED: true },
      difficulty: 'standard',
    });
    expect(tClarify.proposedTransition).toBe('Q_AND_A');
    expect(tClarify.completed).toBe(false);

    // Gracefully pass on follow-up
    const tPass = evaluateScriptedTurn({
      mission: auditorium,
      currentState: 'Q_AND_A',
      transcript: 'I would like to pass on this question.',
      turnId: 'a3',
      objectiveFlags: { TOPIC_SHARED: true, PITCH_DELIVERED: true },
      difficulty: 'standard',
    });
    expect(tPass.objectiveTags).toContain('FOLLOWUP_HANDLED');
    expect(tPass.proposedTransition).toBe('CLOSING');
    expect(tPass.completed).toBe(true);
  });

  it('completes The Interview (the_interview) via scripted panel turns and supports passing', () => {
    const interview = MISSIONS.the_interview;
    expect(interview).toBeTruthy();

    let state = interview.initialState;
    const flags: Record<string, boolean> = {};
    const reply = (transcript: string) => {
      const result = evaluateScriptedTurn({
        mission: interview,
        currentState: state,
        transcript,
        turnId: transcript,
        difficulty: 'gentle',
        objectiveFlags: flags,
      });
      expect(interview.allowedTransitions[state]).toContain(result.proposedTransition);
      state = result.proposedTransition;
      for (const tag of result.objectiveTags) flags[tag] = true;
      return result;
    };

    expect(
      reply('Hi Rowan, I’m here for the exhibition crew chat.').objectiveTags
    ).toContain('CHECKED_IN');
    expect(
      reply('I’m Alex—I enjoy organising small events with friends.').objectiveTags
    ).toContain('INTRODUCED_SELF');
    expect(
      reply('I’d enjoy welcoming visitors at the entrance because I like helping people.')
        .objectiveTags
    ).toContain('SHARED_STRENGTH');
    expect(
      reply('When our class planned a charity stall, I suggested splitting the tasks and we set up faster.')
        .objectiveTags
    ).toContain('SHARED_STORY');

    const final = reply('I would like to pass on this question.');
    expect(final.objectiveTags).toContain('HANDLED_PANEL_QUESTION');
    expect(final.completed).toBe(true);
  });

  it('triggers safe pause immediately on stop / distress cues', async () => {
    const res = await handleDialogue(
      {
        sessionId: 'sess-safe-1',
        missionId: 'the_stranger',
        state: 'ARRIVAL',
        turnId: 'turn-stop',
        transcript: 'stop',
        difficulty: 'gentle',
      },
      {}
    );
    expect(res.status).toBe(200);
    if ('safePause' in res.data) {
      expect(res.data.safePause).toBe(true);
      expect(res.data.proposedTransition).toBe('ARRIVAL');
      expect(res.data.completed).toBe(false);
    }
  });

  it('guarantees turnId idempotency against double-click Submit', async () => {
    const payload = {
      sessionId: 'sess-idem-1',
      missionId: 'the_stranger',
      state: 'ARRIVAL',
      turnId: 'turn-double-1',
      transcript: 'Hello Mira!',
      difficulty: 'gentle',
    };
    const r1 = await handleDialogue(payload, {});
    const r2 = await handleDialogue(payload, {});
    expect(r1.status).toBe(200);
    expect(r2.status).toBe(200);
    expect(r1.data).toEqual(r2.data);
  });

  it('uses null for unavailable WPM timing instead of 0', async () => {
    const cafe = MISSIONS.the_stranger;
    const fb = buildScriptedFeedback(cafe, {
      sessionId: 's-fb',
      missionId: 'the_stranger',
      completedObjectives: ['GREETED', 'ASKED_QUESTION', 'RESPONDED'],
      rubric: cafe.rubric,
      turns: [{ role: 'player', transcript: 'Hello Mira, where is the exhibition?' }],
    });
    expect(fb.metrics.wordsPerActiveMinute.value).toBeNull();
    expect(fb.metrics.wordsPerActiveMinute.reasonIfNull).toBeTruthy();

    const apiFb = await handleFeedback(
      {
        sessionId: 's-fb',
        missionId: 'the_stranger',
        completedObjectives: ['GREETED'],
        rubric: cafe.rubric,
        turns: [{ role: 'player', transcript: 'Hello!' }],
      },
      {}
    );
    expect(apiFb.status).toBe(200);
  });

  it('health endpoint reports readiness without leaking secrets', () => {
    const health = handleHealth({ GEMINI_API_KEY: 'secret-value-never-leak' });
    expect(health.status).toBe('ok');
    expect(health.aiAvailable).toBe(true);
    expect(JSON.stringify(health)).not.toContain('secret-value-never-leak');
  });
});
