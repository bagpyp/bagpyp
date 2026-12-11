export type MinorScaleFamily = 'natural-minor' | 'harmonic-minor' | 'melodic-minor';
export type MinorSkeletonStrategy = 'deformed' | 'reanchored';

export interface SkeletonDeformation {
  rootPitchClass: number;
  degreeShifts: Partial<Record<number, number>>;
}

const STANDARD_TUNING_PCS = [4, 9, 2, 7, 11, 4];

/** Keep one letter per scale degree, including E# and double accidentals. */
export function spellMinorScaleNotes(tonic: string, intervals: number[]): string[] {
  const letters = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
  const naturalPitchClasses = [0, 2, 4, 5, 7, 9, 11];
  const normalized = tonic.replace(/♯/g, '#').replace(/♭/g, 'b');
  const start = letters.indexOf(normalized[0]);
  const tonicAccidental = [...normalized.slice(1)].reduce((sum, char) => sum + (char === '#' ? 1 : -1), 0);
  const tonicPitchClass = naturalPitchClasses[start] + tonicAccidental;
  return intervals.map((interval, degree) => {
    const letterIndex = (start + degree) % 7;
    const accidental = ((tonicPitchClass + interval - naturalPitchClasses[letterIndex] + 18) % 12) - 6;
    return letters[letterIndex] + (accidental > 0 ? '#'.repeat(accidental) : 'b'.repeat(-accidental));
  });
}

export function isMinorScaleFamily(family: string): family is MinorScaleFamily {
  return family === 'natural-minor' || family === 'harmonic-minor' || family === 'melodic-minor';
}

export function getMinorScaleDefinition(
  family: MinorScaleFamily,
  strategy: MinorSkeletonStrategy = 'deformed'
) {
  const reanchored = family === 'melodic-minor' && strategy === 'reanchored';
  return {
    label: family === 'natural-minor' ? 'Natural Minor' : family === 'harmonic-minor' ? 'Harmonic Minor' : 'Melodic Minor',
    intervals: family === 'natural-minor' ? [0, 2, 3, 5, 7, 8, 10]
      : family === 'harmonic-minor' ? [0, 2, 3, 5, 7, 8, 11] : [0, 2, 3, 5, 7, 9, 11],
    skeletonIntervals: reanchored ? [0, 2, 5, 7, 9]
      : family === 'natural-minor' ? [0, 3, 5, 7, 10] : [0, 3, 5, 7, 11],
    targetIntervals: reanchored ? [3, 11] : family === 'melodic-minor' ? [2, 9] : [2, 8],
    // A melodic minor can use B minor / D major pentatonic unchanged.
    skeletonTonicOffset: reanchored ? 2 : 0,
    degreeShifts: (family !== 'natural-minor' && !reanchored ? { 10: 1 } : {}) as Partial<Record<number, number>>,
  };
}

/** Move degrees on the fretboard, including the virtual strings of clipped polygons. */
export function deformSkeletonPosition(
  [stringIndex, fret]: [number, number],
  { rootPitchClass, degreeShifts }: SkeletonDeformation
): [number, number] {
  const wrappedString = ((stringIndex % 6) + 6) % 6;
  return [stringIndex, fret + getSkeletonDegreeShift(STANDARD_TUNING_PCS[wrappedString] + fret, { rootPitchClass, degreeShifts })];
}

export function getSkeletonDegreeShift(pitchClass: number, { rootPitchClass, degreeShifts }: SkeletonDeformation): number {
  const interval = ((pitchClass - rootPitchClass) % 12 + 12) % 12;
  return degreeShifts[interval] ?? 0;
}

export function deformSkeletonPattern(pattern: number[][], deformation: SkeletonDeformation): number[][] {
  return pattern.map((frets, stringIndex) => frets
    .map((fret) => deformSkeletonPosition([stringIndex, fret], deformation)[1])
    .sort((a, b) => a - b));
}
