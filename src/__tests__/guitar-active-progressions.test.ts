import { getPitchClass } from '@/lib/guitar/box-shapes';
import { getChordPitchClassesFromSymbol, parseChordSequence } from '@/lib/guitar/looper-sync';
import { MAJOR_MODE_DEFINITIONS } from '@/lib/guitar/major-scale-runs';
import { getMinorMode } from '@/lib/guitar/minor-modes';
import {
  getChordCheatSheetData, getPracticeProgressions, renderRomanProgressionToChords,
} from '@/lib/guitar/progression-recommendations';

const keys = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
const modes = [
  ...MAJOR_MODE_DEFINITIONS,
  ...(['harmonic-minor', 'melodic-minor'] as const).flatMap(family =>
    Array.from({ length: 7 }, (_, index) => getMinorMode(family, 'C', index))),
];

const pinch = [0, 3, 5, 7, 11];
const skeletons = [[0, 2, 4, 7, 9], [0, 3, 5, 7, 10], pinch];

function recommendations(tonic: string, base: readonly number[], extras: number[] = []) {
  return getPracticeProgressions({
    tonalCenterMode: 'minor', scaleFamily: 'pentatonic', majorCenterKey: 'C', minorCenterKey: 'A',
    hexatonicMode: 'off', activeTonic: tonic, activeIntervals: [...base, ...extras],
    scaleIntervals: base.length === 7 ? [...base] : undefined, visibleTargetIntervals: extras,
  });
}

function checkSelection(tonic: string, base: readonly number[], extras: number[] = []) {
  const root = getPitchClass(tonic);
  const allowed = new Set([...base, ...extras].map(interval => (interval + root) % 12));
  const progressions = recommendations(tonic, base, extras);
  const diagnostic = `${tonic} [${base}] + [${extras}]`;
  if (progressions.length < (extras.length ? 2 : 3)) throw new Error(`Missing loops for ${diagnostic}`);
  const ids = new Set<string>();
  const sequences = new Set<string>();
  const covered = new Set<number>();
  for (const progression of progressions) {
    const { id, romanNumerals, chordNames } = progression;
    if (ids.has(id) || sequences.has(chordNames)) throw new Error(`Duplicate ${id} for ${diagnostic}`);
    ids.add(id);
    sequences.add(chordNames);
    if (renderRomanProgressionToChords(romanNumerals, tonic) !== chordNames) {
      throw new Error(`Wrong numerals for ${chordNames} in ${diagnostic}`);
    }
    const chords = parseChordSequence(chordNames).map(getChordPitchClassesFromSymbol);
    if (chords[0][0] !== root || chords.some(notes => notes.length < 3 || notes.some(pc => !allowed.has(pc)))) {
      throw new Error(`Unplayable chords ${chordNames} in ${diagnostic}`);
    }
    chords.flat().forEach(pc => covered.add(pc));
    if (base === pinch && !chords.flat().includes((root + 11) % 12)) {
      throw new Error(`Lost the leading tone in ${chordNames} for ${diagnostic}`);
    }
    if (extras.length && !extras.some(interval => chords.flat().includes((interval + root) % 12))) {
      throw new Error(`No target in ${chordNames} for ${diagnostic}`);
    }
  }
  for (const extra of extras) {
    if (!covered.has((extra + root) % 12)) throw new Error(`Missed ${extra} in ${diagnostic}`);
  }
  if (!extras.length && covered.size !== allowed.size) {
    throw new Error(`Incomplete chord palette for ${diagnostic}`);
  }
  const sheet = getChordCheatSheetData(progressions);
  for (const { chordSymbol, notes } of sheet.entries) {
    if (notes.map(getPitchClass).join() !== getChordPitchClassesFromSymbol(chordSymbol).join()) {
      throw new Error(`Spelling differs from playback for ${chordSymbol} in ${diagnostic}`);
    }
  }
}

function subsetsOfMissingNotes(base: readonly number[]) {
  const rest = Array.from({ length: 12 }, (_, pc) => pc).filter(pc => !base.includes(pc));
  return Array.from({ length: 2 ** rest.length }, (_, mask) => rest.filter((_, i) => mask & (1 << i)));
}

describe('recommendations for the exact notes on the boards', () => {
  it.each(keys)('checks every target combination for all 21 modes and three skeletons on %s', tonic => {
    for (const base of [...skeletons, ...modes.map(mode => mode.intervals)]) {
      for (const extras of subsetsOfMissingNotes(base)) checkSelection(tonic, base, extras);
    }
  });

  it('introduces the leading tone before either sixth and keeps it in both cadences', () => {
    expect(recommendations('A', pinch)[0].chordNames).toBe('Am AmMaj7 Am AmMaj7');
    expect(recommendations('A', pinch, [2, 8])[0].chordNames).toBe('Am Dm E7 Am');
    expect(recommendations('A', pinch, [2, 9])[0].chordNames).toBe('Am Bm7 E7 Am');
    const sheet = getChordCheatSheetData(recommendations('F#', pinch));
    expect(sheet.entries.find(e => e.chordSymbol === 'F#mMaj7')?.notes).toEqual(['F#', 'A', 'C#', 'E#']);
  });

  it.each([
    ['Lydian', 'D', 'Dmaj7 E Dmaj7 E'],
    ['Locrian', 'B', 'Bm7b5 C Am7 Bm7b5'],
    ['Phrygian Dominant', 'E', 'E7 F E7 F'],
    ['Dorian ♯4', 'D', 'Dm7 E7 Dm7 E7'],
    ['Lydian Augmented', 'C', 'Cmaj7#5 D7 Cmaj7#5 D7'],
    ['Lydian Dominant', 'G', 'G7 A7 G7 A7'],
    ['Ultralocrian', 'G#', 'G#dim7 Am G#dim7 Am'],
    ['Altered', 'B', 'B7b5 B7#5 B7b5 B7#5'],
  ])('highlights %s with its own tonic quality and defining color', (name, key, expected) => {
    const mode = modes.find(mode => mode.name === name)!;
    expect(recommendations(key, mode.intervals)[0].chordNames).toBe(expected);
  });
});
