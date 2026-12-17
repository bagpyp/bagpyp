import { getMajorKeyOptions, getPitchClass } from '@/lib/guitar/box-shapes';
import { MAJOR_DEGREES, MODAL_POSITIONS, TRIAD_PRACTICE } from '@/lib/guitar/modal-boxes';
import { getModalFingerings } from '@/lib/guitar/modal-fingerings';

const MIDI_TUNING = [40, 45, 50, 55, 59, 64];
const MODES = [...TRIAD_PRACTICE.major.flat(), ...TRIAD_PRACTICE.minor.flat()];

it.each(getMajorKeyOptions().map(option => option.value))(
  'connects seven ascending runs with stationary roots and fifths across all modes in %s',
  key => {
    const reference = getModalFingerings(key, MAJOR_DEGREES);
    expect(reference.map(box => box.number).sort()).toEqual([1, 2, 3, 4, 5, 6, 7]);
    for (const { intervals } of MODES) {
      const boxes = getModalFingerings(key, intervals);
      expect(boxes.map(box => box.number)).toEqual(reference.map(box => box.number));
      boxes.forEach(({ pattern, degrees, number, skeleton }, index) => {
        if (index > 0) expect(pattern[0].slice(0, 2)).toEqual(boxes[index - 1].pattern[0].slice(1));
        expect(pattern.map(row => row.length)).toEqual(MODAL_POSITIONS[number - 1].frets.map(row => row.length));
        expect(pattern[5]).toEqual(pattern[0]);
        expect(pattern.flat().every(fret => fret >= 0 && fret <= 24)).toBe(true);
        expect(skeleton.map(row => row.length)).toEqual([2, 2, 2, 2, 2, 2]);

        const pitches = pattern.flatMap((row, string) => row.map(fret => MIDI_TUNING[string] + fret));
        const startDegree = number - 1;
        const tonic = pitches[0] - intervals[startDegree];
        expect(tonic % 12).toBe(getPitchClass(key));
        const expectedPitches = Array.from({ length: 17 }, (_, i) => {
          const degree = startDegree + i;
          return tonic + intervals[degree % 7] + 12 * Math.floor(degree / 7);
        });
        expect(pitches).toEqual(expectedPitches);
        const anchors = (rows: number[][]) => rows.map((row, string) =>
          row.filter((_, note) => [0, 4].includes(degrees[string][note]))
        );
        expect(anchors(pattern)).toEqual(anchors(reference[index].pattern));
      });
    }
  }
);

it('retains the reference rectangle and stack groupings even when a span changes', () => {
  const reference = getModalFingerings('G', MAJOR_DEGREES);
  for (const { intervals } of MODES) {
    getModalFingerings('G', intervals).forEach(({ skeleton, overlays }, index) => {
      const groups = (shapes: typeof overlays) => shapes.map(({ stroke, points }) => ({
        stroke, strings: points.map(([string]) => string),
      }));
      expect(groups(overlays)).toEqual(groups(reference[index].overlays));
      const vertices = overlays.flatMap(({ points }) => points);
      const frets = skeleton.map((_, string) =>
        [...new Set(vertices.filter(([s]) => s === string).map(([, fret]) => fret))].sort((a, b) => a - b)
      );
      expect(frets).toEqual(skeleton);
    });
  }
  const ionian = reference.find(box => box.number === 1)!;
  expect(ionian.overlays.map(({ stroke, points }) => [stroke, points.length])).toEqual([
    ['#3b82f6', 2], ['#ef4444', 5], ['#3b82f6', 7],
  ]);
});
