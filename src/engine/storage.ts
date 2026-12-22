import type {
  Difficulty,
  InputMode,
  PlayerProfile,
  SessionSummary,
  UnlockAchievement,
} from '../types/game';

const STORAGE_KEY = 'unmute_player_profile_v1';

function createId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `id-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function createDefaultProfile(): PlayerProfile {
  return {
    id: createId(),
    inputMode: 'voice',
    difficulty: 'gentle',
    xp: 0,
    completedMissionIds: [],
    awardedMilestones: [],
    achievements: [],
    sessionHistory: [],
    settings: {
      captionsEnabled: true,
      reducedMotion: false,
      sfxVolume: 0.5,
      voiceVolume: 0.8,
      saveTranscripts: false,
      speechLanguage: 'en-US',
      speechVoiceURI: null,
      speechRate: 0.98,
      speechPitch: 1.02,
      autoSpeak: true,
    },
    optionalConsentFlags: {
      micExplained: false,
      historyOptIn: false,
    },
  };
}

export function loadProfile(): PlayerProfile {
  if (typeof window === 'undefined') return createDefaultProfile();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultProfile();
    const parsed = JSON.parse(raw) as Partial<PlayerProfile>;
    const defaults = createDefaultProfile();
    return {
      ...defaults,
      ...parsed,
      settings: {
        ...defaults.settings,
        ...(parsed.settings ?? {}),
      },
      optionalConsentFlags: {
        ...defaults.optionalConsentFlags,
        ...(parsed.optionalConsentFlags ?? {}),
      },
      completedMissionIds: Array.isArray(parsed.completedMissionIds)
        ? parsed.completedMissionIds
        : [],
      awardedMilestones: Array.isArray(parsed.awardedMilestones) ? parsed.awardedMilestones : [],
      achievements: Array.isArray(parsed.achievements) ? parsed.achievements : [],
      sessionHistory: Array.isArray(parsed.sessionHistory) ? parsed.sessionHistory : [],
    };
  } catch {
    return createDefaultProfile();
  }
}

export function saveProfile(profile: PlayerProfile): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function resetProfile(): PlayerProfile {
  const fresh = createDefaultProfile();
  saveProfile(fresh);
  return fresh;
}

/**
 * Deterministic, idempotent XP award rule per AGENTS.md:
 * +50 on start, +50 on complete, +25 on optional reflection.
 * Never duplicated by retries or page refreshes.
 */
export function awardMilestoneXp(
  profile: PlayerProfile,
  milestoneKey: string,
  amount: number
): { profile: PlayerProfile; awarded: number } {
  if (profile.awardedMilestones.includes(milestoneKey)) {
    return { profile, awarded: 0 };
  }
  const updated: PlayerProfile = {
    ...profile,
    xp: profile.xp + amount,
    awardedMilestones: [...profile.awardedMilestones, milestoneKey],
  };
  saveProfile(updated);
  return { profile: updated, awarded: amount };
}

export function unlockAchievement(
  profile: PlayerProfile,
  achievement: Omit<UnlockAchievement, 'earnedAt'>
): PlayerProfile {
  if (profile.achievements.some((a) => a.id === achievement.id)) {
    return profile;
  }
  const updated: PlayerProfile = {
    ...profile,
    achievements: [
      ...profile.achievements,
      {
        ...achievement,
        earnedAt: new Date().toISOString(),
      },
    ],
  };
  saveProfile(updated);
  return updated;
}

export function markMissionCompleted(profile: PlayerProfile, missionId: string): PlayerProfile {
  if (profile.completedMissionIds.includes(missionId)) return profile;
  const updated: PlayerProfile = {
    ...profile,
    completedMissionIds: [...profile.completedMissionIds, missionId],
  };
  saveProfile(updated);
  return updated;
}

export function recordSessionSummary(
  profile: PlayerProfile,
  summary: SessionSummary
): PlayerProfile {
  const existingIdx = profile.sessionHistory.findIndex((s) => s.sessionId === summary.sessionId);
  const nextHistory =
    existingIdx >= 0
      ? profile.sessionHistory.map((item, idx) => (idx === existingIdx ? summary : item))
      : [summary, ...profile.sessionHistory].slice(0, 30);

  const updated: PlayerProfile = {
    ...profile,
    sessionHistory: nextHistory,
  };
  saveProfile(updated);
  return updated;
}

export function updateProfilePreferences(
  profile: PlayerProfile,
  patch: {
    inputMode?: InputMode;
    difficulty?: Difficulty;
    settings?: Partial<PlayerProfile['settings']>;
    optionalConsentFlags?: Partial<PlayerProfile['optionalConsentFlags']>;
  }
): PlayerProfile {
  const updated: PlayerProfile = {
    ...profile,
    inputMode: patch.inputMode ?? profile.inputMode,
    difficulty: patch.difficulty ?? profile.difficulty,
    settings: {
      ...profile.settings,
      ...(patch.settings ?? {}),
    },
    optionalConsentFlags: {
      ...profile.optionalConsentFlags,
      ...(patch.optionalConsentFlags ?? {}),
    },
  };
  saveProfile(updated);
  return updated;
}

export function newSessionId(): string {
  return createId();
}

export function newTurnId(): string {
  return createId();
}
