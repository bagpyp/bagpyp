import '@testing-library/jest-dom';
import { fireEvent, render, screen, within } from '@testing-library/react';
import BoxShapes from '@/components/BoxShapes';

jest.mock('@/components/CircleOfFifthsSelector', () => ({
  __esModule: true,
  default: ({ title }: { title: string }) => <h1>{title}</h1>,
}));
jest.mock('@/components/ScalePatternFretboard', () => ({
  __esModule: true,
  default: ({ title, pattern }: { title: string; pattern: number[][] }) => (
    <div data-testid="box" data-title={title} data-pattern={JSON.stringify(pattern)}>{title}</div>
  ),
}));
jest.mock('@/components/ChordCheatSheetPanel', () => ({ __esModule: true, default: () => null }));
jest.mock('@/components/PracticeProgressionsPanel', () => ({ __esModule: true, default: () => null }));

it.each(['routes', 'five-boxes'])('opens old %s links in the modal practice view', (view) => {
  window.history.replaceState(null, '', `/projects/guitar/boxes/major?view=${view}`);
  try {
    render(<BoxShapes selectedMajorKey="G" onSelectedMajorKeyChange={jest.fn()} scaleFamily="major" syncUrl />);
    expect(screen.getByRole('heading', { name: 'G Ionian' })).toBeInTheDocument();
    expect(screen.getAllByTestId('box')).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: 'Show all 7 boxes' }));
    expect(screen.getAllByTestId('box')).toHaveLength(7);
    fireEvent.click(screen.getByRole('button', { name: 'Classic Major tools' }));
    expect(screen.getByRole('heading', { name: 'G Major System - 7 Modal Box Shapes' })).toBeInTheDocument();
    expect(new URLSearchParams(window.location.search).has('view')).toBe(false);
  } finally {
    window.history.replaceState(null, '', '/');
  }
});

it('changes Z targets without moving the skeleton and restores the selection from the URL', () => {
  window.history.replaceState(null, '', '/projects/guitar/boxes/major?box=1&tonic=4');
  const props = { selectedMajorKey: 'G', onSelectedMajorKeyChange: jest.fn(), scaleFamily: 'major' as const, syncUrl: true };
  try {
    const view = render(<BoxShapes {...props} />);
    expect(screen.getByRole('heading', { name: 'D Mixolydian' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Skeleton only' }));
    const skeleton = screen.getByTestId('box').getAttribute('data-pattern')!;
    expect(JSON.parse(skeleton).map((row: number[]) => row.length)).toEqual([2, 2, 2, 2, 2, 2]);
    fireEvent.click(screen.getByRole('button', { name: 'B → B♭' }));
    expect(screen.getByRole('heading', { name: 'D Mixolydian ♭6' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'E → E♭' }));
    expect(screen.getByRole('heading', { name: 'D Phrygian Dominant' })).toBeInTheDocument();
    expect(screen.getByTestId('box')).toHaveAttribute('data-pattern', skeleton);
    view.unmount();
    render(<BoxShapes {...props} />);
    expect(screen.getByRole('heading', { name: 'D Phrygian Dominant' })).toBeInTheDocument();
  } finally {
    window.history.replaceState(null, '', '/');
  }
});

it('offers the X/Y overlap and mirrors all the way from a major to a minor practice mode', () => {
  render(<BoxShapes selectedMajorKey="G" onSelectedMajorKeyChange={jest.fn()} scaleFamily="major" />);
  fireEvent.click(screen.getByRole('button', { name: /Box 4 Lydian/ }));
  const original = screen.getByTestId('box').getAttribute('data-pattern');
  fireEvent.click(within(screen.getByRole('group', { name: 'Primitive' })).getByRole('button', { name: 'Y' }));
  expect(screen.getByTestId('box')).toHaveAttribute('data-pattern', original);
  fireEvent.click(screen.getByRole('button', { name: 'Hold G major triad' }));
  fireEvent.click(screen.getByRole('button', { name: 'Harmonic Major' }));
  expect(screen.getByRole('heading', { name: 'G Harmonic Major' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Mirror mode' }));
  expect(screen.getByRole('heading', { name: 'E Harmonic Minor' })).toBeInTheDocument();
});
