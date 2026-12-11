import { getPitchClass } from './box-shapes';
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

const DEGREE_LABELS = ['1', '♭2', '2', '♭3', '3', '4', '♭5', '5', '♭6', '6', '♭7', '7'];

export function getMinorMode(family: MinorScaleFamily, parentKey: string, modeIndex: number) {
  const definition = getMinorScaleDefinition(family);
  const intervals = definition.intervals;
  const rootInterval = intervals[modeIndex];
  const rotatedIntervals = intervals.map((_, offset) =>
    (intervals[(modeIndex + offset) % 7] - rootInterval + 12) % 12
  );
  const rootName = spellMinorScaleNotes(parentKey, intervals)[modeIndex];
  const rootPitchClass = (getPitchClass(parentKey) + rootInterval) % 12;
  const third = rotatedIntervals[2];
  const altered = family === 'melodic-minor' && modeIndex === 6;
  return {
    rootName,
    rootPitchClass,
    name: family === 'natural-minor' ? 'Aeolian' : MINOR_MODE_NAMES[family][modeIndex],
    intervals: rotatedIntervals,
    pitchClasses: rotatedIntervals.map((interval) => (rootPitchClass + interval) % 12),
    degreeLabels: altered
      ? ['1', '♭9', '♯9', '3', '♭5', '♯5', '♭7']
      : rotatedIntervals.map((interval) => DEGREE_LABELS[interval]),
    family: altered || third === 4 ? 'major' : third === 3 ? 'minor' : 'diminished',
    parentIntervals: intervals,
  };
}
