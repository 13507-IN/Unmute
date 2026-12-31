import { useState } from 'react';
import { ArrowRight, Check, Shuffle } from 'lucide-react';
import { palettes, type Appearance } from './appearance';
import type { Resident } from './story';

// Use the same faces on the map, in conversation and in the community list.
const locals: Record<Resident, [string, string, string, string]> = {
  Jules: ['#ffbd93', '#873e31', '#3c8490', '#ffe2a2'],
  Mira: ['#d69362', '#422739', '#35886d', '#b6efd9'],
  Leo: ['#ae6540', '#302135', '#ef9937', '#b8ddff'],
  Samira: ['#a75d42', '#392336', '#e88582', '#ffccce'],
  Nadia: ['#f2af82', '#24243e', '#b290dc', '#d9cdff'],
  Priya: ['#bf744d', '#291f32', '#2b749a', '#b3ebeb'],
  Rowan: ['#f2b990', '#dce0e4', '#505574', '#edceac'],
};

export function Avatar({ look, npc }: { look: Appearance; npc?: never } | { npc: Resident; look?: never }) {
  const [skin, hair, jacket, backdrop] = look
    ? [palettes.skin[look.skin], palettes.hair[look.hair], palettes.jacket[look.jacket], '#8edfea']
    : locals[npc];
  const curls = npc === 'Samira' || npc === 'Leo';
  const long = npc === 'Jules' || npc === 'Nadia' || npc === 'Priya';
  const glasses = npc === 'Leo' || npc === 'Rowan' || npc === 'Mira';
  return (
    <svg viewBox="0 0 80 80" className="city-avatar" aria-hidden="true">
      <circle cx="40" cy="40" r="40" fill={backdrop} />
      {long && <path fill={hair} d="M14 39Q9 5 40 5T66 39Q65 52 74 59Q43 78 6 59Q16 51 14 39" />}
      {npc === 'Mira' && <circle fill={hair} cx="54" cy="14" r="14" />}
      <path d="M9 80Q11 57 40 55Q69 57 71 80" fill={jacket} />
      <path d="M27 57L40 74L53 57" fill="#fff8e6" />
      <rect x="33" y="45" width="14" height="19" rx="7" fill={skin} />
      <ellipse cx="40" cy="30" rx="25" ry="24" fill={hair} />
      <g fill={skin}>
        <circle cx="18" cy="39" r="6" />
        <circle cx="62" cy="39" r="6" />
        <rect x="19" y="14" width="42" height="44" rx="20" />
      </g>
      <path fill={hair} d={long
        ? 'M16 39Q6 12 39 6Q70 4 64 40Q56 31 49 17Q44 29 20 32L18 40'
        : 'M17 39Q8 17 24 12L21 7Q30 11 39 6Q68 4 63 40L59 34Q52 30 48 21Q39 30 26 25Q23 35 17 39'} />
      <path d="M28 16Q37 10 46 13" fill="none" stroke="white" opacity=".19" strokeWidth="3" strokeLinecap="round" />
      {curls && [19, 29, 41, 53, 61].map((x, i) =>
        <circle key={x} cx={x} cy={14 + Math.abs(i - 2) * 4} r="9" fill={hair} />)}
      <g fill="#302337">
        <ellipse cx="31" cy="38" rx="2.5" ry="3.6" />
        <ellipse cx="49" cy="38" rx="2.5" ry="3.6" />
        <path d="M34 46Q40 48 46 46Q40 57 34 46" />
      </g>
      <path d="M37 49Q40 47 43 49Q40 53 37 49" fill="#fc887e" />
      <g fill="#f3615c" opacity=".45">
        <ellipse cx="25" cy="44" rx="4" ry="2" />
        <ellipse cx="55" cy="44" rx="4" ry="2" />
      </g>
      {glasses && <g stroke="#302337" strokeWidth="2" fill="none">
        <circle cx="30" cy="38" r="8" /><circle cx="50" cy="38" r="8" /><path d="M38 37H42" />
      </g>}
      {npc === 'Jules' && <path d="M19 23l8-6m-5 9 8-6" stroke="#ffd14d" strokeWidth="3" strokeLinecap="round" />}
      {!npc && <path d="M22 61L27 80M58 61L53 80" stroke="#344769" strokeWidth="6" />}
    </svg>
  );
}

const labels = { skin: 'Skin tone', hair: 'Hair', jacket: 'Jacket' };
const fields = Object.keys(labels) as (keyof Appearance)[];
function pick<T extends object>(palette: T) {
  const keys = Object.keys(palette) as (keyof T)[];
  return keys[Math.floor(Math.random() * keys.length)];
}

export function Wardrobe({ initial, apply }: { initial: Appearance; apply: (look: Appearance) => void }) {
  const [look, setLook] = useState(initial);
  return (
    <>
      <div className="avatar-preview"><Avatar look={look} /></div>
      {fields.map(field => (
        <fieldset className="avatar-colors" key={field}>
          <legend>{labels[field]} · {look[field]}</legend>
          {Object.entries(palettes[field]).map(([name, color]) => (
            <button key={name} aria-label={name} title={name}
              aria-pressed={look[field] === name}
              onClick={() => setLook({ ...look, [field]: name })}>
              <span style={{ backgroundColor: color }}>{look[field] === name && <Check size={17} />}</span>
            </button>
          ))}
        </fieldset>
      ))}
      <div className="town-actions">
        <button onClick={() => setLook({ skin: pick(palettes.skin), hair: pick(palettes.hair), jacket: pick(palettes.jacket) })}>
          <Shuffle size={18} /> Shuffle
        </button>
        <button className="town-cta" onClick={() => apply(look)}>Save look <ArrowRight size={18} /></button>
      </div>
    </>
  );
}
