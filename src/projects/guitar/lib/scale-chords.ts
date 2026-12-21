import { getPitchClass } from './box-shapes';
import { getChordPitchClassesFromSymbol, spellDegree } from './chord-symbols';
import { STRING_TUNING_MIDI } from './constants';
import { getModalDegreeLabel } from './modal-boxes';
import type { ChordVoicing } from './progression-voicings';

export interface ScaleBox {
  number: number;
  pattern: number[][];
}

export interface ScaleChord {
  symbol: string;
  numeral: string;
  extension: string;
  quality: string;
  pitches: number[];
  names: string[];
}

const DEGREES = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];
const CHROMATIC_DEGREES = [0, 1, 1, 2, 2, 3, 4, 4, 5, 5, 6, 6];
const QUALITIES = {
  '': ['Major', ''],
  m: ['Minor', ''],
  dim: ['Diminished', '°'],
  aug: ['Augmented', '+'],
  maj7: ['Major 7', 'Δ7'],
  m7: ['Minor 7', '7'],
  '7': ['Dominant 7', '7'],
  m7b5: ['Half-diminished', 'ø7'],
  dim7: ['Diminished 7', '°7'],
  mMaj7: ['Minor-major 7', 'Δ7'],
  'maj7#5': ['Augmented major 7', '+Δ7'],
  '7#5': ['Augmented 7', '+7'],
  '7b5': ['Dominant 7♭5', '7♭5'],
  sus2: ['Suspended 2', 'sus2'],
  sus4: ['Suspended 4', 'sus4'],
  '5': ['Power chord', '5'],
} as const;
type Suffix = keyof typeof QUALITIES;

const pitchAt = (string: number, fret: number) => (STRING_TUNING_MIDI[string] + fret) % 12;

export function harmonizeBoxes(tonic: string, boxes: ScaleBox[], scale: readonly number[] = []) {
  const root = getPitchClass(tonic);
  const visible = new Set(boxes.flatMap(box => box.pattern.flatMap((row, string) =>
    row.map(fret => pitchAt(string, fret)))));
  const distance = (pitch: number) => (pitch - root + 12) % 12;
  const ordered = [...visible].sort((a, b) => distance(a) - distance(b));
  // A partial layer still uses the parent mode's spelling, including raised fourths.
  // Single-note targets can complete a seven-note scale without a named mode.
  const stacked = ordered.length === 7 && ordered[0] === root && ordered.every((pc, i) => {
    const third = (ordered[(i + 2) % 7] - pc + 12) % 12;
    return third === 3 || third === 4;
  });
  const parent = scale.length === 7 ? scale : stacked ? ordered : [];
  const complete = parent.length === 7 && parent.every(pc => visible.has(pc));
  const tones = ordered.map(pitch => {
    const interval = distance(pitch);
    const index = parent.indexOf(pitch);
    const degree = index < 0 ? CHROMATIC_DEGREES[interval] : index;
    const accidental = getModalDegreeLabel(interval, degree).slice(0, -1);
    return { pitch, name: spellDegree(tonic, degree + 1, interval), roman: accidental + DEGREES[degree] };
  });
  const names = new Map(tones.map(tone => [tone.pitch, tone.name]));

  function chords(suffixes: Suffix[]) {
    return tones.flatMap(({ pitch, name, roman }) => {
      const degree = parent.indexOf(pitch);
      return suffixes.flatMap(suffix => {
        const symbol = name + suffix;
        const pitches = getChordPitchClassesFromSymbol(symbol);
        if (!pitches.length || !pitches.every(pc => visible.has(pc))) return [];
        // Within a complete scale, take alternate degrees. A matching chromatic
        // subset alone can mistake e.g. a minor sixth for an augmented fifth.
        if (complete && degree >= 0 && pitches.every(pc => parent.includes(pc))
          && !pitches.every((pc, i) => pc === parent[(degree + 2 * i) % 7])) return [];
        const [quality, extension] = QUALITIES[suffix];
        const minor = (pitches[1] - pitch + 12) % 12 === 3;
        return [{
          symbol, numeral: minor ? roman.toLowerCase() : roman, extension, quality,
          pitches, names: pitches.map(pc => names.get(pc)!),
        }];
      });
    });
  }

  const triads = chords(['', 'm', 'dim', 'aug']);
  const sevenths = chords(['maj7', 'm7', '7', 'm7b5', 'dim7', 'mMaj7', 'maj7#5', '7#5', '7b5']);
  const groups = [
    { label: 'Triads', chords: triads },
    { label: 'Sevenths', chords: sevenths },
    { label: 'Suspended', chords: visible.size < 7 ? chords(['sus2', 'sus4']) : [] },
  ].filter(group => group.chords.length);
  if (!groups.length) {
    const fifths = chords(['5']);
    if (fifths.length) groups.push({ label: 'Fifths', chords: fifths });
  }
  return groups;
}

// Pick one occurrence of each chord tone on a different string, using only
// frets drawn in this box. Prefer adjacent strings and a short reach.
export function getBoxVoicings(chord: ScaleChord, box: ScaleBox): ChordVoicing[] {
  const results: ChordVoicing[] = [];
  const strings: number[] = [];
  const frets: number[] = [];
  const notes: number[] = [];
  function visit(start: number) {
    const remaining = chord.pitches.length - notes.length;
    if (!remaining) {
      results.push({
        strings: [...strings], frets: [...frets], notes: [...notes],
        noteNames: notes.map(pc => chord.names[chord.pitches.indexOf(pc)]),
      });
      return;
    }
    for (let string = start; string <= box.pattern.length - remaining; string++) {
      for (const fret of box.pattern[string]) {
        const pc = pitchAt(string, fret);
        if (!chord.pitches.includes(pc) || notes.includes(pc)) continue;
        if (frets.some(other => Math.abs(fret - other) > 4)) continue;
        strings.push(string);
        frets.push(fret);
        notes.push(pc);
        visit(string + 1);
        notes.pop();
        frets.pop();
        strings.pop();
      }
    }
  }
  visit(0);
  const score = ({ strings, notes, frets }: ChordVoicing) =>
    (strings[strings.length - 1] - strings[0]) * 4 + Math.max(...frets) - Math.min(...frets)
    + (notes[0] === chord.pitches[0] ? 0 : 4);
  return results.sort((a, b) => score(a) - score(b));
}
