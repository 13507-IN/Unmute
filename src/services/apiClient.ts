import { buildScriptedFeedback, evaluateScriptedTurn } from '../engine/missionEngine';
import type {
  DialogueRequest,
  DialogueResponse,
  FeedbackRequest,
  FeedbackResponse,
  HealthResponse,
  MissionDefinition,
} from '../types/game';

const REQUEST_TIMEOUT_MS = 10000;

export async function fetchHealth(): Promise<HealthResponse> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3000);
    const res = await fetch('/api/health', { signal: controller.signal });
    clearTimeout(timer);
    if (!res.ok) return { status: 'ok', aiAvailable: false, provider: 'none' };
    return (await res.json()) as HealthResponse;
  } catch {
    return { status: 'ok', aiAvailable: false, provider: 'none' };
  }
}

export async function sendDialogueTurn(params: {
  request: DialogueRequest;
  mission: MissionDefinition;
  forceScripted?: boolean;
  externalSignal?: AbortSignal;
}): Promise<{ response: DialogueResponse; apiError?: string }> {
  const { request, mission, forceScripted, externalSignal } = params;

  if (forceScripted) {
    return {
      response: evaluateScriptedTurn({
        mission,
        currentState: request.state,
        transcript: request.transcript,
        turnId: request.turnId,
        objectiveFlags: request.objectiveFlags,
        difficulty: request.difficulty,
        selectedTopic: request.selectedTopic,
      }),
    };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  const onExternalAbort = () => controller.abort();
  externalSignal?.addEventListener('abort', onExternalAbort);

  try {
    const res = await fetch('/api/dialogue', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(request),
      signal: controller.signal,
    });
    clearTimeout(timeout);
    externalSignal?.removeEventListener('abort', onExternalAbort);

    if (!res.ok) {
      throw new Error(`Dialogue server returned ${res.status}`);
    }

    const data = (await res.json()) as DialogueResponse;
    return { response: data };
  } catch (err) {
    clearTimeout(timeout);
    externalSignal?.removeEventListener('abort', onExternalAbort);

    if (externalSignal?.aborted) {
      throw new DOMException('Turn cancelled by player', 'AbortError');
    }

    // Honest, clearly-labelled fallback when API is unreachable or times out
    const fallback = evaluateScriptedTurn({
      mission,
      currentState: request.state,
      transcript: request.transcript,
      turnId: request.turnId,
      objectiveFlags: request.objectiveFlags,
      difficulty: request.difficulty,
      selectedTopic: request.selectedTopic,
    });

    const reason =
      err instanceof DOMException && err.name === 'AbortError'
        ? 'The AI reply timed out, so UNMUTE switched cleanly to Scripted Practice Mode.'
        : 'Live AI is currently unavailable, so UNMUTE is using Scripted Practice Mode.';

    return { response: fallback, apiError: reason };
  }
}

export async function requestFeedback(params: {
  request: FeedbackRequest;
  mission: MissionDefinition;
  forceScripted?: boolean;
}): Promise<FeedbackResponse> {
  const { request, mission, forceScripted } = params;
  if (forceScripted) {
    return buildScriptedFeedback(mission, request);
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const res = await fetch('/api/feedback', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(request),
      signal: controller.signal,
    });
    clearTimeout(timeout);
    if (!res.ok) {
      throw new Error(`Feedback server returned ${res.status}`);
    }
    return (await res.json()) as FeedbackResponse;
  } catch {
    clearTimeout(timeout);
    return buildScriptedFeedback(mission, request);
  }
}
