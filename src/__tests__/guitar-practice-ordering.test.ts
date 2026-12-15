import { generateBoxShapePatterns, getBoxPositionLabel, getDisplayOrderedBoxPatterns,
  getPitchClass, getRelativeMinorKeyFromMajor } from '@/lib/guitar/box-shapes';
import { getPracticeBoxSequence } from '@/lib/guitar/practice-ordering';

const boxes = (majorKey: string) => getDisplayOrderedBoxPatterns(
  generateBoxShapePatterns(getRelativeMinorKeyFromMajor(majorKey), 'pentatonic'), 'pentatonic',
);

it('orders the fixed C major positions by root from string 6 through string 1', () => {
  const shapes = boxes('C');
  const original = JSON.stringify(shapes);
  const steps = getPracticeBoxSequence(shapes, 0);
  expect(steps).toHaveLength(12);
  expect(steps.map(step => {
    const label = getBoxPositionLabel(step.shape, 0)!;
    return `${label.number}${label.form}`;
  })).toEqual(['1G', '2E', '4C', '5A', '2E', '3D', '5A', '1G', '4C', '3D', '1G', '2E']);
  expect(steps.filter((step, index) => index === 0 || step.stringIndex !== steps[index - 1].stringIndex
    || step.rootFret !== steps[index - 1].rootFret).map(step => [6 - step.stringIndex, step.rootFret]))
    .toEqual([[6, 8], [5, 3], [4, 10], [3, 5], [2, 1], [2, 13], [1, 8]]);
  expect(JSON.stringify(shapes)).toBe(original);
  expect(new Set(steps.map(step => step.id)).size).toBe(12);
});

it('keeps 3D at its existing frets instead of moving it behind first-fret C', () => {
  const shapes = boxes('C');
  const steps = getPracticeBoxSequence(shapes, 0);
  expect(steps.filter(step => step.stringIndex === 4 && step.rootFret === 1)
    .map(step => [step.shape.shapeNumber, step.direction])).toEqual([[4, 'bridge']]);
  expect(steps.filter(step => step.stringIndex === 4 && step.rootFret === 13)
    .map(step => [step.shape.shapeNumber, step.direction])).toEqual([[3, 'behind']]);
  const original3D = shapes.find(shape => shape.shapeNumber === 3)!;
  steps.filter(step => step.shape.shapeNumber === 3).forEach(step => expect(step.shape).toBe(original3D));
});

it.each(['C', 'G', 'D', 'A', 'E', 'B', 'F#', 'Db', 'Ab', 'Eb', 'Bb', 'F'])(
  'reuses the original %s major boxes, including notes and windows', key => {
    const shapes = boxes(key);
    const steps = getPracticeBoxSequence(shapes, getPitchClass(key));
    expect(steps.length).toBeGreaterThan(0);
    steps.forEach((step, index) => {
      expect(step.shape).toBe(shapes.find(shape => shape.id === step.shape.id));
      expect(step.shape.pattern[step.stringIndex]).toContain(step.rootFret);
      const frets = step.shape.pattern[step.stringIndex];
      if (step.direction === 'behind') expect(Math.max(...frets)).toBe(step.rootFret);
      else expect(Math.max(...frets)).toBeGreaterThan(step.rootFret);
      const previous = steps[index - 1];
      if (previous) {
        expect(step.stringIndex).toBeGreaterThanOrEqual(previous.stringIndex);
        if (step.stringIndex === previous.stringIndex) expect(step.rootFret).toBeGreaterThanOrEqual(previous.rootFret);
      }
    });
  },
);

it('uses only the existing bridge-side box at open G and the existing nut-side box at fret 12', () => {
  const steps = getPracticeBoxSequence(boxes('G'), 7);
  const openG = steps.filter(step => step.stringIndex === 3 && step.rootFret === 0);
  expect(openG.map(step => [step.shape.shapeNumber, step.direction])).toEqual([[1, 'bridge']]);
  expect(openG[0].shape.pattern[3]).toEqual([0, 2]);
  expect(steps.filter(step => step.stringIndex === 3 && step.rootFret === 12)
    .map(step => [step.shape.shapeNumber, step.direction])).toEqual([[5, 'behind']]);
});

it('orders minor shapes around the minor tonic without moving the positions', () => {
  const patterns = getDisplayOrderedBoxPatterns(generateBoxShapePatterns('C', 'pentatonic'), 'pentatonic');
  const steps = getPracticeBoxSequence(patterns, 0);
  expect(steps.slice(0, 2).map(step => step.shape.shapeNumber)).toEqual([5, 1]);
  expect(steps.slice(2, 4).map(step => step.shape.shapeNumber)).toEqual([3, 4]);
  steps.forEach(step => expect(step.shape).toBe(patterns.find(pattern => pattern.id === step.shape.id)));
});
