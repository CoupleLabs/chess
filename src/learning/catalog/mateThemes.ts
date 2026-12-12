import type { MateDepth } from './mateGroups';

// Each pair has one study position and one close-rated variation with a
// different side or finishing piece. The tests replay every scored line.
type Pair = readonly [string, string];
export const mateThemes = {
  backRank: {
    name: '底线杀',
    clue: '对方的王被自己的棋子挡在底线。试着用车或后控制整条横线。',
    pairs: {
      1: [['00eiu', '01qHx'], ['008Nz', '007HB'], ['00all', '01QIH'], ['01e0H', '00vZg'], ['00Hfa', '00BQD'], ['00rTX', '01Dog']],
      2: [['00nS6', '01Siq'], ['00CFp', '0042j'], ['00HAM', '00dYE'], ['00NAM', '00jOm'], ['01I0q', '00aBq']],
      3: [['03QMx', '01749'], ['023Ba', '08MJl'], ['058QD', '02zOY'], ['02w9I', '01S2P'], ['05fKp', '04vgD']],
    },
  },
  smothered: {
    name: '闷杀',
    clue: '对方的王被自己的棋子围住时，马可以越过它们将军。谁能堵住最后的空格？',
    pairs: {
      1: [['0AN77', '05W1D'], ['05imK', '09OLV'], ['08AtT', '04l90'], ['07yWG', '07VlN'], ['08sfY', '08caT'], ['07ZwS', '09KTY']],
      2: [['08zS8', '0GpyZ'], ['0JJuL', '00pER'], ['07bg6', '09YY4']],
      3: [['0IWnA', '1V4tN'], ['0cEHV', '0wZTL'], ['1ZK1x', '1GtIm'], ['0p606', '13XGd'], ['1N6Db', '1QcDl'], ['1eMi4', '0YSzr']],
    },
  },
} as const satisfies Record<string, { name: string; clue: string; pairs: Record<MateDepth, readonly Pair[]> }>;

export type Theme = keyof typeof mateThemes;
export function isTheme(value: string): value is Theme {
  return Object.hasOwn(mateThemes, value);
}

const themes = new Map<string, { name: string; partner: string }>();
for (const { name, pairs } of Object.values(mateThemes)) {
  for (const [example, variation] of Object.values(pairs).flat()) {
    themes.set(example, { name, partner: variation });
    themes.set(variation, { name, partner: example });
  }
}

export function mateTheme(id: string): string | undefined {
  return themes.get(id)?.name;
}

export function partnerId(id: string) {
  return themes.get(id)?.partner;
}
