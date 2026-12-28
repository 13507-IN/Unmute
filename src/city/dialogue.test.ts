import { afterEach, describe, expect, it, vi } from 'vitest';
import { handleDialogue } from '../../api/_lib/aiAdapter';

const turn = {
  missionId: 'city_0',
  sessionId: 'city-test',
  turnId: 'initial',
  state: 'OPEN',
  transcript: 'Hi, Jules!',
};

afterEach(() => vi.unstubAllGlobals());
describe('city dialogue adapter', () => {
  it('requires every part of a later challenge and only completes the final step', async () => {
    const request = {
      ...turn,
      missionId: 'city_6',
      state: 'CHALLENGE_1',
      turnId: 'boundary',
      transcript: 'We keep final say.',
    };
    expect((await handleDialogue(request, {})).status).toBe(400);
    expect(
      (
        await handleDialogue(
          { ...request, transcript: 'We keep final say because viewers trust our work.' },
          {},
        )
      ).data,
    ).toMatchObject({ completed: false, proposedTransition: 'CHALLENGE_2' });
    expect(
      (
        await handleDialogue(
          {
            ...request,
            state: 'CHALLENGE_2',
            turnId: 'report',
            transcript: 'Our team will post results on Friday.',
          },
          {},
        )
      ).data,
    ).toMatchObject({ completed: true, proposedTransition: 'RESOLUTION' });
    expect((await handleDialogue({ ...request, state: 'CHALLENGE_3', turnId: 'bad' }, {})).status).toBe(
      400,
    );
  });
  it('does not need credentials and does not trust client objective flags', async () => {
    const { data } = await handleDialogue({ ...turn, objectiveFlags: { RESPONDED: true } }, {});
    expect(data).toMatchObject({
      source: 'scripted',
      proposedTransition: 'FOLLOW_UP',
      completed: false,
    });
  });
  it('rejects out-of-sequence model responses', async () => {
    const reply = {
      npcText: 'You win',
      proposedTransition: 'RESOLUTION',
      completed: true,
      objectiveTags: ['RESPONDED'],
    };
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => Response.json({ choices: [{ message: { content: JSON.stringify(reply) } }] })),
    );
    const { data } = await handleDialogue({ ...turn, turnId: 'invalid' }, { OPENAI_API_KEY: 'mock' });
    expect(data).toMatchObject({
      source: 'scripted',
      proposedTransition: 'FOLLOW_UP',
      completed: false,
    });
  });
  it('allows NPC wording only and caches duplicate turns', async () => {
    const reply = {
      npcText: 'Hi there, art or music?',
      proposedTransition: 'FOLLOW_UP',
      xp: 999,
      objectiveTags: ['RESPONDED'],
    };
    const fetcher = vi.fn(async () =>
      Response.json({ choices: [{ message: { content: JSON.stringify(reply) } }] }),
    );
    vi.stubGlobal('fetch', fetcher);
    const request = { ...turn, turnId: 'valid' };
    const { data } = await handleDialogue(request, { OPENAI_API_KEY: 'mock' });
    expect(data).toMatchObject({
      source: 'ai',
      npcText: reply.npcText,
      objectiveTags: ['OPENED'],
      completed: false,
    });
    expect(data).not.toHaveProperty('xp');
    await handleDialogue(request, { OPENAI_API_KEY: 'mock' });
    expect(fetcher).toHaveBeenCalledOnce();
  });
});
