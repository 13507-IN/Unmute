import { ArrowRight, MapPin, Mic, Sliders } from 'lucide-react';
import type { PlayerProfile } from '../types/game';
import type { AppView } from './TopNav';

interface HomeScreenProps {
  profile: PlayerProfile;
  onPlayNow: () => void;
  onSetup: () => void;
  onNavigate: (view: AppView) => void;
}

export function HomeScreen({ profile, onPlayNow, onSetup, onNavigate }: HomeScreenProps) {
  const hasProgress = profile.xp > 0 || profile.completedMissionIds.length > 0;
  return (
    <main className="city-home city-enter">
      <section className="city-poster">
        <div className="poster-copy">
          <h1><span>Welcome to</span> <em>Echo City.</em></h1>
          <p>Pull up a chair at Mira’s café, try an interview, or take the stage. Practise a conversation out loud or type your reply.</p>
          <button className="city-primary" onClick={onPlayNow}>
            {hasProgress ? 'Continue Echo City' : 'Enter Echo City'} <ArrowRight size={18} />
          </button>
          <div className="poster-tools">
            <button onClick={onSetup}><Mic size={16} /> Mic Test &amp; Setup</button>
            <button onClick={() => onNavigate('journal')}><Sliders size={16} /> Settings</button>
          </div>
        </div>
        <figure className="poster-photo">
          <img src="/assets/cafe-counter.webp" alt="Mira and Jules welcome you at the café counter." />
          <figcaption><MapPin size={15} /> Echo City Café</figcaption>
        </figure>
      </section>
    </main>
  );
}

