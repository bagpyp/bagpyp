import { generateBoxShapePatterns, getMajorKeyOptions, getPitchClass } from '@/lib/guitar/box-shapes';
import { getGeometryIntervals, MODAL_PRIMITIVES, type ModalPrimitive } from '@/lib/guitar/modal-boxes';
import { getModalFingerings } from '@/lib/guitar/modal-fingerings';

const MIDI_TUNING = [40, 45, 50, 55, 59, 64];
const PRIMITIVES: ModalPrimitive[] = ['X', 'Y', 'Z'];
const ALTERATIONS = [[false, false], [true, false], [false, true], [true, true]];

it.each(getMajorKeyOptions().map(option => option.value))(
  'keeps the five connected skeletons and string assignments through all four choices in %s',
  key => {
    for (const primitive of PRIMITIVES) {
      const reference = getModalFingerings(key, primitive, [false, false]);
      expect(reference.map(box => box.number).sort()).toEqual([1, 2, 3, 4, 5]);
      reference.forEach(({ skeleton, overlays }, index) => {
        const next = reference[(index + 1) % 5];
        expect(skeleton.map(row => row[1])).toEqual(next.skeleton.map(row => row[0] + (index === 4 ? 12 : 0)));
        expect(skeleton.map(row => row.length)).toEqual([2, 2, 2, 2, 2, 2]);
        // Every visible vertex belongs to the skeleton, including the clipped
        // rectangle and stack continuations at the two edges of the neck.
        const vertices = overlays.flatMap(({ points }) => points);
        const visible = skeleton.map((_, string) =>
          [...new Set(vertices.filter(([s]) => s === string).map(([, fret]) => fret))].sort((a, b) => a - b)
        );
        expect(visible).toEqual(skeleton);
      });

      for (const altered of ALTERATIONS) {
        const intervals = getGeometryIntervals(primitive, altered);
        const boxes = getModalFingerings(key, primitive, altered);
        boxes.forEach(({ pattern, ...fixed }, index) => {
          const { pattern: original, ...expectedFixed } = reference[index];
          expect(fixed).toEqual(expectedFixed);
          expect(pattern.map(row => row.length)).toEqual(original.map(row => row.length));
          expect(pattern.every(row => row.length >= 2 && row.length <= 3)).toBe(true);
          expect(pattern.flat().every(fret => fret >= 0 && fret <= 24)).toBe(true);
          const moving: readonly number[] = MODAL_PRIMITIVES[primitive].degrees;
          expect(pattern.map((row, s) => row.filter((_, i) => !moving.includes(fixed.degrees[s][i]))))
            .toEqual(fixed.skeleton);

          const pitches = pattern.flatMap((row, string) => row.map(fret => MIDI_TUNING[string] + fret));
          expect([16, 17]).toContain(pitches.length);
          const start = fixed.degrees[0][0];
          const root = pitches[0] - intervals[start];
          expect(root % 12).toBe(getPitchClass(key));
          expect(fixed.degrees.flat()).toEqual(pitches.map((_, i) => (start + i) % 7));
          expect(pitches).toEqual(pitches.map((_, i) =>
            root + intervals[(start + i) % 7] + 12 * Math.floor((start + i) / 7)
          ));
        });
      }
    }
  }
);

it('uses the familiar open E minor boxes for Y and deforms the third for X and Z', () => {
  const y = getModalFingerings('G', 'Y', [false, false]);
  expect(y.map(box => box.skeleton)).toEqual(generateBoxShapePatterns('E', 'pentatonic').map(box => box.pattern));
  const x = getModalFingerings('G', 'X', [false, false]);
  expect(x[0].skeleton).toEqual([[2, 5], [2, 3], [2, 4], [2, 4], [1, 5], [2, 5]]);
  const z = getModalFingerings('G', 'Z', [false, false]);
  expect(z.map(box => box.number)).toEqual([2, 3, 4, 5, 1]);
  expect(z[4].skeleton).toEqual([[10, 14], [10, 12], [10, 12], [11, 12], [10, 13], [10, 14]]);
  expect(z[4].pattern).toEqual([[10, 12, 14], [10, 12, 14], [10, 12, 14], [11, 12], [10, 12, 13], [10, 12, 14]]);
});
