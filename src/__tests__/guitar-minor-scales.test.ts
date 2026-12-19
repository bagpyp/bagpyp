import { applyMinorBoxTargets, generateBoxShapePatterns, getDisplayOrderedBoxPatterns, getPitchClass } from '@/lib/guitar/box-shapes';
import { buildPentatonicShapeOverlays } from '@/lib/guitar/pentatonic-shape-overlays';
import { deformSkeletonPosition, getMinorScaleDefinition, spellMinorScaleNotes } from '@/lib/guitar/minor-scales';
import { chordNotesFromSymbol, parseChordSequence } from '@/lib/guitar/chord-symbols';
import { getPracticeProgressions } from '@/lib/guitar/progression-recommendations';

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
    progressions.flatMap(p => parseChordSequence(p.chordNames)).flatMap(chordNotesFromSymbol).forEach((note) => {
      expect(definition.intervals).toContain((getPitchClass(note) - root + 12) % 12);
    });
  });
});

it.each(keys)('shares a raised-seventh skeleton across %s harmonic and melodic minor', (key) => {
  const harmonic = generateBoxShapePatterns(key, 'harmonic-minor');
  const melodic = generateBoxShapePatterns(key, 'melodic-minor');
  harmonic.forEach((box, index) => expect(box.skeleton!.pattern).toEqual(melodic[index].skeleton!.pattern));
});

it.each(keys)('places each %s harmonic minor ♭6 only one fret after a 5 on the same string', (key) => {
  const root = getPitchClass(key);
  generateBoxShapePatterns(key, 'harmonic-minor').forEach((box) => {
    box.pattern.forEach((frets, stringIndex) => {
      const interval = (fret: number) => (tuning[stringIndex] + fret - root + 12) % 12;
      const fifths = frets.filter((fret) => interval(fret) === 7);
      const flatSixths = frets.filter((fret) => interval(fret) === 8);
      expect(flatSixths).toEqual(fifths.map((fret) => fret + 1));
    });
  });
});

it.each(keys)('places the %s melodic sixth two frets before each playable blue stack seventh', (key) => {
  const root = getPitchClass(key);
  generateBoxShapePatterns(key, 'melodic-minor').forEach((box) => {
    const skeleton = box.skeleton!;
    const overlays = buildPentatonicShapeOverlays(
      skeleton.sourcePattern, skeleton.majorCenterKey, skeleton.deformation
    );
    const stackSevenths = overlays
      .filter(({ id }) => id === 'stack' || /^stack-\d+$/.test(id))
      .flatMap(({ points }) => points.slice(0, -1))
      .filter(([stringIndex, fret]) => stringIndex >= 0 && stringIndex < 6 && fret >= 2
        && (tuning[stringIndex] + fret - root + 24) % 12 === 11);
    stackSevenths.forEach(([stringIndex, seventhFret]) => {
      expect(box.pattern[stringIndex]).toContain(seventhFret - 2);
    });
  });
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

it.each(keys)('uses identical %s fingerings for hand-built and named middle-pinch scales', key => {
  const harmonic = getDisplayOrderedBoxPatterns(generateBoxShapePatterns(key, 'harmonic-minor'), 'harmonic-minor');
  const melodic = getDisplayOrderedBoxPatterns(generateBoxShapePatterns(key, 'melodic-minor'), 'melodic-minor');
  const root = getPitchClass(key);
  const pitches = (intervals: number[]) => intervals.map(interval => (interval + root) % 12);
  harmonic.forEach((box, index) => {
    expect(box.skeleton).toEqual(melodic[index].skeleton);
    expect(applyMinorBoxTargets(box, false, pitches([2, 8])).pattern).toEqual(box.pattern);
    expect(applyMinorBoxTargets(box, false, pitches([2, 9])).pattern).toEqual(melodic[index].pattern);
    for (const target of [1, 2, 4, 6, 8, 9, 10]) {
      const { pattern } = applyMinorBoxTargets(box, false, pitches([target]));
      expect(intervalsIn(pattern, root)).toEqual([0, 3, 5, 7, 11, target].sort((a, b) => a - b));
      expect(pattern[0]).toEqual(pattern[5]);
      expect(pattern.flat().every(fret => fret >= 0 && fret <= 24)).toBe(true);
    }
  });
});
