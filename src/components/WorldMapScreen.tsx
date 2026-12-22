import { ArrowRight, Check, RotateCcw } from 'lucide-react';
import { ECHO_CITY_CHAPTERS, MISSIONS } from '../data/missions';
import type { Difficulty, PlayerProfile } from '../types/game';

interface WorldMapScreenProps {
  profile: PlayerProfile;
  onChangeDifficulty: (difficulty: Difficulty) => void;
  onStartMission: (missionId: string) => void;
}

export function WorldMapScreen({ profile, onChangeDifficulty, onStartMission }: WorldMapScreenProps) {
  return (
    <main className="city-programme city-enter">
      <header className="programme-header">
        <div>
          <h1>Explore Echo City</h1>
          <p>Choose a scene and a speaking challenge.</p>
        </div>
        <fieldset className="pace-switch">
          <legend>Practice pace</legend>
          {(['gentle', 'standard', 'challenge'] as const).map(pace => (
            <button key={pace} aria-pressed={profile.difficulty === pace} onClick={() => onChangeDifficulty(pace)}>{pace}</button>
          ))}
        </fieldset>
      </header>
      <section className="venue-grid" aria-label="Playable chapters">
        {ECHO_CITY_CHAPTERS.filter(chapter => chapter.playable).map(chapter => {
          const completed = profile.completedMissionIds.includes(chapter.missionId);
          return (
            <article key={chapter.missionId} className="venue">
              <div className="venue-image">
                <img src={chapter.sceneAsset} alt={chapter.settingName} />
                {completed && <span><Check size={14} /> Completed</span>}
              </div>
              <div className="venue-copy">
                <p className="venue-skill">{chapter.challenge}</p>
                <h2>{chapter.settingName}</h2>
                <p>{chapter.summary}</p>
                <button onClick={() => onStartMission(chapter.missionId)}>
                  {completed ? 'Play Again' : 'Enter ' + MISSIONS[chapter.missionId].subtitle}
                  {completed ? <RotateCcw size={17} /> : <ArrowRight size={17} />}
                </button>
              </div>
            </article>
          );
        })}
      </section>
      <section className="planned-venues" aria-label="Planned chapters">
        <h2>Planned chapters</h2>
        {ECHO_CITY_CHAPTERS.filter(chapter => !chapter.playable).map(chapter => (
          <p key={chapter.missionId}>{chapter.title} <span>{chapter.challenge}</span></p>
        ))}
      </section>
    </main>
  );
}
