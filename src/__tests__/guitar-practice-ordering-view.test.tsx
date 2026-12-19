import '@testing-library/jest-dom';
import { fireEvent, render, screen } from '@testing-library/react';
import GuitarWorkbench from '@/components/GuitarWorkbench';
import type { FretboardMarker, FretboardShapeOverlay } from '@/components/ScalePatternFretboard';

jest.mock('@/components/CircleOfFifthsSelector', () => ({
  __esModule: true,
  default: ({ title, onSettingsToggle }: { title: string; onSettingsToggle: () => void }) => <>
    <h1>{title}</h1><button onClick={onSettingsToggle}>Settings</button>
  </>,
}));
jest.mock('@/components/ScalePatternFretboard', () => ({
  __esModule: true,
  default: ({ pattern, positionLabel, markers, rootPitchClassOverride, colorPitchClassesOnly, shapeOverlays }: {
    pattern: number[][]; positionLabel: { number: number; form: string }; markers: FretboardMarker[];
    rootPitchClassOverride: number; colorPitchClassesOnly?: number[];
    shapeOverlays: FretboardShapeOverlay[];
  }) => <div data-testid="box" data-pattern={JSON.stringify(pattern)} data-root={rootPitchClassOverride}
    data-position={`${positionLabel?.number}${positionLabel?.form}`} data-markers={JSON.stringify(markers)}
    data-colors={JSON.stringify(colorPitchClassesOnly)} data-overlays={JSON.stringify(shapeOverlays)} />,
}));
jest.mock('@/components/ChordProgressionsPanel', () => ({ __esModule: true, default: () => null }));

afterEach(() => window.history.replaceState(null, '', '/'));
const baseUrl = '/projects/guitar/boxes/pentatonic?key=C&arpeggio-colors=1';
function open(url = baseUrl) {
  window.history.replaceState(null, '', url);
  return render(<GuitarWorkbench initialSection="boxes" boxFamily="pentatonic" syncBoxUrl routeUrl={url} />);
}
const boards = () => screen.getAllByTestId('box');
const toggle = () => screen.getByRole('button', { name: /^Practice ordering/ });

it('toggles the fixed positions into practice order and restores the original five boards and settings', () => {
  open();
  const originalPatterns = boards().map(board => board.dataset.pattern);
  fireEvent.click(toggle());
  expect(toggle()).toHaveAttribute('aria-pressed', 'true');
  expect(boards()).toHaveLength(12);
  expect(boards().map(board => board.dataset.position))
    .toEqual(['1G', '2E', '4C', '5A', '2E', '3D', '5A', '1G', '4C', '3D', '1G', '2E']);
  expect(screen.getByText(/7 roots · 12 fretboards/)).toBeInTheDocument();
  expect(screen.getByText('1. String 6 · C at fret 8')).toBeInTheDocument();
  expect(screen.getByText('9. String 2 · C at fret 1')).toBeInTheDocument();
  boards().forEach(board => {
    expect(JSON.parse(board.dataset.colors!)).toEqual([0, 4, 7]);
    const markers: FretboardMarker[] = JSON.parse(board.dataset.markers!);
    const focus = markers.find(marker => marker.ringOffset === 9)!;
    const pattern: number[][] = JSON.parse(board.dataset.pattern!);
    const [string, fret] = focus.positions[0];
    expect(pattern[string]).toContain(fret);
  });
  expect(window.location.search).toContain('practice-ordering=1');
  fireEvent.click(screen.getByRole('button', { name: 'Hide box controls' }));
  expect(screen.queryByRole('button', { name: /^Practice ordering/ })).toBeNull();
  expect(boards()).toHaveLength(12);
  fireEvent.click(screen.getByRole('button', { name: 'Show box controls' }));
  expect(toggle()).toHaveAttribute('aria-pressed', 'true');
  fireEvent.click(toggle());
  expect(boards().map(board => board.dataset.pattern)).toEqual(originalPatterns);
  expect(window.location.search).toBe('?key=C&arpeggio-colors=1');
});

it('restores practice ordering from a shared URL and updates the sequence after key and mode changes', () => {
  const first = open(`${baseUrl}&practice-ordering=1`);
  expect(boards()).toHaveLength(12);
  fireEvent.keyDown(document, { key: 'm' });
  expect(boards().slice(0, 2).map(board => board.dataset.position)).toEqual(['5G', '1E']);
  expect(boards().every(board => board.dataset.root === '0')).toBe(true);
  fireEvent.keyDown(document, { key: 'F', shiftKey: true });
  expect(boards().every(board => board.dataset.root === '6')).toBe(true);
  expect(window.location.search).toContain('practice-ordering=1');
  fireEvent.keyDown(document, { key: 'M', shiftKey: true });
  expect(boards().every(board => board.dataset.root === '6')).toBe(true);
  const positions = boards().map(board => board.dataset.position);
  first.unmount();
  open(window.location.pathname + window.location.search);
  expect(boards().map(board => board.dataset.position)).toEqual(positions);
  expect(toggle()).toHaveAttribute('aria-pressed', 'true');
});

it('counts the roots separately from boards when open G has only a bridge-side step', () => {
  open('/projects/guitar/boxes/pentatonic?key=G&arpeggio-colors=1&practice-ordering=1');
  expect(boards()).toHaveLength(12);
  expect(screen.getByText(/7 roots · 12 fretboards/)).toBeInTheDocument();
  const heading = screen.getByText('7. String 3 · G at open string');
  expect(heading.parentElement).toHaveTextContent('Toward the bridge · Open-string start');
  expect(screen.getAllByText(/String 3 · G at open string/)).toHaveLength(1);
  expect(boards()[6].dataset.position).toBe('1G');
  expect(JSON.parse(boards()[6].dataset.pattern!)[3]).toEqual([0, 2]);
});

it('lets you choose two columns independently and saves the layout in shared links', () => {
  const first = open(`${baseUrl}&practice-ordering=1`);
  const columnToggle = () => screen.getByRole('button', { name: 'Two columns' });
  const positions = boards().map(board => board.dataset.position);
  expect(columnToggle()).toHaveAttribute('aria-pressed', 'false');
  fireEvent.click(columnToggle());
  expect(columnToggle()).toHaveAttribute('aria-pressed', 'true');
  expect(boards().map(board => board.dataset.position)).toEqual(positions);
  expect(window.location.search).toContain('practice-columns=2');
  const savedUrl = window.location.pathname + window.location.search;
  first.unmount();
  open(savedUrl);
  expect(columnToggle()).toHaveAttribute('aria-pressed', 'true');
  fireEvent.click(columnToggle());
  expect(columnToggle()).toHaveAttribute('aria-pressed', 'false');
  expect(window.location.search).not.toContain('practice-columns');
  expect(toggle()).toHaveAttribute('aria-pressed', 'true');
});

it.each([
  '/projects/guitar/boxes/pentatonic?key=C',
  '/projects/guitar/boxes/pentatonic?key=C&center=minor&mode=aeolian',
  '/projects/guitar/boxes/pentatonic?key=F&mode=ionian&arpeggio-colors=1',
])('keeps each position and its complete overlays fixed in %s', url => {
  open(url);
  const originals = new Map(boards().map(board => [board.dataset.position, {
    pattern: board.dataset.pattern, overlays: board.dataset.overlays,
  }]));
  fireEvent.click(toggle());
  boards().forEach(board => {
    expect({ pattern: board.dataset.pattern, overlays: board.dataset.overlays })
      .toEqual(originals.get(board.dataset.position));
    const overlays: FretboardShapeOverlay[] = JSON.parse(board.dataset.overlays!);
    expect(overlays.some(overlay => overlay.id === 'rectangle')).toBe(true);
    expect(overlays.some(overlay => overlay.id === 'stack')).toBe(true);
  });
  fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
  fireEvent.click(screen.getByText('Show rectangle + stack'));
  expect(boards().every(board => board.dataset.overlays === '[]')).toBe(true);
});

it.each(['Ionian', 'Dorian', 'Phrygian', 'Lydian', 'Mixolydian', 'Aeolian', 'Locrian'])(
  'keeps the focused root visible in every practice board with %s selected', mode => {
    open(`${baseUrl}&practice-ordering=1`);
    fireEvent.click(screen.getByRole('button', { name: mode }));
    expect(boards().length).toBeGreaterThan(0);
    boards().forEach(board => {
      const markers: FretboardMarker[] = JSON.parse(board.dataset.markers!);
      const focus = markers.find(marker => marker.ringOffset === 9)!;
      const pattern: number[][] = JSON.parse(board.dataset.pattern!);
      const [string, fret] = focus.positions[0];
      expect(pattern[string]).toContain(fret);
      expect(pattern.flat().every(fret => fret >= 0 && fret <= 24)).toBe(true);
    });
  },
);
