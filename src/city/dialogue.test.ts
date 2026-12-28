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
