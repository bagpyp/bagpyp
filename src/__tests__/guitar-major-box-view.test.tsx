import '@testing-library/jest-dom';
import { render, screen } from '@testing-library/react';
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

it.each(['routes', 'five-boxes'])('opens old %s links in the seven-box major view', (view) => {
  window.history.replaceState(null, '', `/projects/guitar/boxes/major?view=${view}`);
  try {
    render(<BoxShapes selectedMajorKey="G" onSelectedMajorKeyChange={jest.fn()} scaleFamily="major" syncUrl />);
    expect(screen.getAllByTestId('box')).toHaveLength(7);
    expect(screen.getByRole('heading', { name: 'G Major System - 7 Modal Box Shapes' })).toBeInTheDocument();
    expect(screen.queryByText('Major View')).not.toBeInTheDocument();
    expect(new URLSearchParams(window.location.search).has('view')).toBe(false);
  } finally {
    window.history.replaceState(null, '', '/');
  }
});
