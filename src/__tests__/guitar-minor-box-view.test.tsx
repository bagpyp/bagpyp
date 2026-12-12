import '@testing-library/jest-dom';
import { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import BoxShapes from '@/components/BoxShapes';
import GuitarWorkbench from '@/components/GuitarWorkbench';
import type { BoxScaleFamily } from '@/lib/guitar/box-shapes';
import type { FretboardMarker, FretboardShapeOverlay } from '@/components/ScalePatternFretboard';

jest.mock('@/components/CircleOfFifthsSelector', () => ({
  __esModule: true,
  default: ({ onSelectKey, onSettingsToggle }: { onSelectKey: (key: string) => void; onSettingsToggle: () => void }) => <>
    <button onClick={() => onSelectKey('F#')}>Choose F#</button>
    <button onClick={onSettingsToggle}>Settings</button>
  </>,
}));
jest.mock('@/components/ScalePatternFretboard', () => ({
  __esModule: true,
  default: ({ pattern, markers, rootPitchClassOverride, pitchClassLabels, shapeOverlays, otherPositionNotes }: {
    pattern: number[][]; markers: FretboardMarker[]; rootPitchClassOverride: number;
    pitchClassLabels: Record<number, string>; shapeOverlays: FretboardShapeOverlay[];
    otherPositionNotes: { stringIdx: number; fret: number }[];
  }) => <div data-testid="box" data-pattern={JSON.stringify(pattern)} data-markers={JSON.stringify(markers)}
    data-root={rootPitchClassOverride} data-labels={JSON.stringify(pitchClassLabels)}
    data-overlays={JSON.stringify(shapeOverlays)} data-others={JSON.stringify(otherPositionNotes)} />,
}));
jest.mock('@/components/MajorScaleRunExplorer', () => ({ __esModule: true, default: () => null }));
jest.mock('@/components/ChordCheatSheetPanel', () => ({ __esModule: true, default: () => null }));
jest.mock('@/components/PracticeProgressionsPanel', () => ({ __esModule: true, default: () => null }));

function Workbench({ initialFamily = 'pentatonic', initialKey = 'C' }: { initialFamily?: BoxScaleFamily; initialKey?: string }) {
  const [key, setKey] = useState(initialKey);
  const [family, setFamily] = useState(initialFamily);
  return <BoxShapes selectedMajorKey={key} onSelectedMajorKeyChange={setKey} scaleFamily={family} onScaleFamilyChange={setFamily} />;
}

function expectScale(intervals: number[], root = 9) {
  const tuning = [4, 9, 2, 7, 11, 4];
  const boxes = screen.getAllByTestId('box');
  expect(boxes).toHaveLength(5);
  boxes.forEach((box) => {
    expect(Number(box.dataset.root)).toBe(root);
    const pattern: number[][] = JSON.parse(box.dataset.pattern!);
    const actualIntervals = [...new Set(pattern.flatMap((frets, stringIndex) => frets.map((fret) =>
      (tuning[stringIndex] + fret - root + 24) % 12)))].sort((a, b) => a - b);
    expect(actualIntervals).toEqual(intervals);
    expect(pattern[0]).toEqual(pattern[5]);
  });
}

it('changes from the relative pentatonic pair to three parallel minor scales', () => {
  render(<Workbench />);
  // Hidden pentatonic target and mode choices must not leak into the new scales.
  fireEvent.click(screen.getByRole('button', { name: 'Dorian' }));
  fireEvent.click(screen.getByRole('button', { name: /Harmonic Minor Raised/ }));
  expect(screen.getByRole('button', { name: 'Off' })).toHaveAttribute('aria-pressed', 'true');
  expect(screen.getByRole('heading', { name: 'A Harmonic Minor Skeleton - 5 Box Shapes' })).toBeInTheDocument();
  expectScale([0, 3, 5, 7, 11]);
  fireEvent.click(screen.getByRole('button', { name: 'Harmonic Minor', exact: true }));
  expect(screen.getByRole('heading', { name: 'A Harmonic Minor - 5 Box Shapes' })).toBeInTheDocument();
  expectScale([0, 2, 3, 5, 7, 8, 11]);
  expect(screen.getByText('Heptatonic Modes')).toBeInTheDocument();
  expect(screen.getAllByTestId('box').every((box) => {
    const markers: FretboardMarker[] = JSON.parse(box.dataset.markers!);
    return markers.some((marker) => marker.stroke === '#fbbf24' && marker.positions.length > 0);
  })).toBe(true);

  fireEvent.click(screen.getByRole('button', { name: 'Play skeleton only' }));
  expectScale([0, 3, 5, 7, 11]);
  fireEvent.click(screen.getByRole('button', { name: /Melodic Minor Raised/ }));
  expectScale([0, 3, 5, 7, 11]);
  fireEvent.click(screen.getByRole('button', { name: 'Melodic Minor', exact: true }));
  expectScale([0, 2, 3, 5, 7, 9, 11]);
  fireEvent.click(screen.getByRole('button', { name: 'Diatonic' }));
  fireEvent.click(screen.getByRole('button', { name: 'Aeolian' }));
  expectScale([0, 2, 3, 5, 7, 8, 10]);
  fireEvent.click(screen.getByRole('button', { name: 'Off' }));
  expect(screen.getByRole('heading', { name: 'A Minor Pentatonic - 5 Box Shapes' })).toBeInTheDocument();
});

it('attaches each visible melodic-minor sixth to a blue stack', () => {
  render(<Workbench initialKey="C" />);
  fireEvent.click(screen.getByRole('button', { name: /Melodic Minor Raised/ }));
  fireEvent.click(screen.getByRole('button', { name: /^Melodic Minor$/ }));

  for (const box of screen.getAllByTestId('box')) {
    const pattern: number[][] = JSON.parse(box.dataset.pattern!);
    const overlays: FretboardShapeOverlay[] = JSON.parse(box.dataset.overlays!);
    const sixthPositions = pattern.flatMap((frets, stringIndex) => frets
      .filter((fret) => ([4, 9, 2, 7, 11, 4][stringIndex] + fret) % 12 === 6)
      .map((fret) => `${stringIndex}:${fret}`));
    const stackPoints = new Set(overlays
      .filter(({ id }) => id === 'stack' || /^stack-\d+$/.test(id))
      .flatMap(({ points }) => points.slice(0, -1).map(([stringIndex, fret]) => `${stringIndex}:${fret}`)));
    const connections = overlays.filter(({ id }) => id.startsWith('stack-six-'));

    expect(sixthPositions.length).toBeGreaterThan(0);
    expect(new Set(connections.map(({ points }) => points[1].join(':')))).toEqual(new Set(sixthPositions));
    connections.forEach(({ points }) => expect(stackPoints.has(points[0].join(':'))).toBe(true));
  }

  fireEvent.click(screen.getByRole('button', { name: 'Play skeleton only' }));
  screen.getAllByTestId('box').forEach((box) => {
    const overlays: FretboardShapeOverlay[] = JSON.parse(box.dataset.overlays!);
    expect(overlays.some(({ id }) => id.startsWith('stack-six-'))).toBe(false);
  });
});

it('enters harmonic minor from a major center and lets the five-note skeleton play alone', () => {
  render(<Workbench initialKey="C" />);
  fireEvent.click(screen.getByRole('button', { name: /Harmonic Minor Raised/ }));
  expectScale([0, 3, 5, 7, 11]);
  expect(screen.getByRole('button', { name: 'Off' })).toHaveAttribute('aria-pressed', 'true');
  fireEvent.click(screen.getByRole('button', { name: 'Harmonic Minor', exact: true }));
  expect(screen.getByRole('heading', { name: 'A Harmonic Minor - 5 Box Shapes' })).toBeInTheDocument();
  expectScale([0, 2, 3, 5, 7, 8, 11]);
  expect(screen.getAllByText('Raised-seventh skeleton')).toHaveLength(2);
  fireEvent.click(screen.getByRole('button', { name: 'Play skeleton only' }));
  expectScale([0, 3, 5, 7, 11]);
  expect(screen.queryByText('Single-Note Targets')).not.toBeInTheDocument();
  expect(screen.getAllByTestId('box').every((box) => {
    const markers: FretboardMarker[] = JSON.parse(box.dataset.markers!);
    return markers.some((marker) => marker.stroke === '#fbbf24' && marker.positions.length > 0);
  })).toBe(true);
});

it('keeps melodic minor geometry fixed while rotating through its modes', () => {
  render(<Workbench initialFamily="melodic-minor" initialKey="A" />);
  expectScale([0, 2, 3, 5, 7, 9, 11]);
  const baseGeometry = () => screen.getAllByTestId('box').map((box) =>
    (JSON.parse(box.dataset.overlays!) as FretboardShapeOverlay[])
      .filter(({ id }) => !id.startsWith('stack-six-')));
  const originalOverlays = baseGeometry();
  fireEvent.click(screen.getByRole('button', { name: 'Target tones' }));
  expectScale([0, 3, 5, 7, 11]);
  expect(baseGeometry()).toEqual(originalOverlays);
  fireEvent.click(screen.getByRole('button', { name: 'Pentatonic (5)' }));
  fireEvent.click(screen.getByRole('button', { name: /Melodic Minor Raised/ }));
  fireEvent.click(screen.getByRole('button', { name: 'Lydian Dominant' }));
  expect(screen.getByRole('heading', { name: 'D Lydian Dominant - 5 Box Shapes' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Play skeleton only' }));
  expectScale([0, 2, 6, 7, 10], 2);
  expect(baseGeometry()).toEqual(originalOverlays);
  fireEvent.click(screen.getByRole('button', { name: 'Show all seven notes' }));
  expectScale([0, 2, 4, 6, 7, 9, 10], 2);
});

it('shows Phrygian Dominant over the same harmonic-minor skeleton', () => {
  render(<Workbench initialKey="C" />);
  fireEvent.click(screen.getByRole('button', { name: /Harmonic Minor Raised/ }));
  expect(screen.getByRole('button', { name: 'Off' })).toHaveAttribute('aria-pressed', 'true');
  const positions = screen.getAllByTestId('box').map((box) => box.dataset.pattern);
  const overlays = screen.getAllByTestId('box').map((box) => box.dataset.overlays);
  fireEvent.click(screen.getByRole('button', { name: 'Phrygian Dominant' }));
  expect(screen.getByRole('heading', { name: 'E Phrygian Dominant - 5 Box Shapes' })).toBeInTheDocument();
  expect(screen.getByText('A Harmonic Minor → E Phrygian Dominant')).toBeInTheDocument();
  expect(screen.getByText(/Parent skeleton 1 · ♭3 · 4 · 5 · 7/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Play skeleton only' }));
  expect(screen.getAllByTestId('box').map((box) => box.dataset.pattern)).toEqual(positions);
  expect(screen.getAllByTestId('box').map((box) => box.dataset.overlays)).toEqual(overlays);
  expect(screen.getAllByTestId('box').every((box) => Number(box.dataset.root) === 4)).toBe(true);
});

it('selects minor tonics directly and spells the leading tone correctly', () => {
  render(<Workbench initialFamily="harmonic-minor" initialKey="A" />);
  fireEvent.click(screen.getByRole('button', { name: 'Choose F#' }));
  expectScale([0, 2, 3, 5, 7, 8, 11], 6);
  expect(screen.getByRole('heading', { name: 'F# Harmonic Minor - 5 Box Shapes' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
  fireEvent.click(screen.getByText('Show interval labels'));
  const labels = JSON.parse(screen.getAllByTestId('box')[0].dataset.labels!);
  expect(labels[5]).toBe('E#');
});

it('keeps other-position notes inside the selected skeleton when targets are hidden', () => {
  render(<Workbench initialFamily="harmonic-minor" initialKey="A" />);
  fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
  fireEvent.click(screen.getByText('Show notes from other positions'));
  fireEvent.click(screen.getByRole('button', { name: 'Target tones' }));
  const tuning = [4, 9, 2, 7, 11, 4];
  screen.getAllByTestId('box').forEach((box) => {
    const others: { stringIdx: number; fret: number }[] = JSON.parse(box.dataset.others!);
    expect(others.length).toBeGreaterThan(0);
    others.forEach(({ stringIdx, fret }) => expect([0, 3, 5, 7, 11]).toContain((tuning[stringIdx] + fret - 9 + 24) % 12));
  });
});

it('restores the key, parent, mode, and skeleton view from a shareable URL', () => {
  window.history.replaceState(null, '', '/projects/guitar/boxes/pentatonic');
  const first = render(<GuitarWorkbench initialSection="boxes" boxFamily="pentatonic"
    syncBoxUrl routeUrl="/projects/guitar/boxes/pentatonic" />);
  fireEvent.click(screen.getByRole('button', { name: /Harmonic Minor Raised/ }));
  expect(window.location.search).toContain('parent=harmonic-minor');
  expect(window.location.search).toContain('mode=off');
  fireEvent.click(screen.getByRole('button', { name: 'Phrygian Dominant' }));
  fireEvent.click(screen.getByRole('button', { name: 'Play skeleton only' }));
  fireEvent.click(screen.getByRole('button', { name: 'Choose F#' }));
  expect(window.location.search).toContain('key=F%23');
  expect(window.location.search).toContain('mode=phrygian-dominant');
  expect(window.location.search).toContain('tones=skeleton');
  first.unmount();

  render(<GuitarWorkbench initialSection="boxes" boxFamily="pentatonic"
    syncBoxUrl routeUrl="/projects/guitar/boxes/pentatonic" />);
  expect(screen.getByRole('heading', { name: 'C# Phrygian Dominant - 5 Box Shapes' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Phrygian Dominant' })).toHaveAttribute('aria-pressed', 'true');
  expect(screen.getByRole('button', { name: 'Show all seven notes' })).toBeInTheDocument();
  window.history.replaceState(null, '', '/');
});
