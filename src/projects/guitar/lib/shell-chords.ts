import { getPitchClass, normalizeMajorKeyName } from './box-shapes';
import { chordNotesFromSymbol, spellDegree } from './chord-symbols';
import { CHORD_FORMULAS } from './chord-types';
import { STRING_TUNING_MIDI } from './constants';
import { getTriadIntervalLabel } from './triad-settings';

export type ShellBass = 6 | 5;
export type ShellQuality = 'maj7' | '7' | 'min7' | 'm7b5';
export type Cadence = 'major' | 'minor' | 'major-IV';

// The letter degree keeps altered tensions spelled correctly, e.g. A♯ for G7♯9.
const TENSIONS = {
  '♭9': [2, 1], '9': [2, 2], '♯9': [2, 3],
  '11': [4, 5], '♯11': [4, 6],
  '♭13': [6, 8], '13': [6, 9],
} as const;
export type Extension = keyof typeof TENSIONS;
export const EXTENSIONS: Record<ShellQuality, readonly Extension[]> = {
  maj7: ['9', '♯11', '13'],
  min7: ['9', '11', '13'],
  '7': ['9', '13', '♯11', '♭9', '♯9', '♭13'],
  m7b5: [],
};

export function extensionNote(root: string, extension: Extension) {
  const [degree, interval] = TENSIONS[extension];
  return spellDegree(root, degree, interval);
}

function firstRootFret(root: string, bass: ShellBass, minimum: number) {
  const firstPitch = (STRING_TUNING_MIDI[6 - bass] + minimum) % 12;
  return minimum + (getPitchClass(root) - firstPitch + 12) % 12;
}

function shell(root: string, type: ShellQuality, bass: ShellBass, fret: number, roman?: string, choice?: Extension) {
  const { intervals, name, symbol } = CHORD_FORMULAS[type];
  const names = chordNotesFromSymbol(root + symbol);
  const rootMidi = STRING_TUNING_MIDI[6 - bass] + fret;
  const extension = choice && EXTENSIONS[type].includes(choice) ? choice : undefined;

  // The third goes above the seventh when the root is on low E.
  const order = bass === 6 ? [0, 3, 1] : [0, 1, 3];
  const tones = order.map((degreeIndex, index) => {
    const stringIndex = index === 0 ? 6 - bass : index + 1;
    const octave = bass === 6 && degreeIndex === 1 ? 12 : 0;
    const midi = rootMidi + intervals[degreeIndex] + octave;
    return {
      stringIndex,
      fret: midi - STRING_TUNING_MIDI[stringIndex],
      pitch: midi % 12,
      name: names[degreeIndex],
      interval: getTriadIntervalLabel(midi % 12, rootMidi % 12) ?? names[degreeIndex],
    };
  });

  // Keep the shell intact. Find the closest occurrence on B or high E.
  // The minor ii needs its flat fifth to distinguish it from a plain minor 7.
  if (extension || type === 'm7b5') {
    const interval = extension ?? '♭5';
    const pitch = (rootMidi + (extension ? TENSIONS[extension][1] : 6)) % 12;
    const candidates = [4, 5].map(stringIndex => {
      const distance = pitch - (STRING_TUNING_MIDI[stringIndex] + fret) % 12;
      return { stringIndex, offset: (distance + 18) % 12 - 6 };
    });
    const closest = Math.abs(candidates[0].offset) <= Math.abs(candidates[1].offset) ? candidates[0] : candidates[1];
    tones.push({
      stringIndex: closest.stringIndex, fret: fret + closest.offset, pitch, interval,
      name: extension ? extensionNote(root, extension) : names[2],
    });
  }

  const suffix = extension && !extension.startsWith('♭') && !extension.startsWith('♯')
    ? symbol.replace('7', extension) : symbol + (extension ?? '');
  const degree = type === 'm7b5' ? 'ø7' : suffix.replace('maj', 'Δ').replace(/^m/, '');
  return { root, type, extension, chord: root + suffix, quality: name, bass, tones, numeral: roman && roman + degree };
}

export type ShellChord = ReturnType<typeof shell>;

export function shellShapes(root: string, bass: ShellBass) {
  const fret = firstRootFret(root, bass, bass === 6 ? 1 : 3);
  return [
    shell(root, 'maj7', bass, fret),
    shell(root, '7', bass, fret),
    shell(root, 'min7', bass, fret),
  ];
}

export function shellExtensions(root: string, bass: ShellBass, type: Exclude<ShellQuality, 'm7b5'>) {
  // Allow two frets below the root, even for the lowest eleventh.
  const fret = firstRootFret(root, bass, 3);
  return EXTENSIONS[type].map(extension => shell(root, type, bass, fret, undefined, extension));
}

export function shellTwoFiveOne(key: string, bass: ShellBass, choices: readonly (Extension | undefined)[] = [], cadence: Cadence = 'major') {
  const minor = cadence === 'minor';
  const opposite = bass === 6 ? 5 : 6;
  // Resolve two frets below ii on the same string.
  // Use the next octave when the lowest available grip would cross the nut.
  const fret = firstRootFret(key, bass, minor ? 3 : 2);
  const row = [
    shell(spellDegree(key, 2, 2), minor ? 'm7b5' : 'min7', bass, fret + 2, 'ii', choices[0]),
    shell(spellDegree(key, 5, 7), '7', opposite, bass === 6 ? fret + 2 : fret, 'V', choices[1]),
    shell(key, minor ? 'min7' : 'maj7', bass, fret, minor ? 'i' : 'I', choices[2]),
  ];
  if (cadence === 'major-IV') {
    // Near the nut, stay on A for IV so even a ♯11 fits without
    // transposing the whole phrase into the highest frets.
    const stayOnA = bass === 5 && fret < 4;
    const fourthFret = bass === 6 ? fret : stayOnA ? fret + 5 : fret - 2;
    row.push(shell(spellDegree(key, 4, 5), 'maj7', stayOnA ? 5 : opposite, fourthFret, 'IV', choices[3]));
  }
  return row;
}

export const STANDARDS = {
  'Autumn Leaves': { home: 'G', mode: 'minor' },
  'Tune Up': { home: 'D', mode: 'major' },
} as const;
export type Standard = keyof typeof STANDARDS;

export function standardPhrases(song: Standard, key: string): { tonic: string; cadence: Cadence; tip: string }[] {
  if (song === 'Autumn Leaves') {
    return [
      {
        tonic: normalizeMajorKeyName(spellDegree(key, 3, 3)), cadence: 'major-IV',
        tip: 'Give each chord one bar. Resolve to the relative major, then move to IV. Try a 9 on ii and a 13 on V.',
      },
      {
        tonic: key, cadence: 'minor',
        tip: 'Keep the flat fifth on ii. Try a ♭9 on V, then lower its third one fret to reach the ♭7 of i. Hold i for two bars.',
      },
    ];
  }
  return [
    { tonic: key, cadence: 'major', tip: 'Start with one bar of ii, one of V and two of I. Try 9, 13 and 9 as a starting point.' },
    { tonic: normalizeMajorKeyName(spellDegree(key, 7, 10)), cadence: 'major',
      tip: 'Move the same three grips down a whole step. Keep the same extensions and hold I for two bars.' },
    { tonic: normalizeMajorKeyName(spellDegree(key, 6, 8)), cadence: 'major',
      tip: 'Drop another whole step. Try a ♭9 on V and a major 9 on I. Let the last chord ring for two bars.' },
  ];
}
