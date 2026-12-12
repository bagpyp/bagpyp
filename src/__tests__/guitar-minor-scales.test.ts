import { generateBoxShapePatterns, getDisplayOrderedBoxPatterns, getPitchClass } from '@/lib/guitar/box-shapes';
import { buildMinorSixthStackConnections, buildPentatonicShapeOverlays } from '@/lib/guitar/pentatonic-shape-overlays';
import { deformSkeletonPosition, getMinorScaleDefinition, spellMinorScaleNotes } from '@/lib/guitar/minor-scales';
import { getChordCheatSheetData, getPracticeProgressions } from '@/lib/guitar/progression-recommendations';

const tuning = [4, 9, 2, 7, 11, 4];
const keys = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
const families = ['natural-minor', 'harmonic-minor', 'melodic-minor'] as const;
const intervalsIn = (pattern: number[][], root: number) => [...new Set(pattern.flatMap((frets, stringIndex) =>
  frets.map((fret) => (tuning[stringIndex] + fret - root + 24) % 12)))].sort((a, b) => a - b);

describe.each(families)('%s skeleton boxes', (family) => {
  it.each(keys)('generates five complete, bounded %s boxes with matching geometry and chords', (key) => {
    const definition = getMinorScaleDefinition(family);
    const root = getPitchClass(key);
    const boxes = generateBoxShapePatterns(key, family);
    expect(boxes).toHaveLength(5);
    boxes.forEach((box) => {
      expect(intervalsIn(box.pattern, root)).toEqual(definition.intervals);
      expect(intervalsIn(box.skeleton!.pattern, root)).toEqual(definition.skeletonIntervals);
      box.skeleton!.pattern.forEach((frets) => expect(frets).toHaveLength(2));
      box.pattern.flat().forEach((fret) => {
        expect(fret).toBeGreaterThanOrEqual(0);
        expect(fret).toBeLessThanOrEqual(24);
      });
      expect(box.pattern[0]).toEqual(box.pattern[5]);
      expect(box.rootPositions.length).toBeGreaterThan(0);

      const skeleton = box.skeleton!;
      const overlays = buildPentatonicShapeOverlays(skeleton.sourcePattern, skeleton.majorCenterKey, skeleton.deformation);
      expect(overlays.some((overlay) => overlay.id === 'rectangle')).toBe(true);
      expect(overlays.some((overlay) => overlay.id === 'stack')).toBe(true);
      overlays.filter((overlay) => !overlay.id.startsWith('rectangle-ext')).forEach((overlay) => {
        expect(overlay.points[0]).toEqual(overlay.points[overlay.points.length - 1]);
        overlay.points.forEach(([stringIndex, fret]) => {
          if (stringIndex >= 0 && stringIndex < 6) expect(skeleton.pattern[stringIndex]).toContain(fret);
        });
      });
    });
    const ordered = getDisplayOrderedBoxPatterns(boxes, family);
    ordered.forEach((box, index) => {
      if (index > 0) expect(box.windowStart).toBeGreaterThanOrEqual(ordered[index - 1].windowStart);
      expect(intervalsIn(box.pattern, root)).toEqual(definition.intervals);
    });

    const progressions = getPracticeProgressions({
      tonalCenterMode: 'minor', scaleFamily: family, majorCenterKey: 'C', minorCenterKey: key,
      hexatonicMode: 'off', visibleTargetIntervals: [],
    });
    expect(progressions.length).toBeGreaterThan(0);
    getChordCheatSheetData(progressions).uniqueNotes.forEach((note) => {
      expect(definition.intervals).toContain((getPitchClass(note) - root + 12) % 12);
    });
  });
});

it.each(keys)('shares a raised-seventh skeleton across %s harmonic and melodic minor', (key) => {
  const harmonic = generateBoxShapePatterns(key, 'harmonic-minor');
  const melodic = generateBoxShapePatterns(key, 'melodic-minor');
  harmonic.forEach((box, index) => expect(box.skeleton!.pattern).toEqual(melodic[index].skeleton!.pattern));
});

it.each(keys)('places the %s melodic sixth to the right of each blue-stack fifth', (key) => {
  const root = getPitchClass(key);
  generateBoxShapePatterns(key, 'melodic-minor').forEach((box) => {
    const skeleton = box.skeleton!;
    const overlays = buildPentatonicShapeOverlays(
      skeleton.sourcePattern, skeleton.majorCenterKey, skeleton.deformation
    );
    const stackFifths = overlays
      .filter(({ id }) => id === 'stack' || /^stack-\d+$/.test(id))
      .flatMap(({ points }) => points.slice(0, -1))
      .filter(([stringIndex, fret]) => stringIndex >= 0 && stringIndex < 6
        && (tuning[stringIndex] + fret - root + 24) % 12 === 7);
    expect(stackFifths.length).toBeGreaterThan(0);
    stackFifths.forEach(([stringIndex, fifthFret]) => {
      expect(box.pattern[stringIndex]).toContain(fifthFret + 2);
    });
  });
});

it('attaches the new A melodic sixth beside the blue-stack fifth', () => {
  const box = generateBoxShapePatterns('A', 'melodic-minor')[0];
  const skeleton = box.skeleton!;
  const overlays = buildPentatonicShapeOverlays(
    skeleton.sourcePattern, skeleton.majorCenterKey, skeleton.deformation
  );
  const connections = buildMinorSixthStackConnections(overlays, box.pattern, getPitchClass('A'), 9);
  expect(box.pattern[1]).toContain(9);
  expect(connections.map(({ points }) => points)).toContainEqual([[1, 7], [1, 9]]);
  expect(connections.map(({ points }) => points)).toContainEqual([[2, 6], [4, 7]]);
});

it.each(keys)('re-anchors %s melodic minor to an unchanged conventional pentatonic', (key) => {
  const root = getPitchClass(key);
  const boxes = generateBoxShapePatterns(key, 'melodic-minor', { minorSkeletonStrategy: 'reanchored' });
  boxes.forEach((box) => {
    expect(intervalsIn(box.pattern, root)).toEqual([0, 2, 3, 5, 7, 9, 11]);
    expect(intervalsIn(box.skeleton!.pattern, root)).toEqual([0, 2, 5, 7, 9]);
    expect(box.skeleton!.pattern).toEqual(box.skeleton!.sourcePattern);
    expect(box.pattern[0]).toEqual(box.pattern[5]);
  });
});

it('deforms the rectangle to 3–4 and pinches the stack to 2–1–2', () => {
  const boxes = generateBoxShapePatterns('A', 'harmonic-minor');
  const widths = (points: [number, number][]) => {
    const byString = new Map<number, number[]>();
    points.forEach(([stringIndex, fret]) => byString.set(stringIndex, [...(byString.get(stringIndex) ?? []), fret]));
    return [...byString.values()].map((frets) => Math.max(...frets) - Math.min(...frets)).sort();
  };
  boxes.forEach(({ skeleton }) => {
    const overlays = buildPentatonicShapeOverlays(skeleton!.sourcePattern, skeleton!.majorCenterKey, skeleton!.deformation);
    expect(widths(overlays.find(({ id }) => id === 'rectangle')!.points)).toEqual([3, 4]);
    expect(widths(overlays.find(({ id }) => id === 'stack')!.points)).toEqual([1, 2, 2]);
  });
});

it('applies a degree transformation across virtual strings without mutating the source', () => {
  const point: [number, number] = [6, 3]; // virtual E string, G = A minor's b7
  expect(deformSkeletonPosition(point, { rootPitchClass: 9, degreeShifts: { 10: 1 } })).toEqual([6, 4]);
  expect(point).toEqual([6, 3]);
});

it('spells minor scales by degree, including raised sevenths and double flats', () => {
  expect(spellMinorScaleNotes('F#', getMinorScaleDefinition('harmonic-minor').intervals)).toEqual(['F#', 'G#', 'A', 'B', 'C#', 'D', 'E#']);
  expect(spellMinorScaleNotes('Db', getMinorScaleDefinition('natural-minor').intervals)).toEqual(['Db', 'Eb', 'Fb', 'Gb', 'Ab', 'Bbb', 'Cb']);
});
