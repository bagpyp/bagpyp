import { getNoteName, getPitchClass, getRelativeMinorKeyFromMajor, normalizeMajorKeyName } from './box-shapes';
import { minorModeSlug } from './box-view-url';
import { MINOR_MODE_NAMES } from './minor-modes';
import { getMinorScaleDefinition, spellMinorScaleNotes } from './minor-scales';

export const MAJOR_DEGREES = [0, 2, 4, 5, 7, 9, 11];
const DIATONIC_NAMES = ['Ionian', 'Dorian', 'Phrygian', 'Lydian', 'Mixolydian', 'Aeolian', 'Locrian'];

export const MODAL_PRIMITIVES = {
  X: { degrees: [0, 4], shifts: [1, 1] },
  Y: { degrees: [3, 6], shifts: [1, -1] },
  Z: { degrees: [2, 5], shifts: [-1, -1] },
} as const;
export type ModalPrimitive = keyof typeof MODAL_PRIMITIVES;

const PARENTS = {
  diatonic: { name: 'Major', intervals: MAJOR_DEGREES, modes: DIATONIC_NAMES },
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
    slug: minorModeSlug(modes[tonicDegree]),
    parent: parent === 'harmonic' || parent === 'melodic' ? `${parent}-minor` : parent,
    parentIntervals: intervals,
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

export const PRACTICE_MODES = MODES.filter(mode => mode.intervals[4] === 7);
export const MODAL_FAMILIES = ['diatonic', 'harmonic-minor', 'melodic-minor', 'harmonic-major'].map(parent => {
  const modes = PRACTICE_MODES.filter(mode => mode.parent === parent);
  return { parent, name: modes[0].family, modes };
});

export function getMirrorMode(mode: ModalMode) {
  const reflected = mode.intervals.map(interval => (19 - interval) % 12).sort((a, b) => a - b);
  return MODES_BY_INTERVALS.get(reflected.join(','))!;
}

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

export function displayNote(note: string) {
  return note.replaceAll('#', '♯').replaceAll('b', '♭');
}

export function getModalDegreeLabel(interval: number, degree: number) {
  const difference = interval - MAJOR_DEGREES[degree];
  return (difference < 0 ? '♭'.repeat(-difference) : '♯'.repeat(difference)) + (degree + 1);
}

// Each bit chooses one of the two auxiliary pitches. The seven degrees here
// are always indexed from the reference scale, even when we hear another tonic.
export const SKELETON_CHOICES = (['X', 'Y', 'Z'] as const).flatMap(primitive =>
  [0, 1, 2, 3].flatMap(variation => {
    const altered = [Boolean(variation & 1), Boolean(variation & 2)];
    const intervals = getGeometryIntervals(primitive, altered);
    return intervals.flatMap((_, degree) => {
      const mode = getGeometryMode(intervals, degree);
      return mode.intervals[4] === 7 ? [{ primitive, variation, altered, intervals, degree, mode }] : [];
    });
  })
);
export type SkeletonChoice = (typeof SKELETON_CHOICES)[number];

function findChoice(primitive: ModalPrimitive, variation: number, degree: number) {
  return SKELETON_CHOICES.find(c =>
    c.primitive === primitive && c.variation === variation && c.degree === degree);
}

// Relative to G, these are A minor, G major, E minor and D major.
// In each of these four grips the triad is part of the fixed skeleton.
export const STARTING_GRIPS = [
  findChoice('X', 0, 1)!, findChoice('Y', 0, 0)!,
  findChoice('Y', 0, 5)!, findChoice('Z', 0, 4)!,
];

export function getVoicings(choice: SkeletonChoice) {
  const { primitive, degree, intervals } = choice;
  return [0, 1, 2, 3].map(variation => {
    const candidate = findChoice(primitive, variation, degree);
    return candidate?.intervals[degree] === intervals[degree] ? candidate : undefined;
  });
}

export function getDefaultChoice(mode: ModalMode) {
  // Use the unaltered grip at the Dorian and Mixolydian overlaps. Harmonic
  // minor / major keep 1 and 5. In the last mirror pair one anchor is added.
  const choices = SKELETON_CHOICES.filter(c => c.mode.id === mode.id);
  const primary = choices.find(c => c.variation === 0 && STARTING_GRIPS.includes(c))
    ?? choices.find(c => STARTING_GRIPS.some(g => g.primitive === c.primitive && g.degree === c.degree));
  if (primary) return primary;
  const preferred = mode.name === 'Harmonic Minor' || mode.name === 'Lydian ♯2' ? 'X' : 'Z';
  return choices.find(c => c.primitive === preferred)!;
}

export function getReferenceKey(tonic: string, choice: SkeletonChoice) {
  return normalizeMajorKeyName(getNoteName(getPitchClass(tonic) - choice.intervals[choice.degree]));
}

export function getChoiceTonic(reference: string, choice: SkeletonChoice) {
  return spellMinorScaleNotes(reference, choice.intervals)[choice.degree];
}

// Older links used the parent key, or the bass degree of a seven-position
// template. Convert them once. New links store the tonic and exact grip.
export function readModalSelection(search: string, key: string) {
  const params = new URLSearchParams(search);
  const hold = params.get('hold');
  if (hold === 'major' || hold === 'minor') {
    const group = TRIAD_PRACTICE[hold][Number(params.get('group'))];
    const mode = group?.[Number(params.get('variant'))] ?? TRIAD_PRACTICE[hold][0][0];
    return { choice: getDefaultChoice(mode), key: hold === 'minor' ? getRelativeMinorKeyFromMajor(key) : key };
  }
  if (['box', 'primitive', 'tonic', 'alter'].some(field => params.has(field))) {
    const box = Number(params.get('box'));
    const degree = Number(params.get('tonic') ?? box);
    const oldPrimitive = (['X', 'Z', 'Y', 'X', 'X', 'Z', 'Y'] as const)[box] ?? 'X';
    const requested = params.get('primitive');
    const primitive = requested === 'X' || requested === 'Y' || requested === 'Z' ? requested : oldPrimitive;
    const choice = findChoice(primitive, Number(params.get('alter')) & 3, degree);
    if (choice) return { choice, key: normalizeMajorKeyName(getChoiceTonic(key, choice)) };
  }
  const mode = PRACTICE_MODES.find(m => m.slug === params.get('mode')) ?? PRACTICE_MODES[0];
  const choice = SKELETON_CHOICES.find(c => c.mode === mode && c.primitive === params.get('skeleton')
    && c.variation === Number(params.get('variation'))) ?? getDefaultChoice(mode);
  const tonic = params.get('root-follows-mode') === '1'
    ? spellMinorScaleNotes(key, mode.parentIntervals)[mode.parentDegree] : key;
  return { choice, key: normalizeMajorKeyName(tonic) };
}
