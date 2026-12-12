import '@testing-library/jest-dom';
import { render, screen } from '@testing-library/react';
import ScalePatternFretboard from '@/components/ScalePatternFretboard';
import { readBoxViewUrl, writeBoxViewUrl, type BoxViewUrlState } from '@/lib/guitar/box-view-url';

it('keeps the fretboard colored while grayscaling only non-arpeggio notes and shape overlays', () => {
  const props = {
    title: 'Arpeggio color test',
    selectedKey: 'E',
    pattern: [[0, 2, 3], [], [], [], [], []], // E, F#, G
    rootPositions: [] as [number, number][],
    activeChordPitchClasses: [6], // Even an active F# must stay gray.
    otherPositionNotes: [{ stringIdx: 1, fret: 0 }], // A
    ghostNotes: [{ stringIdx: 2, fret: 0 }], // D
    shapeOverlays: [{ id: 'shape', points: [[0, 0], [0, 2]] as [number, number][], stroke: '#ff0000' }],
    showTitle: false,
    numFrets: 12,
  };
  const { container, rerender } = render(
    <ScalePatternFretboard {...props} colorPitchClassesOnly={[4, 7]} />
  );
  const matrix = container.querySelector('feColorMatrix[type="saturate"][values="0"]');
  const grayFilter = `url(#${matrix?.parentElement?.id})`;
  const noteGroup = (name: string) => screen.getByText(name).closest('g');

  expect(noteGroup('E')).not.toHaveAttribute('filter');
  expect(noteGroup('G')).not.toHaveAttribute('filter');
  expect(noteGroup('F#')).toHaveAttribute('filter', grayFilter);
  expect(noteGroup('A')).toHaveAttribute('filter', grayFilter);
  expect(noteGroup('D')).toHaveAttribute('filter', grayFilter);
  expect(container.querySelector('g[clip-path]')).toHaveAttribute('filter', grayFilter);
  expect(container.querySelector('svg > rect')).toHaveAttribute('fill', '#3d2817');
  expect(container.querySelector('svg > rect')).not.toHaveAttribute('filter');
  expect(container.querySelector('line[stroke="#cd7f32"]')).toBeInTheDocument();

  rerender(<ScalePatternFretboard {...props} />);
  expect(noteGroup('F#')).not.toHaveAttribute('filter');
  expect(container.querySelector('g[clip-path]')).not.toHaveAttribute('filter');
});

it('stores the new color setting in links and reads older arpeggio links', () => {
  const state: BoxViewUrlState = {
    key: 'G', center: 'major', parent: 'diatonic', mode: 'off', skeletonOnly: false,
    progressions: false, chordNotes: false, arpeggioColors: true,
    targets: [], shapes: true, labels: true, positionLabels: true, halos: true, rootFollowsMode: true,
    otherPositions: false,
  };
  expect(writeBoxViewUrl(state)).toBe('arpeggio-colors=1');
  expect(readBoxViewUrl('?arpeggio-colors=1').arpeggioColors).toBe(true);
  expect(readBoxViewUrl('?arpeggios=1').arpeggioColors).toBe(true);
});
