import { getMajorKeyOptions, getPitchClass } from '@/lib/guitar/box-shapes';
import {
  getDefaultChoice, getMirrorMode, getReferenceKey, getVoicings, MODAL_PRIMITIVES,
  PRACTICE_MODES, readModalSelection, SKELETON_CHOICES, STARTING_GRIPS,
} from '@/lib/guitar/modal-boxes';

type Choice = (typeof SKELETON_CHOICES)[number];

function fixedIntervals({ primitive, intervals, degree }: Choice) {
  const moving: readonly number[] = MODAL_PRIMITIVES[primitive].degrees;
  return intervals.filter((_, index) => !moving.includes(index))
    .map(note => (note - intervals[degree] + 12) % 12).sort((a, b) => a - b);
}

function hasAnchors(choice: Choice) {
  const fixed = fixedIntervals(choice);
  return fixed.includes(0) && fixed.includes(7);
}

it('covers all 18 modes and prefers fixed roots and fifths wherever possible', () => {
  expect(PRACTICE_MODES).toHaveLength(18);
  expect(new Set(PRACTICE_MODES.map(mode => mode.intervals.join(','))).size).toBe(18);
  const anchored = new Set<string>();
  for (const [primitive, total, fixed] of [['X', 18, 12], ['Y', 10, 10], ['Z', 18, 12]] as const) {
    const choices = SKELETON_CHOICES.filter(choice => choice.primitive === primitive);
    const names = choices.filter(hasAnchors).map(choice => choice.mode.name);
    expect(new Set(choices.map(choice => choice.mode.name)).size).toBe(total);
    expect(new Set(names).size).toBe(fixed);
    names.forEach(name => anchored.add(name));
  }
  expect(PRACTICE_MODES.filter(mode => !anchored.has(mode.name)).map(mode => mode.name).sort())
    .toEqual(['Lydian ♯2', 'Phrygian ♭4']);
  for (const mode of PRACTICE_MODES) {
    const choice = getDefaultChoice(mode);
    expect(choice.mode).toEqual(mode);
    expect(hasAnchors(choice)).toBe(anchored.has(mode.name));
  }
});

it('gives each starting grip four completions around the same fixed triad', () => {
  const groups = [
    ['X', 1, [0, 2, 3, 7, 9], ['Dorian', 'Melodic Minor', 'Dorian ♯4', 'Lydian ♭3']],
    ['Y', 0, [0, 2, 4, 7, 9], ['Ionian', 'Lydian', 'Mixolydian', 'Lydian Dominant']],
    ['Y', 5, [0, 3, 5, 7, 10], ['Aeolian', 'Dorian', 'Phrygian', 'Dorian ♭2']],
    ['Z', 4, [0, 4, 5, 7, 10], ['Mixolydian', 'Mixolydian ♭6', 'Mixolydian ♭2', 'Phrygian Dominant']],
  ] as const;
  expect(STARTING_GRIPS).toHaveLength(4);
  for (const [primitive, degree, fixed, modes] of groups) {
    const start = STARTING_GRIPS.find(grip => grip.primitive === primitive && grip.degree === degree)!;
    expect(start.variation).toBe(0);
    const voicings = getVoicings(start);
    expect(voicings.map(choice => choice?.mode.name)).toEqual(modes);
    voicings.forEach(choice => expect(fixedIntervals(choice!)).toEqual(fixed));
  }
});

it('disables alterations that move the tonic or lose the perfect fifth', () => {
  // With Z in the G system, E Aeolian needs both added pitches E and B.
  const aeolian = SKELETON_CHOICES.find(choice => choice.primitive === 'Z' && choice.mode.name === 'Aeolian')!;
  expect(getVoicings(aeolian)).toEqual([aeolian, undefined, undefined, undefined]);
});

it('recovers the same reference pitches in every key and every valid rotation', () => {
  for (const choice of SKELETON_CHOICES) {
    const { degree, intervals, mode, variation, altered } = choice;
    expect(altered).toEqual([Boolean(variation & 1), Boolean(variation & 2)]);
    expect(mode.intervals[4]).toBe(7);
    expect(intervals.map(note => (note - intervals[degree] + 12) % 12).sort((a, b) => a - b))
      .toEqual(mode.intervals);
    for (const { value } of getMajorKeyOptions()) {
      const reference = getReferenceKey(value, choice);
      expect((getPitchClass(reference) + intervals[degree]) % 12).toBe(getPitchClass(value));
    }
  }
});

it('reflects all nine mode pairs by exchanging the root and fifth', () => {
  for (const mode of PRACTICE_MODES) {
    const mirror = getMirrorMode(mode);
    expect(mirror.intervals).toEqual(mode.intervals.map(n => (19 - n) % 12).sort((a, b) => a - b));
    expect(mirror.intervals[2]).not.toBe(mode.intervals[2]);
    expect(getMirrorMode(mirror)).toEqual(mode);
  }
});

it.each([
  ['?box=1&tonic=4', 'G', 'D', 'Mixolydian'],
  ['?box=1&primitive=Z&tonic=4&alter=3', 'G', 'D', 'Phrygian Dominant'],
  ['?hold=minor&group=0&variant=2', 'G', 'E', 'Harmonic Minor'],
  ['?hold=major&group=2&variant=1', 'D', 'D', 'Lydian Dominant'],
  ['?mode=mixolydian', 'D', 'D', 'Mixolydian'],
  ['?mode=dorian&root-follows-mode=1', 'G', 'A', 'Dorian'],
  ['?parent=harmonic-major&mode=harmonic-major', 'F#', 'F#', 'Harmonic Major'],
])('preserves the tonic and mode in older links with %s', (search, key, tonic, name) => {
  const selection = readModalSelection(search, key);
  expect(selection.key).toBe(tonic);
  expect(selection.choice.mode.name).toBe(name);
});
