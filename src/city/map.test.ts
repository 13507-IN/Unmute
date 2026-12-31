import { describe, expect, it } from 'vitest';
import { appearance } from './appearance';
import { placePin } from './pinLayout';
import { createDefaultProfile } from '../engine/storage';
import { beginStory, playStoryTurn } from './journey';
import { newJourney } from './story';

describe('Echo City map', () => {
  it('uses the original student colors for older profiles and invalid options', () => {
    const original = { skin: 'Peach', hair: 'Espresso', jacket: 'Sunflower' };
    expect(appearance()).toEqual(original);
    expect(appearance(JSON.parse('{"hair":"constructor","jacket":"Red","skin":"Honey"}')))
      .toEqual({ ...original, skin: 'Honey' });
  });

  it('keeps appearance and lighting through the first quest without extra XP', () => {
    const avatar = appearance({ skin: 'Bronze', hair: 'Copper', jacket: 'Blue' });
    const player = beginStory({ ...createDefaultProfile(), avatar, nightMode: true });
    const reply = playStoryTurn(player, newJourney(), 'Hello Jules!');
    if (reply.type !== 'reply') throw Error('Expected a follow-up');
    const result = playStoryTurn(beginStory(reply.player), reply.player.journey!, 'I like music.');
    expect(result).toMatchObject({ type: 'complete', player: { avatar, nightMode: true, xp: 100 } });
  });

  it('keeps the active portrait clear of zoom controls on narrow screens', () => {
    const anchor = { x: 173, y: 275, w: 102, h: 58 };
    const phone = { w: 320, h: 640 };
    const buttons = { x: 220, y: 160, w: 90, h: 160 };
    const pin = placePin(anchor, phone, [buttons], true);
    expect(pin).toBeDefined();
    expect(pin!.x + pin!.w).toBeLessThan(buttons.x);
    expect(placePin(anchor, phone, [buttons], false)).toBeUndefined();
    expect(placePin(anchor, phone, [], true)).toEqual({ ...anchor, x: 122, y: 217 });
  });

  it('hides labels behind panels and outside the camera', () => {
    const screen = { w: 390, h: 844 };
    const panel = { x: 12, y: 540, w: 366, h: 220 };
    const label = { x: 192, y: 685, w: 134, h: 72 };
    expect(placePin(label, screen, [panel], true)).toBeUndefined();
    expect(placePin({ ...label, x: -5 }, screen, [], true)).toBeUndefined();
  });
});
