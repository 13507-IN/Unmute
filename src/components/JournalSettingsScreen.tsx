import { Award, History, Mic, Shield, Square, Trash2, Volume2 } from 'lucide-react';
import { useState } from 'react';
import { useMicTest } from '../hooks/useMicTest';
import { SPEECH_LANGUAGES, useSpeechIO } from '../hooks/useSpeechIO';
import type { PlayerProfile } from '../types/game';

interface JournalSettingsScreenProps {
  profile: PlayerProfile;
  onUpdateSettings: (patch: Partial<PlayerProfile['settings']>) => void;
  onResetAllData: () => void;
  onBackToMap: () => void;
}

export function JournalSettingsScreen({
  profile,
  onUpdateSettings,
  onResetAllData,
  onBackToMap,
}: JournalSettingsScreenProps) {
  const [confirmReset, setConfirmReset] = useState(false);
  const { availableVoices, activeVoiceName, speakText, stopSpeaking, isSpeaking } =
    useSpeechIO(profile.settings);
  const micTest = useMicTest();

  const handlePreviewVoice = () => {
    if (isSpeaking) {
      stopSpeaking();
      return;
    }
    speakText('Hey there! Welcome to Echo City Café.');
  };

  return (
    <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-bold text-white">
            Skill Journal & Settings
          </h1>
          <p className="text-sm text-slate-300">
            Manage audio, captions, privacy, and view your local Echo City progress.
          </p>
        </div>
        <button
          type="button"
          onClick={onBackToMap}
          className="rounded-xl bg-amber-400 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-amber-300"
        >
          Back to City Map
        </button>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Audio & Accessibility */}
        <section className="echo-glass rounded-3xl p-6 space-y-5">
          <div className="flex items-center gap-2">
            <Volume2 className="h-5 w-5 text-teal-300" aria-hidden="true" />
            <h2 className="font-display text-lg font-bold text-white">Audio & Accessibility</h2>
          </div>

          <div className="space-y-4 text-sm">
            <label className="block">
              <div className="flex justify-between text-slate-300 mb-1">
                <span>NPC Voice Volume</span>
                <span>{Math.round(profile.settings.voiceVolume * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={profile.settings.voiceVolume}
                onChange={(e) => onUpdateSettings({ voiceVolume: Number(e.target.value) })}
                className="w-full accent-teal-400"
              />
            </label>

            <label className="block">
              <div className="flex justify-between text-slate-300 mb-1">
                <span>Sound Effects (SFX) Volume</span>
                <span>{Math.round(profile.settings.sfxVolume * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={profile.settings.sfxVolume}
                onChange={(e) => onUpdateSettings({ sfxVolume: Number(e.target.value) })}
                className="w-full accent-amber-400"
              />
            </label>

            <div className="space-y-2 pt-2 border-t border-slate-800">
              <div className="flex items-center justify-between text-xs text-slate-300">
                <span>Character Voice (auto-selected natural voice)</span>
                <button
                  type="button"
                  onClick={handlePreviewVoice}
                  className="text-teal-300 hover:underline"
                >
                  {isSpeaking ? 'Stop Preview' : 'Preview'}
                </button>
              </div>
              {availableVoices.length > 0 && (
                <select
                  aria-label="Select NPC voice"
                  value={profile.settings.speechVoiceURI || ''}
                  onChange={(e) =>
                    onUpdateSettings({
                      speechVoiceURI: e.target.value || null,
                      preferredVoiceUri: e.target.value || undefined,
                    })
                  }
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                >
                  <option value="">Auto Best Natural ({activeVoiceName})</option>
                  {availableVoices.map((v) => (
                    <option key={v.voiceURI} value={v.voiceURI}>
                      {v.name} ({v.lang})
                    </option>
                  ))}
                </select>
              )}
              <div className="grid grid-cols-2 gap-3 pt-2">
                <label className="text-xs text-slate-300">
                  Accent / Region
                  <select
                    value={profile.settings.speechLanguage}
                    onChange={(e) => onUpdateSettings({ speechLanguage: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 text-xs text-white"
                  >
                    {SPEECH_LANGUAGES.map((l) => (
                      <option key={l.code} value={l.code}>
                        {l.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="text-xs text-slate-300">
                  Voice Speed ({profile.settings.speechRate.toFixed(2)}x)
                  <input
                    type="range"
                    min={0.65}
                    max={1.35}
                    step={0.05}
                    value={profile.settings.speechRate}
                    onChange={(e) => onUpdateSettings({ speechRate: Number(e.target.value) })}
                    className="mt-2 w-full accent-teal-400"
                  />
                </label>
                <label className="text-xs text-slate-300">
                  Voice Pitch ({profile.settings.speechPitch.toFixed(2)})
                  <input
                    type="range"
                    min={0.7}
                    max={1.3}
                    step={0.05}
                    value={profile.settings.speechPitch}
                    onChange={(e) => onUpdateSettings({ speechPitch: Number(e.target.value) })}
                    className="mt-2 w-full accent-amber-400"
                  />
                </label>
              </div>
            </div>

            <label className="flex items-center justify-between gap-3 pt-2 border-t border-slate-800 cursor-pointer">
              <span className="text-slate-200">Auto-play NPC voice replies</span>
              <input
                type="checkbox"
                checked={profile.settings.autoSpeak}
                onChange={(e) => onUpdateSettings({ autoSpeak: e.target.checked })}
                className="h-4 w-4 accent-teal-400"
              />
            </label>

            <label className="flex items-center justify-between gap-3 cursor-pointer">
              <span className="text-slate-200">Show dialogue subtitles / captions</span>
              <input
                type="checkbox"
                checked={profile.settings.captionsEnabled}
                onChange={(e) => onUpdateSettings({ captionsEnabled: e.target.checked })}
                className="h-4 w-4 accent-teal-400"
              />
            </label>

            <label className="flex items-center justify-between gap-3 cursor-pointer">
              <span className="text-slate-200">Reduced motion (disables scene parallax)</span>
              <input
                type="checkbox"
                checked={profile.settings.reducedMotion}
                onChange={(e) => onUpdateSettings({ reducedMotion: e.target.checked })}
                className="h-4 w-4 accent-teal-400"
              />
            </label>

            <div className="space-y-2 pt-3 border-t border-slate-800">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300">
                <span>Microphone check (optional — nothing is recorded)</span>
                <button
                  type="button"
                  onClick={() => (micTest.active ? micTest.stop() : void micTest.start())}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-white transition hover:border-amber-400/50"
                >
                  {micTest.active ? (
                    <Square className="h-3.5 w-3.5 text-rose-300" aria-hidden="true" />
                  ) : (
                    <Mic className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
                  )}
                  <span>{micTest.active ? 'Stop Mic Check' : 'Test Mic'}</span>
                </button>
              </div>
              {micTest.active && (
                <div className="space-y-1.5">
                  <div
                    className="flex h-6 items-end gap-1"
                    role="meter"
                    aria-label="Microphone test level"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={Math.round(micTest.level * 100)}
                  >
                    {Array.from({ length: 18 }).map((_, index) => {
                      const height = Math.max(12, Math.min(100, (0.15 + micTest.level * 2.4) * 100));
                      return (
                        <span
                          key={index}
                          style={{ height: `${height}%` }}
                          className={`flex-1 rounded-full transition-[height] duration-75 ${
                            micTest.level > 0.05 ? 'bg-teal-300' : 'bg-teal-400/25'
                          }`}
                        />
                      );
                    })}
                  </div>
                  <p className="text-[11px] text-teal-200">
                    {micTest.level > 0.05
                      ? 'We can hear you — microphone is working.'
                      : 'Say a few words to see the level meter move.'}
                  </p>
                </div>
              )}
              {micTest.error === 'denied' && (
                <p className="text-[11px] text-amber-300">
                  Mic permission was declined or unavailable — Text Mode works everywhere.
                </p>
              )}
              {micTest.error === 'unsupported' && (
                <p className="text-[11px] text-amber-300">
                  No microphone device could be checked here — Text Mode works smoothly.
                </p>
              )}
            </div>
          </div>
        </section>

        {/* Privacy & Data Reset */}
        <section className="echo-glass rounded-3xl p-6 space-y-5">
          <div className="flex items-center gap-2">
            <Shield className="h-5 w-5 text-amber-300" aria-hidden="true" />
            <h2 className="font-display text-lg font-bold text-white">Privacy & Local Data</h2>
          </div>

          <p className="text-xs leading-relaxed text-slate-300">
            In this 6-hour prototype, progress is saved anonymously in your browser’s local
            storage. Raw microphone audio is never stored.
          </p>

          <label className="flex items-start justify-between gap-3 rounded-2xl border border-slate-800 bg-slate-900/60 p-4 text-sm cursor-pointer">
            <div>
              <span className="font-medium text-white">Save conversation transcripts locally</span>
              <p className="mt-0.5 text-xs text-slate-400">
                Off by default. Turn on only if you want your Skill Journal to retain past lines.
              </p>
            </div>
            <input
              type="checkbox"
              checked={profile.settings.saveTranscripts}
              onChange={(e) => onUpdateSettings({ saveTranscripts: e.target.checked })}
              className="mt-1 h-4 w-4 accent-teal-400"
            />
          </label>

          <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-4 space-y-3">
            <p className="text-xs text-rose-100">
              Delete all local XP, completed missions, badges, and saved journal history from this
              browser.
            </p>
            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="inline-flex items-center gap-2 rounded-xl border border-rose-400/50 bg-rose-500/20 px-4 py-2 text-xs font-semibold text-rose-100 hover:bg-rose-500/30"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                <span>Reset / Delete Local Data</span>
              </button>
            ) : (
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onResetAllData();
                    setConfirmReset(false);
                  }}
                  className="rounded-xl bg-rose-500 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-400"
                >
                  Confirm Delete All Progress
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="rounded-xl border border-slate-700 px-4 py-2 text-xs text-slate-300 hover:bg-slate-800"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Achievements & Practice History */}
      <section className="echo-glass rounded-3xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <History className="h-5 w-5 text-teal-300" aria-hidden="true" />
            <h2 className="font-display text-lg font-bold text-white">
              Practice History & Badges
            </h2>
          </div>
          <span className="text-sm font-semibold text-amber-300">{profile.xp} Total XP</span>
        </div>

        <div className="flex flex-wrap gap-2">
          {profile.achievements.length === 0 ? (
            <p className="text-xs text-slate-400">
              Complete your first mission to earn Echo City badges!
            </p>
          ) : (
            profile.achievements.map((ach) => (
              <span
                key={ach.id}
                className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/30 bg-amber-400/10 px-3 py-1 text-xs font-medium text-amber-100"
              >
                <Award className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
                {ach.title}
              </span>
            ))
          )}
        </div>

        <div className="space-y-3">
          {profile.sessionHistory.length === 0 ? (
            <p className="rounded-2xl border border-slate-800 bg-slate-900/50 p-4 text-sm text-slate-400">
              No completed sessions recorded yet. Start with The Café or The Auditorium on the City
              Map.
            </p>
          ) : (
            profile.sessionHistory.map((item) => (
              <div
                key={item.sessionId}
                className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4 text-sm space-y-1.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-semibold text-white">
                    {item.missionTitle}{' '}
                    <span className="text-xs font-normal capitalize text-slate-400">
                      ({item.difficulty} • {item.completionStatus})
                    </span>
                  </p>
                  <span className="text-xs text-slate-400">
                    {new Date(item.completedAt).toLocaleString()}
                  </span>
                </div>
                <p className="text-xs text-teal-200">Strength: {item.strength}</p>
                <p className="text-xs text-amber-200">Next step: {item.nextStep}</p>
                {item.playerReflection && (
                  <p className="text-xs italic text-slate-300">
                    Reflection: “{item.playerReflection}”
                  </p>
                )}
              </div>
            ))
          )}
        </div>
      </section>
    </main>
  );
}
