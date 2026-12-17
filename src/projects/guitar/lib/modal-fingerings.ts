import {
  buildModalPosition,
  MODAL_POSITIONS,
  MODAL_PRIMITIVES,
  PRACTICE_MODES,
} from './modal-boxes';
import type { PentatonicShapeOverlay } from './pentatonic-shape-overlays';

// All four parent scales are themselves among these 18 parallel modes.
// Use one octave envelope so an alteration at the nut never splits a box.
const VARIANTS = PRACTICE_MODES.map(mode => mode.intervals);

function outlineSkeleton(skeleton: number[][], reference: number[][]): PentatonicShapeOverlay[] {
  // Determine where the rectangle and stack meet before any notes move.
  const segments: { rectangle: boolean; strings: number[] }[] = [];
  reference.forEach(([left, right], string) => {
    const rectangle = right - left > 2;
    const previous = segments[segments.length - 1];
    if (previous?.rectangle === rectangle) previous.strings.push(string);
    else segments.push({ rectangle, strings: [string] });
  });

  return segments.map(({ rectangle, strings }) => {
    const stroke = rectangle ? '#ef4444' : '#3b82f6';
    const left = strings.map((string): [number, number] => [string, skeleton[string][0]]);
    const right = strings.map((string): [number, number] => [string, skeleton[string][1]]).reverse();
    const points = [...left, ...right];
    if (strings.length > 1) points.push(left[0]);
    return {
      id: `${rectangle ? 'rectangle' : 'stack'}-${strings[0]}`,
      points,
      stroke,
      strokeWidth: 5,
      opacity: 0.9,
      fill: strings.length > 1 ? stroke : undefined,
      fillOpacity: 0.5,
    };
  });
}

export function getModalFingerings(key: string, intervals: number[]) {
  return MODAL_POSITIONS.map(position => {
    // 'major' keeps degree 1 anchored to key, even for minor modes.
    const { pattern, degrees, fretRange } = buildModalPosition(position, key, intervals, VARIANTS, 'major');
    const { number, primitive } = position;
    const targets: readonly number[] = MODAL_PRIMITIVES[primitive].degrees;
    const reduceToSkeleton = (frets: number[][]) => frets.map((row, string) =>
      row.filter((_, index) => !targets.includes(degrees[string][index]))
    );
    const skeleton = reduceToSkeleton(pattern);
    const overlays = outlineSkeleton(skeleton, reduceToSkeleton(position.frets));
    return { number, primitive, pattern, degrees, skeleton, overlays, fretRange };
  }).sort((a, b) => a.pattern[0][0] - b.pattern[0][0]);
}
