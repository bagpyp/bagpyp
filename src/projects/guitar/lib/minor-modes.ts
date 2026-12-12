import { getPitchClass, getRelativeMajorKeyFromMinor } from './box-shapes';
import { getMinorScaleDefinition, spellMinorScaleNotes, type MinorScaleFamily } from './minor-scales';

export const MINOR_MODE_NAMES: Record<'harmonic-minor' | 'melodic-minor', readonly string[]> = {
  'harmonic-minor': [
    'Harmonic Minor', 'Locrian ♮6', 'Ionian ♯5', 'Dorian ♯4',
    'Phrygian Dominant', 'Lydian ♯2', 'Ultralocrian',
  ],
  'melodic-minor': [
    'Melodic Minor', 'Dorian ♭2', 'Lydian Augmented', 'Lydian Dominant',
    'Mixolydian ♭6', 'Locrian ♮2', 'Altered',
  ],
};

const MAJOR_DEGREES = [0, 2, 4, 5, 7, 9, 11];

// Spell by scale degree so e.g. the fourth in Lydian Dominant is ♯4, not ♭5.
function degreeLabel(interval: number, index: number) {
  const shift = interval - MAJOR_DEGREES[index];
  const accidental = shift < 0 ? '♭'.repeat(-shift) : '♯'.repeat(shift);
  return `${accidental}${index + 1}`;
}

export function getMinorMode(
  family: MinorScaleFamily,
  minorKey: string,
  modeIndex: number,
  { rootFollowsMode = true } = {}
) {
  const definition = getMinorScaleDefinition(family);
  const intervals = definition.intervals;
  const rootInterval = intervals[modeIndex];
  const rotatedIntervals = intervals.map((_, offset) =>
    (intervals[(modeIndex + offset) % 7] - rootInterval + 12) % 12
  );
  const third = rotatedIntervals[2];
  // Use the stacked 1–3–5 triad before any jazz respelling of Altered.
  const hasMajorTriad = third === 4 && rotatedIntervals[4] === 7;
  const rootName = rootFollowsMode
    ? spellMinorScaleNotes(minorKey, intervals)[modeIndex]
    : hasMajorTriad ? getRelativeMajorKeyFromMinor(minorKey) : minorKey;
  const rootPitchClass = getPitchClass(rootName);
  // With a fixed tonic, work backwards to the parent that supplies the boxes.
  // For example, A Dorian ♭2 uses the notes and geometry of G melodic minor.
  const parentKey = rootFollowsMode
    ? minorKey
    : spellMinorScaleNotes(rootName, rotatedIntervals)[(7 - modeIndex) % 7];
  const altered = family === 'melodic-minor' && modeIndex === 6;
  return {
    parentKey,
    hasMajorTriad,
    rootName,
    rootPitchClass,
    name: family === 'natural-minor' ? 'Aeolian' : MINOR_MODE_NAMES[family][modeIndex],
    intervals: rotatedIntervals,
    pitchClasses: rotatedIntervals.map((interval) => (rootPitchClass + interval) % 12),
    degreeLabels: altered
      ? ['1', '♭9', '♯9', '3', '♭5', '♯5', '♭7']
      : rotatedIntervals.map(degreeLabel),
    family: altered || third === 4 ? 'major' : third === 3 ? 'minor' : 'diminished',
    parentIntervals: intervals,
  };
}
