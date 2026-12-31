import { useEffect, useState } from 'react';
import { CityScreen } from './city/CityScreen';
import { JournalSettingsScreen } from './components/JournalSettingsScreen';
import { MissionSceneScreen } from './components/MissionSceneScreen';
import { OnboardingScreen } from './components/OnboardingScreen';
import { ResultsScreen } from './components/ResultsScreen';
import { RotatePhone } from './components/RotatePhone';
import { TopNav, type AppView } from './components/TopNav';
import { WorldMapScreen } from './components/WorldMapScreen';
import { MISSIONS } from './data/missions';
import {
  awardMilestoneXp,
  loadProfile,
  markMissionCompleted,
  recordSessionSummary,
  resetProfile,
  saveProfile,
  unlockAchievement,
  updateProfilePreferences,
} from './engine/storage';
import { fetchHealth } from './services/apiClient';
import type {
  FeedbackResponse,
  HealthResponse,
  MissionSession,
  PlayerProfile,
  Turn,
} from './types/game';

interface ActiveResult {
  missionId: string;
  session: MissionSession;
  turns: Turn[];
  completionStatus: 'completed' | 'partial' | 'ended_early';
  xpEarnedThisRun: number;
  forceScripted: boolean;
}

export function App() {
  const [profile, setProfile] = useState<PlayerProfile>(() => loadProfile());
  const [view, setView] = useState<AppView>('home');
  const [activeMissionId, setActiveMissionId] = useState<string>('the_stranger');
  const [missionRunNonce, setMissionRunNonce] = useState<number>(0);
  const [activeResult, setActiveResult] = useState<ActiveResult | null>(null);
  const [health, setHealth] = useState<HealthResponse>({
    status: 'ok',
    aiAvailable: false,
    provider: 'none',
  });

  useEffect(() => {
    fetchHealth().then(setHealth);
  }, []);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [view, activeMissionId, missionRunNonce]);

  const handleToggleMute = () => {
    const currentlyMuted = profile.settings.sfxVolume === 0 && profile.settings.voiceVolume === 0;
    const next = updateProfilePreferences(profile, {
      settings: {
        sfxVolume: currentlyMuted ? 0.5 : 0,
        voiceVolume: currentlyMuted ? 0.8 : 0,
      },
    });
    setProfile(next);
  };

  const handleStartMission = (missionId: string) => {
    setActiveMissionId(missionId);
    setMissionRunNonce((n) => n + 1);
    setView('mission');
  };

  const handleMissionBeginAwards = (missionId: string) => {
    setProfile((prev) => {
      let next = awardMilestoneXp(prev, `start:${missionId}`, 50).profile;
      next = unlockAchievement(next, {
        id: 'first_word',
        title: 'First Word',
        criterion: 'Started your first Echo City conversation',
        associatedMissionId: missionId,
      });
      return next;
    });
  };

  const handleFinishMission = (result: {
    session: MissionSession;
    turns: Turn[];
    completionStatus: 'completed' | 'partial' | 'ended_early';
    lastSource: 'ai' | 'scripted';
  }) => {
    const mission = MISSIONS[result.session.missionId];
    let xpEarnedThisRun = 0;

    setProfile((prev) => {
      let next = prev;
      if (result.completionStatus === 'completed') {
        const compAward = awardMilestoneXp(next, `complete:${mission.id}`, 50);
        next = compAward.profile;
        xpEarnedThisRun += compAward.awarded;
        next = markMissionCompleted(next, mission.id);

        if (mission.id === 'the_stranger') {
          next = unlockAchievement(next, {
            id: 'curious_listener',
            title: 'Curious Listener',
            criterion: 'Completed The Café mission with Mira',
            associatedMissionId: mission.id,
          });
        }
        if (mission.id === 'the_interview') {
          next = unlockAchievement(next, {
            id: 'storyteller',
            title: 'Storyteller',
            criterion: 'Told a teamwork story in The Exhibition Office',
            associatedMissionId: mission.id,
          });
        }
        if (mission.id === 'the_spotlight') {
          next = unlockAchievement(next, {
            id: 'question_handler',
            title: 'Question Handler',
            criterion: 'Handled an audience follow-up in The Auditorium',
            associatedMissionId: mission.id,
          });
          next = unlockAchievement(next, {
            id: 'spotlight',
            title: 'Spotlight',
            criterion: 'Delivered a short pitch in Echo City Auditorium',
            associatedMissionId: mission.id,
          });
        }
      }
      return next;
    });

    setActiveResult({
      missionId: mission.id,
      session: result.session,
      turns: result.turns,
      completionStatus: result.completionStatus,
      xpEarnedThisRun,
      forceScripted: result.lastSource === 'scripted' && !health.aiAvailable,
    });
    setView('results');
  };

  const handleFeedbackReady = (feedback: FeedbackResponse) => {
    if (!activeResult) return;
    const mission = MISSIONS[activeResult.missionId];
    setProfile((prev) =>
      recordSessionSummary(prev, {
        sessionId: activeResult.session.id,
        missionId: mission.id,
        missionTitle: `${mission.title} (${mission.subtitle})`,
        difficulty: activeResult.session.selectedDifficulty,
        completionStatus: activeResult.completionStatus,
        xpEarned: activeResult.xpEarnedThisRun,
        strength: feedback.strengths[0] ?? 'Showed up and practised.',
        nextStep: feedback.nextStep,
        wordsPerActiveMinute: feedback.metrics.wordsPerActiveMinute.value,
        delivery: feedback.metrics.delivery,
        savedTranscripts: prev.settings.saveTranscripts
          ? activeResult.turns.map((t) => ({ role: t.role, text: t.transcript }))
          : undefined,
        completedAt: activeResult.session.completedAt || new Date().toISOString(),
      })
    );
  };

  const handleSaveReflection = (data: {
    reflection: string;
    comfortBefore: number | null;
    comfortAfter: number | null;
    feedback: FeedbackResponse;
  }): number => {
    if (!activeResult) return 0;
    const mission = MISSIONS[activeResult.missionId];
    let bonusAwarded = 0;

    setProfile((prev) => {
      const award = awardMilestoneXp(prev, `reflect:${mission.id}`, 25);
      bonusAwarded = award.awarded;
      let next = award.profile;

      next = recordSessionSummary(next, {
        sessionId: activeResult.session.id,
        missionId: mission.id,
        missionTitle: `${mission.title} (${mission.subtitle})`,
        difficulty: activeResult.session.selectedDifficulty,
        completionStatus: activeResult.completionStatus,
        xpEarned: activeResult.xpEarnedThisRun + bonusAwarded,
        strength: data.feedback.strengths[0] ?? 'Showed up and practised.',
        nextStep: data.feedback.nextStep,
        wordsPerActiveMinute: data.feedback.metrics.wordsPerActiveMinute.value,
        delivery: data.feedback.metrics.delivery,
        comfortBefore: data.comfortBefore,
        comfortAfter: data.comfortAfter,
        playerReflection: data.reflection || undefined,
        savedTranscripts: prev.settings.saveTranscripts
          ? activeResult.turns.map((t) => ({ role: t.role, text: t.transcript }))
          : undefined,
        completedAt: new Date().toISOString(),
      });

      return next;
    });

    return bonusAwarded;
  };

  const activeMission = MISSIONS[activeMissionId] ?? MISSIONS.the_stranger;

  return (
    <div data-reduced-motion={profile.settings.reducedMotion} className="min-h-screen bg-[#0B0F1A] text-slate-100 flex flex-col">
      <RotatePhone />
      {view !== 'mission' && view !== 'home' && (
        <TopNav
          currentView={view}
          profile={profile}
          health={health}
          onNavigate={setView}
          onToggleMute={handleToggleMute}
        />
      )}

      <div className="flex-1">
        {view === 'home' && (
          <CityScreen
            profile={profile}
            aiAvailable={health.aiAvailable}
            save={(updated) => { saveProfile(updated); setProfile(updated); }}
            practice={() => setView('map')}
            settings={() => setView('journal')}
            toggleMute={handleToggleMute}
          />
        )}

        {view === 'onboarding' && (
          <OnboardingScreen
            profile={profile}
            onBack={() => setView('home')}
            onSavePreferences={(patch) => {
              const updated = updateProfilePreferences(profile, {
                inputMode: patch.inputMode,
                difficulty: patch.difficulty,
                settings: {
                  captionsEnabled: patch.captionsEnabled,
                  reducedMotion: patch.reducedMotion,
                },
                optionalConsentFlags: {
                  micExplained: patch.micExplained,
                },
              });
              setProfile(updated);
              setView('map');
            }}
          />
        )}

        {view === 'map' && (
          <WorldMapScreen
            profile={profile}
            onChangeDifficulty={(difficulty) => {
              setProfile(updateProfilePreferences(profile, { difficulty }));
            }}
            onStartMission={handleStartMission}
          />
        )}

        {view === 'mission' && (
          <MissionSceneScreen
            key={`${activeMission.id}-${missionRunNonce}`}
            mission={activeMission}
            profile={profile}
            health={health}
            onMissionStart={handleMissionBeginAwards}
            onToggleMute={handleToggleMute}
            onFinishMission={handleFinishMission}
            onExitToMap={() => setView('map')}
          />
        )}

        {view === 'results' && activeResult && (
          <ResultsScreen
            mission={MISSIONS[activeResult.missionId]}
            session={activeResult.session}
            turns={activeResult.turns}
            completionStatus={activeResult.completionStatus}
            xpEarnedThisRun={activeResult.xpEarnedThisRun}
            profile={profile}
            forceScripted={activeResult.forceScripted}
            onFeedbackReady={handleFeedbackReady}
            onSubmitReflection={handleSaveReflection}
            onReplay={() => handleStartMission(activeResult.missionId)}
            onBackToMap={() => setView('map')}
          />
        )}

        {view === 'journal' && (
          <JournalSettingsScreen
            profile={profile}
            onUpdateSettings={(patch) => {
              setProfile(updateProfilePreferences(profile, { settings: patch }));
            }}
            onResetAllData={() => {
              setProfile(resetProfile());
              setActiveResult(null);
            }}
            onBackToMap={() => setView('map')}
          />
        )}
      </div>
    </div>
  );
}

export default App;
