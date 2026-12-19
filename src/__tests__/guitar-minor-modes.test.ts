import { getPitchClass, getRelativeMajorKeyFromMinor } from '@/lib/guitar/box-shapes';
import { getMinorMode } from '@/lib/guitar/minor-modes';
import { getMinorScaleDefinition } from '@/lib/guitar/minor-scales';
import { chordNotesFromSymbol, parseChordSequence } from '@/lib/guitar/chord-symbols';
import { getPracticeProgressions } from '@/lib/guitar/progression-recommendations';

const keys = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
const families = ['harmonic-minor', 'melodic-minor'] as const;

it('rotates the parent scale while preserving its seven pitch classes', () => {
  expect(getMinorMode('harmonic-minor', 'A', 4)).toMatchObject({
    rootName: 'E', name: 'Phrygian Dominant', intervals: [0, 1, 4, 5, 7, 8, 10],
  });
  expect(getMinorMode('melodic-minor', 'A', 3)).toMatchObject({
    rootName: 'D', name: 'Lydian Dominant', intervals: [0, 2, 4, 6, 7, 9, 10],
    degreeLabels: ['1', '2', '3', '♯4', '5', '6', '♭7'],
  });
  expect(getMinorMode('harmonic-minor', 'E', 2).degreeLabels).toEqual(['1', '2', '3', '4', '♯5', '6', '7']);
  expect(getMinorMode('harmonic-minor', 'E', 5).degreeLabels).toEqual(['1', '♯2', '3', '♯4', '5', '6', '7']);
  for (const family of families) for (const key of keys) {
    const parent = new Set(getMinorScaleDefinition(family).intervals.map((interval) =>
      (getPitchClass(key) + interval) % 12));
    for (let index = 0; index < 7; index++) {
      const mode = getMinorMode(family, key, index);
      expect(new Set(mode.pitchClasses)).toEqual(parent);
      expect(mode.pitchClasses[0]).toBe(mode.rootPitchClass);
    }
  }
});

it.each(families)('transposes %s boxes to the tonic triad’s side of every relative pair', (family) => {
  const majorModes = ['Phrygian Dominant', 'Lydian ♯2', 'Lydian Dominant', 'Mixolydian ♭6'];
  for (const key of keys) for (let index = 0; index < 7; index++) {
    const mode = getMinorMode(family, key, index, { rootFollowsMode: false });
    const tonic = majorModes.includes(mode.name) ? getRelativeMajorKeyFromMinor(key) : key;
    expect(mode.rootName).toBe(tonic);
    expect(mode.rootPitchClass).toBe(getPitchClass(tonic));
    const parent = getMinorMode(family, mode.parentKey, index);
    expect(parent.pitchClasses).toEqual(mode.pitchClasses);
    expect(parent.rootName).toBe(tonic);
  }
});

it('builds mode-specific progressions using chords from the selected parent scale', () => {
  for (const family of families) for (const key of keys) {
    const parent = new Set(getMinorScaleDefinition(family).intervals.map((interval) =>
      (getPitchClass(key) + interval) % 12));
    for (let index = 1; index < 7; index++) {
      const mode = getMinorMode(family, key, index);
      const progressions = getPracticeProgressions({
        tonalCenterMode: mode.family === 'major' ? 'major' : 'minor',
        scaleFamily: family,
        majorCenterKey: key,
        minorCenterKey: key,
        parentMinorKey: key,
        minorModeIndex: index,
        hexatonicMode: 'off',
        visibleTargetIntervals: [],
      });
      expect(progressions).toHaveLength(2);
      progressions.flatMap(p => parseChordSequence(p.chordNames)).flatMap(chordNotesFromSymbol).forEach((note) => {
        expect(parent.has(getPitchClass(note))).toBe(true);
      });
    }
  }
});
