import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  ArrowRight,
  BookOpen,
  Check,
  ChevronRight,
  CircleHelp,
  Clapperboard,
  Coffee,
  Flag,
  GraduationCap,
  Heart,
  Landmark,
  House,
  LocateFixed,
  Minus,
  Plus,
  Footprints,
  FastForward,
  Waves,
  LockKeyhole,
  Map as MapIcon,
  MapPin,
  MessageCircle,
  Mic,
  Pause,
  Play,
  Send,
  Settings,
  Sparkles,
  Square,
  Star,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  X,
  Youtube,
} from 'lucide-react';
import { useSpeechIO } from '../hooks/useSpeechIO';
import { newSessionId, newTurnId } from '../engine/storage';
import { sendDialogueTurn } from '../services/apiClient';
import type { PlayerProfile } from '../types/game';
import { playMissionCompleteSfx, playObjectiveSfx } from '../utils/soundEffects';
import { beginStory, playStoryTurn, techniques } from './journey';
import {
  cityMission,
  playedTurns,
  stateFor,
  mayor,
  newJourney,
  places,
  portrait,
  residents,
  roles,
  storyAt,
  type Place,
  type Resident,
} from './story';
import '@fontsource-variable/nunito';
import './city.css';
import { stopNames, walkingRoute, type Stop } from './streets';
import type { TownMap } from './renderer';
import { homes } from './home';

type Panel = 'talk' | 'journey' | 'people' | 'rewards' | 'done' | 'travel' | Place;
const pins = {
  Campus: GraduationCap,
  Café: Coffee,
  Studio: Clapperboard,
  'City Hall': Landmark,
  Home: House,
  Riverside: Waves,
};
const compact = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 });

function Student() {
  return (
    <svg viewBox="0 0 80 80" aria-hidden="true">
      <circle cx="40" cy="40" r="40" fill="#80d4e3" />
      <path d="M6 80Q9 56 39 58T74 80" fill="#344769" />
      <path d="M13 80Q11 60 38 55Q68 58 68 80" fill="#ffb632" />
      <path d="M28 57L40 73L52 57" fill="#fff3c9" />
      <rect x="33" y="45" width="15" height="19" rx="7" fill="#de8356" />
      <path d="M18 40Q6 16 23 12Q22 8 21 7Q26 9 33 8Q56 1 62 17Q73 20 63 43" fill="#36263b" />
      <g fill="#ffbf88">
        <circle cx="18" cy="41" r="6" />
        <circle cx="62" cy="41" r="6" />
        <rect x="20" y="16" width="40" height="42" rx="19" />
      </g>
      <path d="M17 40Q23 34 25 25Q37 30 47 20Q49 28 60 33L63 23L51 12L28 12L16 22" fill="#402e40" />
      <path d="M25 17Q36 10 46 13" fill="none" stroke="#66414a" strokeWidth="3" strokeLinecap="round" />
      <g fill="#332838">
        <ellipse cx="31" cy="38" rx="2.4" ry="3.4" />
        <ellipse cx="50" cy="38" rx="2.4" ry="3.4" />
        <path d="M34 46Q41 49 47 46Q41 57 34 46" />
      </g>
      <path d="M22 62L27 80M58 62L54 80" stroke="#384766" strokeWidth="6" />
    </svg>
  );
}

function Overlay({ title, close, children }: { title: string; close: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const node = ref.current!;
    node.showModal();
    return () => node.close();
  }, []);
  return (
    <dialog ref={ref} aria-label={title} onCancel={close} className="town-panel">
      <header>
        <h2>{title}</h2>
        <button aria-label="Close" onClick={close}>
          <X />
        </button>
      </header>
      {children}
    </dialog>
  );
}

interface Props {
  profile: PlayerProfile;
  aiAvailable: boolean;
  save: (profile: PlayerProfile) => void;
  practice: () => void;
  settings: () => void;
  toggleMute: () => void;
}

export function CityScreen({ profile, save, practice, settings, toggleMute, aiAvailable }: Props) {
  const [live, setLive] = useState(false);
  const host = useRef<HTMLDivElement>(null);
  const map = useRef<TownMap | null>(null);
  const [ready, setReady] = useState(false);
  const here: Stop =
    profile.cityStop && stopNames.includes(profile.cityStop) ? profile.cityStop : 'Riverside';
  const [walking, setWalking] = useState<Stop | null>(null);
  const [touring, setTouring] = useState(here === 'Home');
  const [meters, setMeters] = useState(0);
  const latest = useRef(profile);
  latest.current = profile;
  const [panel, open] = useState<Panel | null>(null);
  const [failed, setFailed] = useState(false);
  const [reward, setReward] = useState({
    line: '',
    bonds: 0,
    members: 0,
    followers: 0,
    npc: 'Jules' as Resident,
    skill: '',
    achievement: '',
  });
  const progress = profile.journey ?? newJourney();
  const level = Math.min(progress.chapter, mayor);
  const home = homes[level];
  const townStage = level >= mayor ? mayor : level >= 5 ? 5 : level >= 3 ? 3 : 0;
  const story = storyAt(progress);
  const muted = !profile.settings.sfxVolume && !profile.settings.voiceVolume;
  const reduced =
    profile.settings.reducedMotion || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  useEffect(() => {
    if (failed) return;
    let alive = true;
    const fallback = () => {
      if (alive) {
        setFailed(true);
        setReady(false);
        setWalking(null);
      }
    };
    import('./renderer')
      .then(({ renderTown }) => {
        if (!alive) return;
        const current = latest.current.cityStop;
        map.current = renderTown(
          host.current!,
          townStage,
          reduced,
          fallback,
          current && stopNames.includes(current) ? current : 'Riverside',
        );
        const saved = latest.current.journey ?? newJourney();
        map.current.upgrade(Math.min(saved.chapter, mayor));
        map.current.guide(storyAt(saved).place);
        map.current.viewHome(current === 'Home');
        setReady(true);
      })
      .catch(fallback);
    return () => {
      alive = false;
      map.current?.dispose();
      map.current = null;
    };
  }, [failed, townStage, reduced]);
  useEffect(() => map.current?.guide(story.place), [story.place]);
  useEffect(() => map.current?.upgrade(level), [level]);
  function tour(enabled: boolean) {
    setTouring(enabled);
    map.current?.viewHome(enabled);
  }
  function visit(to: Stop, action: Panel | null = null) {
    if (walking) return;
    open(null);
    if (touring) tour(false);
    function arrive() {
      const next = { ...latest.current, cityStop: to };
      save(action === 'talk' ? beginStory(next) : next);
      setWalking(null);
      if (to === 'Home') tour(true);
      open(action);
    }
    if (!map.current || to === here) {
      map.current?.center();
      arrive();
      return;
    }
    setMeters(Math.ceil(walkingRoute(here, to).length * 2));
    setWalking(to);
    map.current.travel(to, setMeters, arrive);
  }
  function talk() {
    visit(story.place, 'talk');
  }
  const close = () => open(null);
  const people = Object.keys(residents) as Resident[];
  const contacts = Object.keys(progress.bonds).length;
  const title =
    progress.chapter < mayor
      ? 'Chapter ' + String(progress.chapter + 1).padStart(2, '0')
      : 'Council request ' + (progress.chapter - mayor + 1);
  const role = roles[level];
  return (
    <main className="town">
      <div className="town-view" ref={host} aria-hidden="true" />
      <header className="town-head">
        <button className="town-profile town-paper" onClick={() => open('journey')}>
          <Student />
          <span>
            <b>{role}</b>
            <span className="town-level">
              Lv. {level + 1} <small>{profile.xp.toLocaleString()} XP</small>
            </span>
            <span className="town-meter">
              <i
                style={{
                  width:
                    (level === mayor
                      ? 100
                      : ((level + playedTurns(progress).length / story.beats.length) / mayor) * 100) +
                    '%',
                }}
              />
            </span>
          </span>
        </button>
        <h1>
          <MapPin size={22} fill="#ffbe47" />
          Echo City
        </h1>
        <div className="town-resources">
          <button
            onClick={() => open('people')}
            className="town-paper"
            title="Connections"
            aria-label={contacts + ' connections'}
          >
            <Heart fill="#f87382" />
            {contacts}
          </button>
          <button
            onClick={() => open('people')}
            className="town-paper"
            title="Community members"
            aria-label={progress.members + ' members'}
          >
            <Users fill="#6ec6aa" />
            {compact.format(progress.members)}
          </button>
          <button
            onClick={() => open('people')}
            className="town-paper"
            title="Channel followers"
            aria-label={progress.followers + ' followers'}
          >
            <Youtube fill="#fc6655" />
            {compact.format(progress.followers)}
          </button>
          <button
            onClick={toggleMute}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            className="town-paper"
          >
            {muted ? <VolumeX /> : <Volume2 />}
          </button>
          <button onClick={settings} aria-label="Journal and settings" className="town-paper">
            <Settings />
          </button>
        </div>
      </header>

      {stopNames.map((place) => {
        const Icon = pins[place];
        const active = story.place === place;
        const locked =
          !active &&
          progress.chapter <
            { Campus: 0, Café: 1, Studio: 4, 'City Hall': 8, Home: 0, Riverside: 0 }[place];
        const scenic = place === 'Home' || place === 'Riverside';
        return (
          <button
            key={place}
            data-place={place}
            data-active={active}
            className="town-pin"
            disabled={!!walking}
            title={here === place ? 'You are here' : 'Walk to ' + place}
            onClick={() => visit(place, active ? 'talk' : scenic ? null : place)}
          >
            <span>
              <Icon size={20} />
              {place === 'Home' ? 'My home' : place}
              {active ? (
                <span className="town-alert">!</span>
              ) : locked ? (
                <LockKeyhole size={14} />
              ) : null}
            </span>
          </button>
        );
      })}

      <aside className="town-tools" aria-label="Map controls">
        <button className="town-paper route-list" disabled={!!walking} onClick={() => open('travel')}>
          <Footprints size={21} />
          Travel
        </button>
        {ready && (
          <div className="town-paper">
            <button
              disabled={!!walking}
              aria-label="Zoom in"
              title="Zoom in (+)"
              onClick={() => map.current?.magnify(1.25)}
            >
              <Plus />
            </button>
            <button
              disabled={!!walking}
              aria-label="Zoom out"
              title="Zoom out (−)"
              onClick={() => map.current?.magnify(0.8)}
            >
              <Minus />
            </button>
            <button
              aria-label="Center on player"
              title="Center on player (Home)"
              disabled={!!walking}
              onClick={() => map.current?.center()}
            >
              <LocateFixed />
            </button>
          </div>
        )}
      </aside>
      {walking ? (
        <section className="quest town-paper walk-progress">
          <h2>Walking to {walking}</h2>
          <p>{meters} m left</p>
          <button className="town-cta" onClick={() => map.current?.finish()}>
            <FastForward />
            Skip walk
          </button>
        </section>
      ) : touring ? (
        <section className="quest town-paper home-card" aria-label="My home">
          <div className="quest-meta">
            <span>
              <House size={16} /> My home
            </span>
            Lv. {level + 1} / {homes.length}
          </div>
          <h2>{home.name}</h2>
          <p>{home.addition}</p>
          <div className="home-levels" aria-hidden="true">
            {homes.map((item, i) => (
              <i key={item.name} data-earned={i <= level} />
            ))}
          </div>
          <small>
            {level < mayor
              ? 'Next at ' + roles[level + 1] + ' · ' + homes[level + 1].addition
              : 'All nine home upgrades earned.'}
          </small>
          <button className="town-cta" onClick={() => tour(false)}>
            Back to map <ArrowRight size={20} />
          </button>
        </section>
      ) : (
        <section className="quest town-paper">
          <div className="quest-meta">
            <span>
              <Star size={16} fill="#ffbd32" /> Main quest
            </span>
            {title}
          </div>
          <h2>{story.title}</h2>
          <p>{story.task}</p>
          <button className="town-cta" onClick={talk}>
            {here !== story.place ? (
              <>
                <Footprints size={20} />
                Walk to {story.place} · {Math.ceil(walkingRoute(here, story.place).length * 2)} m
              </>
            ) : (
              <>
                <MessageCircle size={20} />
                {progress.started ? 'Continue with ' : 'Talk to '}
                {story.npc}
              </>
            )}
            <ArrowRight size={21} />
          </button>
        </section>
      )}
      <nav className="town-dock town-paper" aria-label="Game menu">
        <button onClick={() => open('journey')}>
          <MapIcon fill="#78c9ab" />
          Journey
        </button>
        <button onClick={() => open('people')}>
          <Users fill="#8ecaff" />
          People
        </button>
        <button onClick={() => open('rewards')}>
          <Trophy fill="#ffbd42" />
          Badges
        </button>
        <button onClick={practice}>
          <BookOpen fill="#c7a9e7" />
          Practice
        </button>
      </nav>

      {panel === 'travel' && (
        <Overlay title="Travel around Echo City" close={close}>
          <p>
            You're at {here}. Pick a stop to walk there. The gold trail leads to your next conversation.
          </p>
          {stopNames.map((stop) => {
            const Pin = pins[stop];
            return (
              <button key={stop} className="town-row town-stop" onClick={() => visit(stop)}>
                <Pin />
                <div>
                  <b>{stop === 'Home' ? 'My home' : stop}</b>
                  {stop === 'Home' && (
                    <small>
                      {home.name} · Lv. {level + 1}
                    </small>
                  )}
                  {story.place === stop && <small>Current quest · {story.npc}</small>}
                </div>
                {stop === here ? 'Here' : Math.ceil(walkingRoute(here, stop).length * 2) + ' m'}
                <ChevronRight size={17} />
              </button>
            );
          })}
          <p className="town-tip">
            {failed
              ? '3D unavailable. Choose a stop for instant travel.'
              : 'Drag or use the arrow keys to pan. Use + and − to zoom. Press Home to find your character.'}
          </p>
        </Overlay>
      )}
      {panel === 'talk' && (
        <Conversation
          profile={profile}
          close={close}
          save={save}
          aiAvailable={aiAvailable}
          live={live}
          setLive={setLive}
          finish={(player, line, skill) => {
            const next = player.journey!;
            setReward({
              line,
              skill,
              achievement: story.beats[story.beats.length - 1].goal,
              npc: story.npc,
              bonds: next.bonds[story.npc]! - (progress.bonds[story.npc] ?? 0),
              followers: next.followers - progress.followers,
              members: next.members - progress.members,
            });
            save(player);
            open('done');
          }}
        />
      )}
      {panel === 'done' && (
        <Overlay
          title={progress.chapter > mayor ? 'Request resolved' : role + ' unlocked!'}
          close={close}
        >
          <div className="town-person">
            <img src={portrait(reward.npc)} alt="" />
            <div>
              <b>{reward.npc}</b>
              <p>{reward.line}</p>
            </div>
          </div>
          <div className="town-prizes">
            <span>
              <Star fill="#ffc743" />
              +100 XP
            </span>
            <span>
              <Heart fill="#fa8182" />+{reward.bonds} bond
            </span>
            {reward.members > 0 && (
              <span>
                <Users />+{reward.members} members
              </span>
            )}
            {reward.followers > 0 && (
              <span>
                <Youtube />+{reward.followers.toLocaleString()} followers
              </span>
            )}
          </div>
          <div className="town-row">
            <Check />
            <div>
              <b>{reward.achievement}</b>
              <small>+50 XP for starting · +50 XP for finishing</small>
            </div>
          </div>
          {progress.chapter <= mayor && (
            <button className="town-row town-stop home-reward" onClick={() => visit('Home')}>
              <House />
              <div>
                <b>Home upgraded · {home.name}</b>
                <small>{home.addition} Visit home</small>
              </div>
              <ChevronRight />
            </button>
          )}
          {reward.bonds > 1 && (
            <p>
              <strong>{reward.skill || 'Conversation bonus'}</strong> · {reward.bonds - 1} extra bond{' '}
              {reward.bonds === 2 ? 'point' : 'points'}
              {reward.members > 0 ? ' and ' + (reward.bonds - 1) * 15 + '% more reach' : ''}.
            </p>
          )}
          <p className="town-tip">
            Next time, try this.{' '}
            {
              (
                techniques.find((t) => !progress.badges.includes(t.name)) ??
                techniques[progress.chapter % techniques.length]
              ).tip
            }
            .
          </p>
          <button className="town-cta" onClick={close}>
            Back to Echo City <ArrowRight />
          </button>
        </Overlay>
      )}
      {panel === 'journey' && (
        <Overlay title="Journey to mayor" close={close}>
          <p>
            Complete conversations to advance. Keep serving residents as mayor for as long as you like.
          </p>
          {roles.map((name, i) => (
            <div className="town-row" key={name} data-current={i === level}>
              {i < level ? <Check /> : i === level ? <Flag /> : <LockKeyhole />}
              <div>
                <b>{name}</b>
                <small>
                  {i === mayor ? 'Ongoing council requests' : storyAt({ ...progress, chapter: i }).title}
                </small>
                <small>
                  <House size={12} className="inline" /> {homes[i].name}
                </small>
              </div>
              {i === level && <strong>You</strong>}
            </div>
          ))}
          <button disabled={!!walking} className="town-cta" onClick={talk}>
            {story.title}
            <ArrowRight />
          </button>
        </Overlay>
      )}
      {panel === 'people' && (
        <Overlay title="Your community" close={close}>
          <p>
            {contacts} connections · {progress.members.toLocaleString()} members
          </p>
          <div className="town-row">
            <Youtube fill="#ff826a" />
            <div>
              <b>Echo City Stories</b>
              <small>
                {level < 5
                  ? 'Launch your YouTube channel in chapter 5'
                  : progress.followers.toLocaleString() +
                    ' followers · ' +
                    (level >= 7 ? 'Harbor Supply partner' : 'Independent channel')}
              </small>
            </div>
          </div>
          {people.map((name) => (
            <div className="town-row" key={name}>
              <img src={portrait(name)} alt="" />
              <div>
                <b>{name}</b>
                <small>{residents[name]}</small>
              </div>
              <span>
                {progress.bonds[name]
                  ? (progress.bonds[name]! >= 4
                      ? 'Close friend'
                      : progress.bonds[name]! >= 2
                        ? 'Friend'
                        : 'Acquaintance') +
                    ' · ' +
                    progress.bonds[name]
                  : 'Yet to meet'}
              </span>
            </div>
          ))}
          <p>
            Each completed chat adds one bond point. A conversation technique adds one more per turn and
            brings more people to your projects.
          </p>
        </Overlay>
      )}
      {panel === 'rewards' && (
        <Overlay title="Conversation badges" close={close}>
          <p>
            {progress.badges.length} of {techniques.length} techniques used. Try one in any relevant
            reply to deepen a connection.
          </p>
          {techniques.map((t) => (
            <div key={t.name} className="town-row">
              {progress.badges.includes(t.name) ? <Trophy fill="#ffcb47" /> : <LockKeyhole />}
              <div>
                <b>{t.name}</b>
                <small>{t.tip}</small>
              </div>
            </div>
          ))}
          {progress.history.length > 0 && (
            <>
              <h3>Recent achievements</h3>
              {progress.history.map((entry, i) => (
                <div key={i} className="town-row">
                  <Check />
                  {entry}
                </div>
              ))}
            </>
          )}
        </Overlay>
      )}
      {panel && places.includes(panel as Place) && (
        <Overlay title={panel} close={close}>
          {roles.slice(0, mayor).map((_, chapter) => {
            const visit = storyAt({ ...progress, chapter });
            return (
              visit.place === panel && (
                <div key={chapter} className="town-row">
                  {chapter < level ? <Check /> : <LockKeyhole />}
                  <div>
                    <b>{visit.title}</b>
                    <small>
                      Chapter {chapter + 1} · {visit.npc}
                    </small>
                  </div>
                </div>
              )
            );
          })}
          <button className="town-cta" onClick={talk}>
            Current quest · {story.place}
            <ChevronRight />
          </button>
        </Overlay>
      )}
    </main>
  );
}

interface ChatProps extends Pick<Props, 'profile' | 'save' | 'aiAvailable'> {
  live: boolean;
  setLive: (enabled: boolean) => void;
  close: () => void;
  finish: (player: PlayerProfile, line: string, skill: string) => void;
}
function Conversation({ profile, save, close, finish, aiAvailable, live, setLive }: ChatProps) {
  const [sessionId] = useState(newSessionId);
  const [waiting, setWaiting] = useState(false);
  const [aiLine, setAiLine] = useState('');
  const pending = useRef<AbortController | null>(null);
  useEffect(() => () => pending.current?.abort(), []);
  const p = profile.journey!;
  const story = storyAt(p);
  const [draft, edit] = useState('');
  const [note, setNote] = useState('');
  const [paused, pause] = useState(false);
  const input = useRef<HTMLTextAreaElement>(null);
  const {
    isSupported,
    isListening,
    isSpeaking,
    liveTranscript,
    stopSpeaking,
    speakText,
    startListening,
    stopListening,
    abortListening,
    micError,
    setMicError,
  } = useSpeechIO(profile.settings);
  const index = playedTurns(p).length;
  const beat = story.beats[index];
  const line = aiLine || story.prompts[index];
  function insert(value: string) {
    edit(value.slice(0, 600));
    setNote('');
    input.current?.focus();
  }
  async function send() {
    if (isListening || !draft.trim() || pending.current) return;
    const result = playStoryTurn(profile, p, draft);
    stopSpeaking();
    if (result.type === 'hint') return beat.hint ? setNote(result.text) : insert(result.text);
    if (result.type === 'pause') {
      pause(true);
      edit('');
      setNote(result.text);
      return;
    }
    if (result.type === 'retry') return setNote(result.text);
    let text = result.text;
    let fallback = false;
    if (live && aiAvailable) {
      const controller = new AbortController();
      pending.current = controller;
      setWaiting(true);
      const mission = cityMission(p);
      const state = stateFor(index);
      const turnId = newTurnId();
      try {
        const { response } = await sendDialogueTurn({
          mission,
          externalSignal: controller.signal,
          request: {
            sessionId,
            turnId,
            missionId: mission.id,
            state,
            difficulty: profile.difficulty,
            transcript: draft,
            selectedTopic: p.focus,
          },
        });
        if (controller.signal.aborted) return;
        if (
          response.source === 'ai' &&
          response.turnId === turnId &&
          response.proposedTransition === mission.fallbackScript[state].proposedTransition &&
          typeof response.npcText === 'string' &&
          response.npcText.trim()
        ) {
          text = response.npcText;
        } else fallback = true;
      } catch {
        if (controller.signal.aborted) return;
        fallback = true;
      } finally {
        if (!controller.signal.aborted) {
          pending.current = null;
          setWaiting(false);
        }
      }
      if (fallback) setLive(false);
    }
    if (result.type === 'complete') {
      playMissionCompleteSfx(profile.settings.sfxVolume);
      finish(
        result.player,
        (live && aiAvailable && !fallback ? 'Live AI · ' : 'Scripted practice · ') + text,
        result.skill ?? '',
      );
    } else if (result.type === 'reply') {
      playObjectiveSfx(profile.settings.sfxVolume);
      save(result.player);
      insert('');
      setAiLine(live && !fallback ? text : '');
      if (fallback) setNote('AI unavailable. Scripted practice resumed. Enable live replies to retry.');
      else if (result.skill) setNote(result.skill + ' · Extra bond earned');
      if (profile.settings.autoSpeak) speakText(text, undefined, story.npc);
    }
  }
  return (
    <Overlay title={story.title} close={close}>
      {paused ? (
        <>
          <p>{note}</p>
          <button className="town-cta" onClick={close}>
            Back to city
          </button>
        </>
      ) : (
        <>
          <div className="town-label">
            {story.place} · {aiLine ? 'Live AI' : 'Scripted practice'} · {index + 1}/{story.beats.length}
            {beat.prompt && <span className="challenge-tag">Challenge</span>}
          </div>
          <div className="town-person" aria-live="polite">
            <img src={portrait(story.npc)} alt="" />
            <div>
              <b>{story.npc}</b> · {residents[story.npc]}
              <p>{line}</p>
            </div>
            {profile.settings.voiceVolume > 0 && (
              <button
                disabled={isListening}
                aria-label={isSpeaking ? 'Stop playback' : 'Read aloud'}
                onClick={() => (isSpeaking ? stopSpeaking() : speakText(line, undefined, story.npc))}
              >
                {isSpeaking ? <Square size={18} /> : <Play size={18} />}
              </button>
            )}
          </div>
          <fieldset disabled={waiting}>
            <label htmlFor="town-reply">
              <Sparkles size={18} />
              {beat.goal}
            </label>
            {beat.requirements ? (
              <ul className="challenge-goals">
                {beat.requirements.map(([label, match]) => (
                  <li key={label} data-met={match.test(draft)}>
                    {match.test(draft) ? <Check size={14} /> : <span aria-hidden="true">○</span>}
                    {label}
                  </li>
                ))}
              </ul>
            ) : (
              <small className="town-bonus">
                Optional ·{' '}
                {techniques[index ? (p.chapter === 0 ? 0 : 3) : p.chapter % 2 === 0 ? 1 : 0].tip} for +1
                bond.
              </small>
            )}
            <textarea
              id="town-reply"
              ref={input}
              maxLength={600}
              rows={3}
              placeholder="Type your reply…"
              value={draft}
              onChange={(e) => edit(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  send();
                }
              }}
            />
            <div className="town-options">
              <button
                disabled={isListening}
                onClick={() => (beat.hint ? setNote(beat.hint) : insert(beat.example))}
              >
                <CircleHelp size={16} />
                {beat.hint ? 'Get a hint' : 'Use example'}
              </button>
              {p.chapter === 0 && index === 1 && (
                <button onClick={() => insert('I like music! What do you play?')}>Music example</button>
              )}
              {isSupported && (
                <button
                  onClick={() => {
                    if (isListening) return stopListening();
                    stopSpeaking();
                    setMicError(null);
                    startListening((text) => {
                      if (text.trim()) insert((draft + ' ' + text).trim());
                      else setNote('No words captured. Try again or type below.');
                    });
                  }}
                >
                  {isListening ? <Square size={16} /> : <Mic size={16} />}{' '}
                  {isListening ? 'Stop' : 'Use mic'}
                </button>
              )}
              {isListening && <button onClick={abortListening}>Cancel</button>}
            </div>
            <small aria-live="polite">
              {waiting
                ? 'Waiting for ' + story.npc + '…'
                : isListening
                  ? 'Recording… ' + liveTranscript
                  : micError ||
                    note ||
                    (!isSupported
                      ? 'Mic unavailable. You can type every reply.'
                      : 'Your browser may process speech online. Edit before sending.')}
            </small>
            {aiAvailable && (
              <label className="town-live">
                <input type="checkbox" checked={live} onChange={(e) => setLive(e.target.checked)} />
                Send replies to live AI for this journey
              </label>
            )}
          </fieldset>
          <div className="town-actions">
            <button onClick={close}>
              <Pause size={16} />
              Pause
            </button>
            <button
              className="town-cta"
              disabled={waiting || isListening || !draft.trim()}
              onClick={send}
            >
              Send reply <Send size={18} />
            </button>
          </div>
        </>
      )}
    </Overlay>
  );
}
