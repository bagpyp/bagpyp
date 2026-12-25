import '@testing-library/jest-dom';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { hrefForLocation } from '@/components/GuitarAppRoute';
import GuitarWorkbench from '@/components/GuitarWorkbench';
import XmasSongbook from '@/components/XmasSongbook';
import { getChordPitchClassesFromSymbol } from '@/lib/guitar/chord-symbols';
import { keysForSong, readChart, transposeChord, XMAS_SONGS } from '@/lib/guitar/xmas';

jest.mock('@/components/NotesExplorer', () => () => null);

it('keeps the chart mounted while the router is still switching to another tool', () => {
  const onNavigate = jest.fn();
  const { rerender } = render(
    <GuitarWorkbench initialSection="xmas" routeUrl="/projects/guitar/xmas?song=silent-night" onNavigate={onNavigate} />
  );
  fireEvent.click(screen.getByRole('button', { name: 'Notes' }));
  expect(hrefForLocation(onNavigate.mock.calls[0][0])).toBe('/projects/guitar/notes');
  expect(screen.getByRole('table')).toHaveAccessibleName('Silent Night in G');
  rerender(<GuitarWorkbench initialSection="notes" routeUrl="/projects/guitar/notes" onNavigate={onNavigate} />);
  expect(screen.queryByRole('table')).not.toBeInTheDocument();
});

it('opens the photographed boards from a peer workbench tab, then restores a transposed URL', () => {
  const onNavigate = jest.fn();
  render(<GuitarWorkbench initialSection="notes" onNavigate={onNavigate} />);
  const xmas = screen.getByRole('button', { name: 'Xmas' });
  fireEvent.click(xmas);
  expect(xmas).toHaveAttribute('aria-pressed', 'true');
  expect(hrefForLocation(onNavigate.mock.calls[0][0])).toBe('/projects/guitar/xmas');

  const table = screen.getByRole('table', { name: /Rockin’ Around the Christmas Tree in C/ });
  const cells = within(table).getAllByRole('cell');
  expect(cells.map(cell => cell.lastElementChild!.textContent)).toEqual([
    'C', 'Am', 'Dm', 'G',
    'C', 'C', 'G7', 'G7', 'G7', 'G7', 'G7', 'C',
    'C', 'C', 'G7', 'G7', 'G7', 'G7', 'G7', 'C',
    'F', 'F', 'Em', 'Em', 'Am', 'Am7', 'D7', 'G7',
  ]);
  expect(cells[12].querySelector('[data-mark="box"]')).toHaveTextContent('C');
  expect(cells[26].querySelector('[data-mark="circle"]')).toHaveTextContent('D7');

  fireEvent.change(screen.getByLabelText('Chart key'), { target: { value: 'F#' } });
  const href = hrefForLocation(onNavigate.mock.calls[1][0]);
  expect(href).toBe('/projects/guitar/xmas?song=rockin-around&key=F%23');
  expect(readChart(href)).toEqual({ song: 'rockin-around', key: 'F#' });
  expect(cells[25]).toHaveTextContent('D♯m7');
  expect(cells[26].querySelector('[data-mark="circle"]')).toHaveTextContent('G♯7');
  fireEvent.click(screen.getByRole('button', { name: 'Reset to C' }));
  expect(cells[25]).toHaveTextContent('Am7');
});

it('filters by starting key and title, pages through the results and clears an empty search', () => {
  render(<XmasSongbook />);
  const list = within(screen.getByRole('complementary', { name: 'Song index' }));
  fireEvent.change(list.getByLabelText('Filter by starting key'), { target: { value: 'Em' } });
  expect(list.queryByText('Jingle Bells')).not.toBeInTheDocument();
  fireEvent.click(list.getByText('We Three Kings'));
  fireEvent.click(screen.getByLabelText('Transpose up one semitone'));
  expect(screen.getByLabelText('Chart key')).toHaveValue('Fm');
  fireEvent.click(screen.getByLabelText('Next song'));
  expect(screen.getByRole('table')).toHaveAccessibleName(/God Rest Ye.* in Em/);
  fireEvent.change(list.getByRole('searchbox'), { target: { value: 'silent' } });
  fireEvent.click(list.getByText('Show all songs'));
  fireEvent.change(list.getByRole('searchbox'), { target: { value: "rockin' around" } });
  expect(list.getAllByRole('button')).toHaveLength(1);
  expect(list.getByText(/Rockin’ Around/)).toBeVisible();
});

it('honors deep links, wraps semitones, handles incomplete rows and preserves split bars', () => {
  const { rerender } = render(<XmasSongbook routeUrl="/projects/guitar/xmas?song=silent-night&key=C" />);
  fireEvent.click(screen.getByLabelText('Transpose down one semitone'));
  expect(screen.getByLabelText('Chart key')).toHaveValue('B');
  const bar = screen.getAllByRole('cell')[10];
  expect(within(bar).getByText('B')).toBeVisible();
  expect(within(bar).getByText('F♯7')).toBeVisible();
  fireEvent.change(screen.getByLabelText('Choose song by key'), { target: { value: 'angels-we-have-heard' } });
  expect(screen.getAllByRole('cell')).toHaveLength(22);
  expect(screen.getByLabelText('Chart key')).toHaveValue('C');
  rerender(<XmasSongbook routeUrl="/projects/guitar/xmas?song=we-three-kings&key=G" />);
  expect(screen.getByLabelText('Chart key')).toHaveValue('Em');
  expect(readChart('?song=missing&key=oops')).toEqual({ song: 'rockin-around', key: 'C' });
});

it.each(XMAS_SONGS)('keeps each chord in $title intact in all 12 keys', song => {
  const keys = keysForSong(song);
  expect(new Set(keys).size).toBe(12);
  const bars = song.sections.flatMap(section => section.bars);
  expect(bars.length).toBeGreaterThan(0);
  expect(bars.every(bar => bar.length === 1 || bar.length === 2)).toBe(true);
  for (const symbol of new Set(bars.flat())) {
    const original = getChordPitchClassesFromSymbol(symbol);
    expect(original.length).toBeGreaterThanOrEqual(3);
    expect(transposeChord(symbol, song.key, song.key)).toBe(symbol);
    keys.forEach((key, i) => {
      const offset = i - keys.indexOf(song.key);
      const pitches = getChordPitchClassesFromSymbol(transposeChord(symbol, song.key, key));
      expect(pitches).toEqual(original.map(p => (p + offset + 12) % 12));
    });
  }
});
