import { generateBoxShapePatterns, getNoteName, getPitchClass } from './box-shapes';
import { STRING_TUNING_MIDI } from './constants';
import { deformSkeletonPattern, type SkeletonDeformation } from './minor-scales';
import { getGeometryIntervals, MAJOR_DEGREES, type ModalPrimitive } from './modal-boxes';
import { buildPentatonicShapeOverlays } from './pentatonic-shape-overlays';

const TEMPLATES = generateBoxShapePatterns('E', 'pentatonic');
const REFERENCE_ROOT = getPitchClass('G');

// Relative to G major / E minor pentatonic, X lowers A major's third
// and Z raises D minor's third (the root of its relative major, F).
const SOURCES: Record<ModalPrimitive, { offset: number; degreeShifts: SkeletonDeformation['degreeShifts'] }> = {
  X: { offset: 2, degreeShifts: { 4: -1 } },
  Y: { offset: 0, degreeShifts: {} },
  Z: { offset: -2, degreeShifts: { 0: 1 } },
};

function transpose(pattern: number[][], shift: number) {
  return pattern.map(row => row.map(fret => fret + shift));
}

function fillSkeleton(skeleton: number[][], root: number, shifts: number[]) {
  const center = (Math.min(...skeleton.flat()) + Math.max(...skeleton.flat())) / 2;
  const anchors = skeleton.flatMap((row, string) =>
    row.map(fret => ({ string, midi: STRING_TUNING_MIDI[string] + fret }))
  );
  const rows = skeleton.map(() => [] as { fret: number; degree: number }[]);
  const degreeOf = (midi: number) => MAJOR_DEGREES.indexOf((midi - root) % 12);

  for (const [i, anchor] of anchors.entries()) {
    const previous = anchors[i - 1];
    if (previous) {
      for (let midi = previous.midi + 1; midi < anchor.midi; midi++) {
        const degree = degreeOf(midi);
        if (degree < 0) continue;
        // At a string crossing, minimise reach for BOTH spellings of the
        // added note. A one-fret change must never change the string.
        const distance = (string: number) =>
          Math.abs(midi + shifts[degree] / 2 - STRING_TUNING_MIDI[string] - center);
        const string = distance(previous.string) <= distance(anchor.string) ? previous.string : anchor.string;
        rows[string].push({ fret: midi - STRING_TUNING_MIDI[string], degree });
      }
    }
    rows[anchor.string].push({
      fret: anchor.midi - STRING_TUNING_MIDI[anchor.string],
      degree: degreeOf(anchor.midi),
    });
  }
  return rows;
}

/** Key is the reference major, independent of which scale tone is the tonic. */
export function getModalFingerings(key: string, primitive: ModalPrimitive, altered: readonly boolean[]) {
  const root = getPitchClass(key);
  const { offset, degreeShifts } = SOURCES[primitive];
  const deformation = { rootPitchClass: root + offset, degreeShifts };
  const shifts = getGeometryIntervals(primitive, [true, true]).map((pitch, i) => pitch - MAJOR_DEGREES[i]);
  const intervals = getGeometryIntervals(primitive, altered);
  return TEMPLATES.map(({ shapeNumber: number, pattern: template }) => {
    const source = transpose(template, root - REFERENCE_ROOT + offset);
    const fixed = deformSkeletonPattern(source, deformation);
    const rows = fillSkeleton(fixed, root, shifts);
    // Fold the whole box at the nut using the same bounds for all four choices.
    const limits = rows.flatMap(row => row.flatMap(({ fret, degree }) => [fret, fret + shifts[degree]]));
    const low = Math.min(...limits);
    const octave = -12 * Math.floor(low / 12);
    const skeleton = transpose(fixed, octave);
    const degrees = rows.map(row => row.map(note => note.degree));
    const pattern = rows.map(row => row.map(({ fret, degree }) =>
      fret + octave + intervals[degree] - MAJOR_DEGREES[degree]
    ));
    const overlays = buildPentatonicShapeOverlays(
      transpose(source, octave), getNoteName(deformation.rootPitchClass), deformation
    );
    const fretRange = { start: Math.max(0, low + octave - 1), end: Math.max(...limits) + octave };
    return { number, primitive, pattern, degrees, skeleton, overlays, fretRange };
  }).sort((a, b) => a.pattern[0][0] - b.pattern[0][0]);
}
