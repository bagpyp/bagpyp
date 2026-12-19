import { CHORD_FORMULAS } from './chord-types';
import { getPitchClass } from './box-shapes';

const SHARP_NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const FLAT_NOTE_NAMES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
const FLAT_KEYS = new Set(['F', 'Bb', 'Eb', 'Ab', 'Db', 'Gb', 'Cb']);

function usesFlatSpellingForKey(key: string): boolean {
  return key.includes('b') || FLAT_KEYS.has(key);
}

/** Keep the right letter (e.g. E# in F# minor), within the player's two-accidental limit. */
export function spellDegree(tonic: string, degree: number, interval: number): string {
  const letter = 'CDEFGAB'[('CDEFGAB'.indexOf(tonic[0]) + degree - 1) % 7];
  const pitch = (getPitchClass(tonic) + interval + 12) % 12;
  const shift = (pitch - getPitchClass(letter) + 18) % 12 - 6;
  if (Math.abs(shift) > 2) return (usesFlatSpellingForKey(tonic) ? FLAT_NOTE_NAMES : SHARP_NOTE_NAMES)[pitch];
  return letter + (shift > 0 ? '#'.repeat(shift) : 'b'.repeat(-shift));
}

// Include the sparse voicings used when the selected notes omit a third.
const intervalsBySuffix = new Map<string, number[]>([
  ...Object.values(CHORD_FORMULAS).map(({ symbol, intervals }) => [symbol, intervals] as const),
  ['5', [0, 7]],
  ['sus2', [0, 2, 7]],
  ['sus4', [0, 5, 7]],
  ['7sus4', [0, 5, 7, 10]],
  ['maj7#5', [0, 4, 8, 11]],
]);

export function normalizeChordSymbol(symbol: string | undefined): string {
  return (symbol ?? '').trim()
    .replace(/♭/g, 'b')
    .replace(/♯/g, '#')
    .replace(/𝄫/gu, 'bb')
    .replace(/𝄪/gu, '##');
}

/** Chord tones in formula order, with the root first. */
export function getChordPitchClassesFromSymbol(chordSymbol: string | null | undefined): number[] {
  if (typeof chordSymbol !== 'string') {
    return [];
  }

  const baseSymbol = normalizeChordSymbol(chordSymbol).split('/')[0];
  const match = baseSymbol.match(/^([A-G](?:#{1,2}|b{1,2})?)(.*)$/);
  if (!match) {
    return [];
  }

  const root = getPitchClass(match[1]);
  const intervals = intervalsBySuffix.get(match[2].trim()) ?? [];
  return intervals.map((interval) => (root + interval) % 12);
}

export function parseChordSequence(sequence: string): string[] {
  return sequence
    .split(/\s+/)
    .map((token) => token.trim())
    .filter((token) => token.length > 0 && token !== '|');
}

const NON_TERTIAN_DEGREES: Record<string, number[]> = {
  '5': [1, 5],
  sus2: [1, 2, 5],
  sus4: [1, 4, 5],
  '7sus4': [1, 4, 5, 7],
  '6': [1, 3, 5, 6],
  m6: [1, 3, 5, 6],
  '11': [1, 5, 7, 9, 11],
  '13': [1, 3, 5, 7, 9, 13],
};

export function chordNotesFromSymbol(chordSymbol: string): string[] {
  const match = normalizeChordSymbol(chordSymbol).split('/')[0].match(/^([A-G](?:#{1,2}|b{1,2})?)(.*)$/);
  if (!match) return [];
  const [, root, suffix] = match;
  const degrees = NON_TERTIAN_DEGREES[suffix];
  return getChordPitchClassesFromSymbol(chordSymbol).map((pitch, index) =>
    spellDegree(root, degrees?.[index] ?? 1 + index * 2, pitch - getPitchClass(root))
  );
}
