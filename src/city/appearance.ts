export const palettes = {
  skin: { Peach: '#ffbe88', Sand: '#ffdbbd', Honey: '#df9761', Bronze: '#b96f44', Umber: '#80432f', Cocoa: '#582e27' },
  hair: { Espresso: '#402e40', Chestnut: '#863f30', Copper: '#c7572b', Blonde: '#efb551', Midnight: '#20273c', Silver: '#d8d8e4' },
  jacket: { Sunflower: '#ffb622', Coral: '#fa604e', Lagoon: '#19bda5', Blue: '#418dfa', Berry: '#ee599b', Violet: '#a085fe' },
};

export type Appearance = { [K in keyof typeof palettes]: keyof typeof palettes[K] };

export function appearance(saved?: Appearance): Appearance {
  const { skin, hair, jacket } = saved ?? {};
  return {
    skin: skin && Object.hasOwn(palettes.skin, skin) ? skin : 'Peach',
    hair: hair && Object.hasOwn(palettes.hair, hair) ? hair : 'Espresso',
    jacket: jacket && Object.hasOwn(palettes.jacket, jacket) ? jacket : 'Sunflower',
  };
}
