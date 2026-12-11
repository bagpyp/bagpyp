import { getPitchClass } from '@/lib/guitar/box-shapes';
import { getMinorMode } from '@/lib/guitar/minor-modes';
import { getMinorScaleDefinition } from '@/lib/guitar/minor-scales';
import { getChordCheatSheetData, getPracticeProgressions } from '@/lib/guitar/progression-recommendations';

const keys = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
const families = ['harmonic-minor', 'melodic-minor'] as const;

it('rotates the parent scale while preserving its seven pitch classes', () => {
  expect(getMinorMode('harmonic-minor', 'A', 4)).toMatchObject({
    rootName: 'E', name: 'Phrygian Dominant', intervals: [0, 1, 4, 5, 7, 8, 10],
  });
  expect(getMinorMode('melodic-minor', 'A', 3)).toMatchObject({
    rootName: 'D', name: 'Lydian Dominant', intervals: [0, 2, 4, 6, 7, 9, 10],
  });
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
      getChordCheatSheetData(progressions).uniqueNotes.forEach((note) => {
        expect(parent.has(getPitchClass(note))).toBe(true);
      });
    }
  }
});
