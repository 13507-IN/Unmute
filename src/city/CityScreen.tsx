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
  Moon,
  Pencil,
  Sun,
  ChevronDown,
  ChevronUp,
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
import { Avatar, Wardrobe } from './Avatar';
import { appearance } from './appearance';
import { homes } from './home';

type Panel = 'wardrobe' | 'talk' | 'journey' | 'people' | 'rewards' | 'done' | 'travel' | Place;
const pins = {
  Campus: GraduationCap,
  Café: Coffee,
  Studio: Clapperboard,
  'City Hall': Landmark,
  Home: House,
  Riverside: Waves,
};
const compact = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 });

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
  const [compactQuest, setCompactQuest] = useState(false);
  const night = profile.nightMode === true;
  const [live, setLive] = useState(false);
  const host = useRef<HTMLDivElement>(null);
  const map = useRef<TownMap | null>(null);
  const [ready, setReady] = useState(false);
  const here: Stop =
    profile.cityStop && stopNames.includes(profile.cityStop) ? profile.cityStop : 'Riverside';
  const [walking, setWalking] = useState<{ to: Stop; distance: number } | null>(null);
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
  const story = storyAt(progress);
  const replies = playedTurns(progress).length;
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
        const saved = latest.current.journey ?? newJourney();
        const savedLevel = Math.min(saved.chapter, mayor);
        map.current = renderTown(
          host.current!,
          savedLevel,
          reduced,
          fallback,
          current && stopNames.includes(current) ? current : 'Riverside',
        );
        map.current.upgrade(savedLevel);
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
  }, [failed, reduced]);
  useEffect(() => {
    if (ready) map.current?.dress(appearance(profile.avatar));
  }, [ready, profile.avatar]);
  useEffect(() => {
    if (ready) map.current?.night(night);
  }, [ready, night]);
  useEffect(() => {
    const card = host.current?.parentElement?.querySelector('.quest');
    if (!ready || !card) return;
    const observer = new ResizeObserver(() => map.current?.layout());
    observer.observe(card);
    return () => observer.disconnect();
  }, [ready, walking, touring]);
  useEffect(() => map.current?.guide(story.place), [story.place]);
  useEffect(() => map.current?.upgrade(level), [level]);
  function tour(enabled: boolean) {
    setTouring(enabled);
    map.current?.viewHome(enabled);
  }
  function visit(to: Stop, action: Panel | null = null) {
    if (walking) return;
    open(null);
    setCompactQuest(false);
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
    const distance = Math.ceil(walkingRoute(here, to).length * 2);
    setMeters(distance);
    setWalking({ to, distance });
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
      ? 'Chapter ' + (progress.chapter + 1)
      : 'Council request ' + (progress.chapter - mayor + 1);
  const role = roles[level];
  return (
    <main className="town" data-night={night && ready} data-rendered={ready}>
      <div className="town-view" ref={host} aria-hidden="true" />
      <header className="town-head">
        <div className="town-profile town-paper">
          <button className="town-edit" onClick={() => open('wardrobe')} aria-label="Customize avatar" title="Customize avatar">
            <Avatar look={appearance(profile.avatar)} />
            <Pencil size={22} aria-hidden="true" />
          </button>
          <button className="town-rank" onClick={() => open('journey')} title="Journey to mayor">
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
                      : ((level + replies / story.beats.length) / mayor) * 100) +
                    '%',
                }}
              />
            </span>
          </button>
        </div>
        <h1>
          <MapPin size={24} fill="#ffbe47" />
          Echo City
        </h1>
        <div className="town-resources">
          <button
            onClick={() => open('people')}
            className="town-paper town-counts"
            title="Community"
            aria-label={contacts + ' connections, ' + progress.members + ' members, ' + progress.followers + ' followers'}
          >
            <span title="Connections"><Heart fill="#f87382" />{contacts}</span>
            <span title="Community members"><Users fill="#6ec6aa" />{compact.format(progress.members)}</span>
            <span title="Channel followers"><Youtube fill="#fc6655" />{compact.format(progress.followers)}</span>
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
              {active ? (
                <>
                  <Avatar npc={story.npc} />
                  <span className="pin-name">{story.npc}<small>{place}</small></span>
                </>
              ) : (
                <><Icon size={18} />{place === 'Home' ? 'My home' : place}</>
              )}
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
              aria-label={night ? 'Switch to day' : 'Switch to night'}
              title={night ? 'Switch to day' : 'Switch to night'}
              onClick={() => save({ ...profile, nightMode: !night })}
            >
              {night ? <Sun fill="#ffca47" /> : <Moon fill="#9db8ef" />}
            </button>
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
          <h2>Walking to {walking.to}</h2>
          <p>{meters} m left</p>
          <progress
            className="walk-meter"
            value={walking.distance - meters}
            max={walking.distance}
            aria-label="Walk progress"
          />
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
        <section className="quest town-paper" data-compact={compactQuest} aria-label="Main quest">
          <div className="quest-meta">
            <span><Star size={17} fill="#ffbd32" />{title}</span>
            <button aria-expanded={!compactQuest} aria-label={compactQuest ? 'Expand quest' : 'Collapse quest'}
              onClick={() => setCompactQuest(!compactQuest)}>
              {compactQuest ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
            </button>
          </div>
          <h2>{story.title}</h2>
          {!compactQuest && <>
            <p>{replies ? story.beats[replies].goal + '.' : story.task}</p>
            <div className="quest-rewards">
              <span><MessageCircle size={16} />{replies} of {story.beats.length} replies</span>
              <span><Star size={16} fill="#ffbd32" />{progress.started ? '50 XP to finish' : '100 XP available'}</span>
            </div>
          </>}
          <button className="town-cta" onClick={talk}>
            {here !== story.place ? (
              <>
                <Footprints size={20} />
                Walk to {story.place}
                <small>{Math.ceil(walkingRoute(here, story.place).length * 2)} m</small>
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

      {panel === 'wardrobe' && (
        <Overlay title="Your avatar" close={close}>
          <Wardrobe initial={appearance(profile.avatar)} apply={avatar => {
            save({ ...profile, avatar });
            close();
          }} />
        </Overlay>
      )}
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
            <Avatar npc={reward.npc} />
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
          <div className="town-actions">
            <button onClick={close}>Back to city</button>
            <button className="town-cta" onClick={talk}>
              Meet {story.npc} <ArrowRight size={18} />
            </button>
          </div>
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
              <Avatar npc={name} />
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
            {story.place} · {aiLine ? 'Live AI' : 'Scripted practice'} · Reply {index + 1} of {story.beats.length}
            {beat.prompt && <span className="challenge-tag">Challenge</span>}
          </div>
          <div className="reply-steps" aria-hidden="true">
            {story.beats.map((item, i) => <i key={item.goal} data-step={i < index ? 'done' : i === index ? 'active' : 'next'} />)}
          </div>
          <div className="town-person" aria-live="polite">
            <Avatar npc={story.npc} />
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
