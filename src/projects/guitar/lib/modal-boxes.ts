import { generateBoxShapePatterns, getPitchClass } from './box-shapes';
import { MINOR_MODE_NAMES } from './minor-modes';
import { getMinorScaleDefinition, spellMinorScaleNotes } from './minor-scales';

export const MAJOR_DEGREES = [0, 2, 4, 5, 7, 9, 11];
const STANDARD_TUNING = [4, 9, 2, 7, 11, 4];
const DIATONIC_NAMES = ['Ionian', 'Dorian', 'Phrygian', 'Lydian', 'Mixolydian', 'Aeolian', 'Locrian'];

export const MODAL_PRIMITIVES = {
  X: { degrees: [0, 4], shifts: [1, 1] },
  Y: { degrees: [3, 6], shifts: [1, -1] },
  Z: { degrees: [2, 5], shifts: [-1, -1] },
} as const;
export type ModalPrimitive = keyof typeof MODAL_PRIMITIVES;
export type TriadQuality = 'major' | 'minor';

const PARENTS = {
  diatonic: { name: 'Diatonic', intervals: MAJOR_DEGREES, modes: DIATONIC_NAMES },
  melodic: {
    name: 'Melodic minor',
    intervals: getMinorScaleDefinition('melodic-minor').intervals,
    modes: MINOR_MODE_NAMES['melodic-minor'],
  },
  harmonic: {
    name: 'Harmonic minor',
    intervals: getMinorScaleDefinition('harmonic-minor').intervals,
    modes: MINOR_MODE_NAMES['harmonic-minor'],
  },
  'harmonic-major': {
    name: 'Harmonic major',
    intervals: [0, 2, 4, 5, 7, 8, 11],
    modes: ['Harmonic Major', 'Dorian ♭5', 'Phrygian ♭4', 'Lydian ♭3',
      'Mixolydian ♭2', 'Lydian Augmented ♯2', 'Locrian ♭♭7'],
  },
};
type Parent = keyof typeof PARENTS;

function rotateDegrees(intervals: readonly number[], tonicDegree: number) {
  return intervals.map((_, degree) => (intervals[(tonicDegree + degree) % 7] - intervals[tonicDegree] + 12) % 12);
}

function getMode(parent: Parent, tonicDegree: number) {
  const { name, intervals, modes } = PARENTS[parent];
  return {
    id: `${parent}-${tonicDegree}`,
    name: modes[tonicDegree],
    family: name,
    parentDegree: tonicDegree,
    intervals: rotateDegrees(intervals, tonicDegree),
  };
}
export type ModalMode = ReturnType<typeof getMode>;

const MODES = Object.keys(PARENTS).flatMap((parent) =>
  MAJOR_DEGREES.map((_, degree) => getMode(parent as Parent, degree))
);
const MODES_BY_INTERVALS = new Map(MODES.map(mode => [mode.intervals.join(','), mode]));

// Each row holds five scale degrees and links one diatonic mode to two new
// modes. Columns pair by pitch-class reflection x -> 7 - x (mod 12).
const TRIAD_MODE_GROUPS = [
  {
    major: [getMode('diatonic', 0), getMode('melodic', 4), getMode('harmonic-major', 0)],
    minor: [getMode('diatonic', 5), getMode('melodic', 0), getMode('harmonic', 0)],
  },
  {
    major: [getMode('diatonic', 4), getMode('harmonic-major', 4), getMode('harmonic', 4)],
    minor: [getMode('diatonic', 1), getMode('harmonic', 3), getMode('harmonic-major', 3)],
  },
  {
    major: [getMode('diatonic', 3), getMode('melodic', 3), getMode('harmonic', 5)],
    minor: [getMode('diatonic', 2), getMode('melodic', 1), getMode('harmonic-major', 2)],
  },
];

export const TRIAD_PRACTICE = {
  major: TRIAD_MODE_GROUPS.map(group => group.major),
  minor: TRIAD_MODE_GROUPS.map(group => group.minor),
};

export function getChangingDegrees(modes: readonly ModalMode[]) {
  return MAJOR_DEGREES.flatMap((_, degree) =>
    modes.some(mode => mode.intervals[degree] !== modes[0].intervals[degree]) ? [degree] : []
  );
}

export function getGeometryIntervals(primitive: ModalPrimitive, altered: readonly boolean[]) {
  const { degrees, shifts } = MODAL_PRIMITIVES[primitive];
  const intervals = [...MAJOR_DEGREES];
  degrees.forEach((degree, index) => {
    if (altered[index]) intervals[degree] += shifts[index];
  });
  return intervals;
}

export function getGeometryMode(intervals: number[], tonicDegree: number) {
  return MODES_BY_INTERVALS.get(rotateDegrees(intervals, tonicDegree).join(','))!;
}

export function getGeometryParent(tonic: string, mode: ModalMode) {
  const notes = spellMinorScaleNotes(tonic, mode.intervals);
  const parent = notes[(7 - mode.parentDegree) % 7];
  return `${displayNote(parent)} ${mode.family === 'Diatonic' ? 'major' : mode.family.toLowerCase()}`;
}

export function displayNote(note: string) {
  return note.replaceAll('#', '♯').replaceAll('b', '♭');
}

export function getModalDegreeLabel(interval: number, degree: number) {
  const difference = interval - MAJOR_DEGREES[degree];
  return (difference < 0 ? '♭'.repeat(-difference) : '♯'.repeat(difference)) + (degree + 1);
}

// Label the templates by the actual bass pitch in the G system. Keeping
// these exact string assignments through transposition retains the X/Y/Z
// geometry, including the two-note string and the optional overlaps.
const PRIMITIVE_BY_DEGREE: ModalPrimitive[] = ['X', 'Z', 'Y', 'X', 'X', 'Z', 'Y'];
const REFERENCE_ROOT = getPitchClass('G');
export const MODAL_POSITIONS = generateBoxShapePatterns('G', 'major').map((box) => {
  const degrees = box.pattern.map((frets, string) => frets.map(fret =>
    MAJOR_DEGREES.indexOf((STANDARD_TUNING[string] + fret - REFERENCE_ROOT + 12) % 12)
  ));
  const tonicDegree = degrees[0][0];
  const primitives = (Object.keys(MODAL_PRIMITIVES) as ModalPrimitive[]).filter((primitive) =>
    degrees.every(row => row.filter(degree => !(MODAL_PRIMITIVES[primitive].degrees as readonly number[]).includes(degree)).length === 2)
  );
  return {
    number: box.shapeNumber,
    name: DIATONIC_NAMES[tonicDegree],
    tonicDegree,
    primitive: PRIMITIVE_BY_DEGREE[tonicDegree],
    primitives,
    frets: box.pattern,
    degrees,
  };
});

export const DEFAULT_MODAL_POSITION = MODAL_POSITIONS.findIndex(position => position.tonicDegree === 0);

export function buildModalPosition(
  position: (typeof MODAL_POSITIONS)[number],
  key: string,
  intervals: number[],
  variants: readonly number[][],
  hold: TriadQuality | 'geometry',
) {
  const transpose = (getPitchClass(key) - REFERENCE_ROOT + 12) % 12;
  const tonicDegree = hold === 'minor' ? 5 : 0;
  const makePattern = (scale: number[]) => position.frets.map((row, string) => row.map((fret, index) => {
    const degree = position.degrees[string][index];
    const fromTonic = (degree - tonicDegree + 7) % 7;
    const baseline = (MAJOR_DEGREES[degree] - MAJOR_DEGREES[tonicDegree] + 12) % 12;
    return fret + transpose + scale[fromTonic] - baseline;
  }));
  // Place every variant within the same octave range. A pitch change near
  // the nut must not move any of the shared notes to a different octave.
  const lowest = Math.min(...variants.flatMap(variant => makePattern(variant).flat()));
  const highest = Math.max(...variants.flatMap(variant => makePattern(variant).flat()));
  const octave = -12 * Math.floor(lowest / 12);
  const pattern = makePattern(intervals).map(row => row.map(fret => fret + octave));
  return {
    pattern,
    fretRange: { start: Math.max(0, lowest + octave - 1), end: highest + octave },
    degrees: position.degrees.map(row => row.map(degree => (degree - tonicDegree + 7) % 7)),
  };
}
