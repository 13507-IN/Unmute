import { BookOpen, Map, Sparkles, Volume2, VolumeX } from 'lucide-react';
import type { HealthResponse, PlayerProfile } from '../types/game';

export type AppView = 'home' | 'onboarding' | 'map' | 'mission' | 'results' | 'journal';

interface TopNavProps {
  currentView: AppView;
  profile: PlayerProfile;
  health: HealthResponse;
  onNavigate: (view: AppView) => void;
  onToggleMute: () => void;
}

export function TopNav({
  currentView,
  profile,
  health,
  onNavigate,
  onToggleMute,
}: TopNavProps) {
  const isMuted = profile.settings.sfxVolume === 0 && profile.settings.voiceVolume === 0;

  return (
    <header className="sticky top-0 z-40 border-b border-slate-800/80 bg-[#0B0F1A]/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <button
          type="button"
          onClick={() => onNavigate('home')}
          className="group flex items-center gap-2.5 rounded-lg px-2 py-1 text-left transition hover:bg-slate-800/60"
          aria-label="UNMUTE Home"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-amber-400 to-teal-400 text-slate-950 font-display font-extrabold shadow-lg shadow-amber-500/20">
            U
          </span>
          <div>
            <span className="block font-display text-lg font-bold tracking-tight text-white">
              Echo City
            </span>
            <span className="hidden text-[11px] text-slate-400 sm:block">
              Return to town
            </span>
          </div>
        </button>

        <div className="flex items-center gap-2 sm:gap-3">
          {!health.aiAvailable && (
            <span className="hidden items-center gap-1.5 rounded-full border border-amber-500/40 bg-amber-500/10 px-2.5 py-1 text-xs font-medium text-amber-200 sm:inline-flex">
              <span className="h-2 w-2 rounded-full bg-amber-400" />
              Scripted Practice Mode
            </span>
          )}

          <div
            className="flex items-center gap-1.5 rounded-full border border-teal-500/30 bg-teal-500/10 px-3 py-1 text-xs font-semibold text-teal-200"
            aria-label={`Experience points: ${profile.xp} XP`}
          >
            <Sparkles className="h-3.5 w-3.5 text-teal-300" aria-hidden="true" />
            <span>{profile.xp} XP</span>
          </div>

          {currentView !== 'mission' && (
            <nav className="flex items-center gap-1.5" aria-label="Primary navigation">
              <button
                type="button"
                onClick={() => onNavigate('map')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition sm:text-sm ${
                  currentView === 'map'
                    ? 'bg-amber-400/20 text-amber-200 border border-amber-400/40'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <Map className="h-4 w-4" aria-hidden="true" />
                <span className="hidden sm:inline">Practice</span>
              </button>
              <button className="rounded-lg px-2 py-2 text-xs" onClick={() => onNavigate('onboarding')}>Setup</button>

              <button
                type="button"
                onClick={() => onNavigate('journal')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition sm:text-sm ${
                  currentView === 'journal'
                    ? 'bg-indigo-400/20 text-indigo-200 border border-indigo-400/40'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <BookOpen className="h-4 w-4" aria-hidden="true" />
                <span className="hidden sm:inline">Journal & Settings</span>
              </button>
            </nav>
          )}

          <button
            type="button"
            onClick={onToggleMute}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-700/70 bg-slate-900/70 text-slate-300 transition hover:border-slate-500 hover:text-white"
            aria-label={isMuted ? 'Unmute audio' : 'Mute all audio'}
            title={isMuted ? 'Unmute audio' : 'Mute all audio'}
          >
            {isMuted ? (
              <VolumeX className="h-4 w-4 text-rose-300" aria-hidden="true" />
            ) : (
              <Volume2 className="h-4 w-4 text-teal-300" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
