import type { BoxShapePattern } from './box-shapes';

const TUNING = [4, 9, 2, 7, 11, 4];
const pitchAt = (string: number, fret: number) => (TUNING[string] + fret + 24) % 12;

export interface PracticeBoxStep {
  id: string;
  shape: BoxShapePattern;
  stringIndex: number;
  rootFret: number;
  direction: 'behind' | 'bridge';
}

/** Reorder existing boxes around their visible tonics without moving any notes. */
export function getPracticeBoxSequence(
  patterns: BoxShapePattern[],
  rootPitchClass: number,
  { rootIsTarget = false, skeletonOnly = false } = {},
): PracticeBoxStep[] {
  const sequence: PracticeBoxStep[] = [];
  for (let stringIndex = 0; stringIndex < 6; stringIndex++) {
    const occurrences = patterns.flatMap(shape => {
      const pattern = skeletonOnly && shape.skeleton ? shape.skeleton.pattern : shape.pattern;
      const frets = new Set(pattern[stringIndex]);
      if (rootIsTarget) {
        // Include mode tonics drawn as targets within the existing box window.
        const first = Math.min(shape.windowStart, (pattern[stringIndex][0] ?? shape.windowStart) - 1);
        for (let fret = Math.max(0, first); fret <= shape.windowEnd; fret++) {
          if (pitchAt(stringIndex, fret) === rootPitchClass) frets.add(fret);
        }
      }
      const first = Math.min(...frets);
      const last = Math.max(...frets);
      return [...frets].filter(fret => pitchAt(stringIndex, fret) === rootPitchClass)
        .map(rootFret => ({ shape, rootFret, first, last }));
    });
    const roots = [...new Set(occurrences.map(occurrence => occurrence.rootFret))].sort((a, b) => a - b);
    for (const rootFret of roots) {
      const atRoot = occurrences.filter(occurrence => occurrence.rootFret === rootFret);
      for (const direction of ['behind', 'bridge'] as const) {
        // Boundary roots may have only one box. Never borrow a box from an
        // octave away, clip a shape, or fill its missing strings with new notes.
        const candidates = atRoot.filter(occurrence => direction === 'behind'
          ? occurrence.first < rootFret && occurrence.last === rootFret
          : occurrence.last > rootFret);
        candidates.sort((a, b) => b.first - a.first
          || (direction === 'bridge' ? a.last - b.last : 0)
          || a.shape.shapeNumber - b.shape.shapeNumber);
        const candidate = candidates[0];
        if (candidate) sequence.push({ id: `${stringIndex}-${rootFret}-${direction}`,
          shape: candidate.shape, stringIndex, rootFret, direction });
      }
    }
  }
  return sequence;
}
