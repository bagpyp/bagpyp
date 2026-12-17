import { getMajorKeyOptions, getPitchClass } from '@/lib/guitar/box-shapes';
import {
  buildModalPosition, getChangingDegrees, getGeometryIntervals, getGeometryMode, MODAL_POSITIONS,
  MODAL_PRIMITIVES, TRIAD_PRACTICE, type ModalPrimitive,
} from '@/lib/guitar/modal-boxes';

const TUNING = [4, 9, 2, 7, 11, 4];
const GEOMETRY_VARIANTS = [[false, false], [true, false], [false, true], [true, true]];

it('maps the fifths order to XXXYYZZ and reflects all nine mode pairs', () => {
  expect([4, 0, 3, 6, 2, 5, 1].map(degree =>
    MODAL_POSITIONS.find(box => box.tonicDegree === degree)?.primitive
  ).join('')).toBe('XXXYYZZ');
  expect(new Set([...TRIAD_PRACTICE.major.flat(), ...TRIAD_PRACTICE.minor.flat()].map(mode => mode.id)).size).toBe(18);
  TRIAD_PRACTICE.major.flat().forEach((mode, index) => {
    const reflected = mode.intervals.map(interval => (19 - interval) % 12).sort((a, b) => a - b);
    expect(TRIAD_PRACTICE.minor.flat()[index].intervals).toEqual(reflected);
  });
});

it.each(getMajorKeyOptions().map(({ value }) => value))('keeps the fixed notes and every scale pitch in range in %s', (key) => {
  const root = getPitchClass(key);
  const variants = (Object.keys(MODAL_PRIMITIVES) as ModalPrimitive[]).flatMap(primitive =>
    GEOMETRY_VARIANTS.map(flags => getGeometryIntervals(primitive, flags))
  );

  function checkPattern(pattern: number[][], intervals: number[], tonic: number) {
    const pitches = new Set<number>();
    pattern.forEach((row, string) => {
      expect(row).toEqual([...new Set(row)].sort((a, b) => a - b));
      row.forEach(fret => {
        expect(fret).toBeGreaterThanOrEqual(0);
        expect(fret).toBeLessThanOrEqual(24);
        pitches.add((TUNING[string] + fret - tonic + 12) % 12);
      });
    });
    expect([...pitches].sort((a, b) => a - b)).toEqual([...intervals].sort((a, b) => a - b));
  }

  for (const box of MODAL_POSITIONS) {
    expect(box.primitives).toContain(box.primitive);
    for (const primitive of box.primitives) {
      const moves: readonly number[] = MODAL_PRIMITIVES[primitive].degrees;
      const shapes = GEOMETRY_VARIANTS.map(flags => {
        const intervals = getGeometryIntervals(primitive, flags);
        expect(getGeometryMode(intervals, 0).name).toBeTruthy();
        const { pattern, degrees } = buildModalPosition(box, key, intervals, variants, 'geometry');
        checkPattern(pattern, intervals, root);
        return pattern.map((row, string) => row.filter((_, index) => !moves.includes(degrees[string][index])));
      });
      expect(shapes[0].map(row => row.length)).toEqual([2, 2, 2, 2, 2, 2]);
      shapes.slice(1).forEach(skeleton => expect(skeleton).toEqual(shapes[0]));
    }

    for (const quality of ['major', 'minor'] as const) {
      const triadTonic = quality === 'major' ? root : (root + 9) % 12;
      const allModes = TRIAD_PRACTICE[quality].flat().map(mode => mode.intervals);
      let heldTriad: number[][] | undefined;
      for (const group of TRIAD_PRACTICE[quality]) {
        const moves = getChangingDegrees(group);
        expect(moves).toHaveLength(2);
        expect(moves.some(degree => [0, 2, 4].includes(degree))).toBe(false);
        let heldSkeleton: number[][] | undefined;
        for (const mode of group) {
          const { pattern, degrees } = buildModalPosition(box, key, mode.intervals, allModes, quality);
          checkPattern(pattern, mode.intervals, triadTonic);
          const triad = pattern.map((row, string) => row.filter((_, index) => [0, 2, 4].includes(degrees[string][index])));
          const skeleton = pattern.map((row, string) => row.filter((_, index) => !moves.includes(degrees[string][index])));
          heldTriad ??= triad;
          heldSkeleton ??= skeleton;
          expect(triad).toEqual(heldTriad);
          expect(skeleton).toEqual(heldSkeleton);
        }
      }
    }
  }
});
