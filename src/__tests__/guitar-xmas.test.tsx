import '@testing-library/jest-dom';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { hrefForLocation } from '@/components/GuitarAppRoute';
import GuitarWorkbench from '@/components/GuitarWorkbench';
import XmasSongbook from '@/components/XmasSongbook';
import { getChordPitchClassesFromSymbol } from '@/lib/guitar/chord-symbols';
import { keysForSong, readChart, romanForChord, transposeChord, XMAS_SONGS } from '@/lib/guitar/xmas';
import { XMAS_LYRICS } from '@/lib/guitar/xmas-lyrics';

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

it('opens Xmas ready to sing, then switches to the photographed boards and restores a transposed URL', () => {
  const onNavigate = jest.fn();
  render(<GuitarWorkbench initialSection="notes" onNavigate={onNavigate} />);
  const xmas = screen.getByRole('button', { name: 'Xmas' });
  fireEvent.click(xmas);
  expect(xmas).toHaveAttribute('aria-pressed', 'true');
  expect(hrefForLocation(onNavigate.mock.calls[0][0])).toBe('/projects/guitar/xmas');
  expect(screen.getByRole('button', { name: 'Lyrics', pressed: true })).toBeVisible();
  expect(screen.getByRole('table', { name: 'Jingle Bells in C' })).toHaveTextContent(/Dashing through the snow/);
  fireEvent.change(screen.getByLabelText('Choose song by key'), { target: { value: 'rockin-around' } });
  expect(screen.getByText(/Lyrics aren’t included/)).toBeVisible();

  const table = screen.getByRole('table', { name: /Rockin’ Around the Christmas Tree in C/ });
  const cells = within(table).getAllByRole('cell');
  expect(cells.map(cell => cell.querySelector('b')!.textContent)).toEqual([
    'C', 'Am', 'Dm', 'G',
    'C', 'C', 'G7', 'G7', 'G7', 'G7', 'G7', 'C',
    'C', 'C', 'G7', 'G7', 'G7', 'G7', 'G7', 'C',
    'F', 'F', 'Em', 'Em', 'Am', 'Am7', 'D7', 'G7',
  ]);
  expect(cells[12].querySelector('[data-mark="box"]')).toHaveTextContent('C');
  expect(cells[26].querySelector('[data-mark="circle"]')).toHaveTextContent('D7');
  const numerals = () => cells.map(cell => cell.querySelector('small')!.textContent);
  const originalNumerals = numerals();
  expect(originalNumerals.slice(0, 4)).toEqual(['I', 'vi', 'ii', 'V']);
  expect(originalNumerals.slice(-8)).toEqual(['IV', 'IV', 'iii', 'iii', 'vi', 'vi7', 'II7', 'V7']);

  fireEvent.change(screen.getByLabelText('Chart key'), { target: { value: 'F#' } });
  const href = hrefForLocation(onNavigate.mock.calls[2][0]);
  expect(href).toBe('/projects/guitar/xmas?song=rockin-around&key=F%23&verse=1');
  expect(readChart(href)).toEqual({ song: 'rockin-around', key: 'F#', verse: '1' });
  expect(cells[25]).toHaveTextContent('D♯m7');
  expect(cells[26].querySelector('[data-mark="circle"]')).toHaveTextContent('G♯7');
  expect(numerals()).toEqual(originalNumerals);
  fireEvent.click(screen.getByRole('button', { name: 'Reset to C' }));
  expect(cells[25]).toHaveTextContent('Am7');
});

it('pairs each split chord with its degree in both lyrics layouts and keeps the song tonic in minor', () => {
  render(<XmasSongbook routeUrl="?song=we-three-kings&key=C%23m&verse=1" />);
  const check = () => {
    const table = screen.getByRole('table');
    const degrees = Array.from(table.querySelectorAll('td div span'), element => [
      element.querySelector('b')!.textContent, element.querySelector('small')!.textContent,
    ]);
    expect(degrees.slice(0, 3)).toEqual([['C♯m', 'i'], ['G♯7', 'V7'], ['C♯m', 'i']]);
    expect(degrees).toContainEqual(['E', '♭III']);
    expect(degrees).toContainEqual(['B7', '♭VII7']);
  };
  check();
  fireEvent.click(screen.getByRole('button', { name: 'All verses' }));
  check();
});

it('explains marked bars after transposition and hides the legend on unmarked charts', () => {
  render(<XmasSongbook routeUrl="?song=rockin-around" />);
  fireEvent.click(screen.getByLabelText('Transpose up one semitone'));
  const legend = screen.getByRole('list', { name: 'Chart legend' });
  const cells = screen.getAllByRole('cell');
  expect(within(legend).getAllByRole('listitem')).toHaveLength(2);
  expect(cells[12]).toHaveAccessibleDescription('Square Repeat from here');
  expect(cells[26]).toHaveAccessibleDescription('Circle Let ring until the next chord');
  expect(cells[0]).not.toHaveAccessibleDescription();
  fireEvent.click(screen.getByLabelText('Next song'));
  expect(screen.queryByRole('list', { name: 'Chart legend' })).not.toBeInTheDocument();
});

it('filters by starting key and title, pages through the results and clears an empty search', () => {
  render(<XmasSongbook routeUrl="?verse=0" />);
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
  const { rerender } = render(<XmasSongbook routeUrl="/projects/guitar/xmas?song=silent-night&key=C&verse=0" />);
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
  expect(readChart('?song=missing&key=oops')).toEqual({ song: 'jingle-bells', key: 'C', verse: '1' });
});

it.each(XMAS_SONGS.filter(song => song.id !== 'rockin-around'))('matches every verse and refrain to the rows of $title', song => {
  const lyrics = XMAS_LYRICS[song.id]!;
  expect(readChart(`?song=${song.id}`)).toEqual({ song: song.id, key: song.key, verse: '1' });
  const [verseRows, ...refrainRows] = song.sections.map(section => Math.ceil(section.bars.length / 4));
  expect(lyrics.verses.length).toBeGreaterThanOrEqual(3);
  for (const verse of lyrics.verses) {
    expect(verse).toHaveLength(verseRows);
    const sung = song.id === 'good-king-wenceslas' ? verse.slice(0, -1) : verse;
    expect(sung.every(line => line.trim().length)).toBe(true);
  }
  expect(lyrics.refrain ?? []).toHaveLength(refrainRows.reduce((total, rows) => total + rows, 0));
});

it('follows a verse through key changes and shares it in the chart URL', () => {
  const onNavigate = jest.fn();
  render(<GuitarWorkbench initialSection="xmas" routeUrl="/projects/guitar/xmas?song=jingle-bells" onNavigate={onNavigate} />);
  const lyrics = screen.getByRole('button', { name: 'Lyrics', pressed: true });
  const chart = within(screen.getByRole('table'));
  expect(chart.getByText(/Dashing through the snow/)).toBeVisible();
  fireEvent.click(screen.getByLabelText('Previous verse'));
  expect(screen.getByText('Verse 4 of 4')).toBeVisible();
  fireEvent.click(screen.getByLabelText('Next verse'));
  fireEvent.click(screen.getByLabelText('Next verse'));
  fireEvent.change(screen.getByLabelText('Chart key'), { target: { value: 'F#' } });
  expect(chart.getByText(/Miss Fanny Bright/)).toBeVisible();
  expect(chart.getAllByText(/Jingle all the way/)).toHaveLength(2);
  const currentUrl = () => hrefForLocation(onNavigate.mock.calls[onNavigate.mock.calls.length - 1][0]);
  expect(currentUrl()).toBe('/projects/guitar/xmas?song=jingle-bells&key=F%23&verse=2');
  expect(readChart(currentUrl())).toEqual({ song: 'jingle-bells', key: 'F#', verse: '2' });
  fireEvent.change(screen.getByLabelText('Choose song by key'), { target: { value: 'silent-night' } });
  expect(screen.getByText('Verse 1 of 3')).toBeVisible();
  expect(chart.getByText(/All is calm/)).toBeVisible();
  fireEvent.click(lyrics);
  expect(currentUrl()).toBe('/projects/guitar/xmas?song=silent-night&key=G&verse=0');
  expect(readChart(currentUrl()).verse).toBe('0');
  expect(chart.queryByText(/All is calm/)).not.toBeInTheDocument();
  expect(readChart('?song=silent-night&verse=4').verse).toBe('1');
  expect(readChart('?song=silent-night&verse=1.5').verse).toBe('1');
});

it('shows all verses with one chorus beside one chart and returns to the highlighted verse', () => {
  render(<XmasSongbook routeUrl="?song=jingle-bells&key=D&verse=2" />);
  const toggle = screen.getByRole('button', { name: 'All verses' });
  fireEvent.click(toggle);
  const grid = within(screen.getByRole('region', { name: 'Full lyrics' }));
  expect(grid.getAllByRole('heading', { name: /^Verse/ })).toHaveLength(4);
  expect(grid.getAllByRole('heading', { name: /after each verse/ })).toHaveLength(1);
  expect(screen.getAllByRole('table')).toHaveLength(1);
  expect(screen.getByRole('table')).toHaveAccessibleName('Jingle Bells in D');
  fireEvent.keyDown(window, { key: 'ArrowRight' });
  expect(grid.getByText('Verse 3').parentElement).toHaveAttribute('aria-current', 'true');
  fireEvent.click(toggle);
  expect(screen.queryByRole('region', { name: 'Full lyrics' })).not.toBeInTheDocument();
  expect(screen.getByText('Verse 3 of 4')).toBeVisible();
  expect(screen.getByLabelText('Chart key')).toHaveValue('D');
});

it('turns verses with the arrow keys without changing songs or intercepting the key selector', () => {
  const onChange = jest.fn();
  render(<XmasSongbook routeUrl="?song=silent-night&key=D&verse=1" onChange={onChange} />);
  fireEvent.keyDown(screen.getByLabelText('Chart key'), { key: 'ArrowRight' });
  fireEvent.keyDown(window, { key: 'ArrowLeft', altKey: true });
  fireEvent.keyDown(window, { key: 'ArrowRight', repeat: true });
  expect(onChange).not.toHaveBeenCalled();
  fireEvent.keyDown(window, { key: 'ArrowLeft' });
  expect(screen.getByText('Verse 3 of 3')).toBeVisible();
  expect(screen.getByRole('table')).toHaveAccessibleName('Silent Night in D');
  fireEvent.keyDown(window, { key: 'ArrowRight' });
  expect(screen.getByText('Verse 1 of 3')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Lyrics' }));
  fireEvent.keyDown(window, { key: 'ArrowRight' });
  expect(onChange).toHaveBeenCalledTimes(3);
});

it('keeps the chart visible while paging through a long personal copy', () => {
  render(<XmasSongbook routeUrl="?song=rockin-around&key=G&verse=1" />);
  const chart = screen.getByRole('table');
  const copy = Array.from({ length: 15 }, (_, i) => `Line number ${i + 1}.`).join('\n');
  fireEvent.change(screen.getByLabelText(/paste your copy/), { target: { value: copy } });
  fireEvent.click(screen.getByText('Save lyrics'));
  expect(screen.getByText('Page 1 of 2')).toBeVisible();
  expect(screen.queryByText(/Line number 13/)).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'All pages' }));
  const grid = screen.getByRole('region', { name: 'Full lyrics' });
  expect(grid).toHaveTextContent('Line number 1.');
  expect(grid).toHaveTextContent('Line number 15.');
  fireEvent.click(screen.getByRole('button', { name: 'All pages' }));
  fireEvent.keyDown(window, { key: 'ArrowRight' });
  expect(screen.getByText(/Line number 13/)).toBeVisible();
  expect(screen.getByRole('table')).toBe(chart);
  expect(screen.getByLabelText('Chart key')).toHaveValue('G');
  fireEvent.click(screen.getByLabelText('Previous page'));
  expect(screen.getByText(/Line number 12/)).toBeVisible();
  fireEvent.click(screen.getByText('Edit lyrics'));
  expect(screen.getByLabelText(/paste your copy/)).toHaveValue(copy);
  window.localStorage.removeItem('guitar:xmas:rockin-around:lyrics');
});

it('links to the recorded song and keeps personal words in the browser only', () => {
  const onChange = jest.fn();
  const { unmount } = render(<XmasSongbook routeUrl="?song=rockin-around&verse=0" onChange={onChange} />);
  fireEvent.click(screen.getByRole('button', { name: 'Lyrics' }));
  expect(screen.getByRole('link', { name: 'Lyrics on Apple Music' })).toHaveAttribute('href', 'https://music.apple.com/us/song/1442732095');
  const input = screen.getByLabelText(/paste your copy/);
  fireEvent.change(input, { target: { value: 'My first line\nMy second line' } });
  fireEvent.click(screen.getByText('Save lyrics'));
  expect(onChange).toHaveBeenCalledTimes(1);
  expect(onChange).toHaveBeenCalledWith({ song: 'rockin-around', key: 'C', verse: '1' });
  unmount();
  render(<XmasSongbook routeUrl="?song=rockin-around&verse=1" />);
  expect(screen.getByText(/My first line/).textContent).toBe('My first line\nMy second line');
  fireEvent.click(screen.getByText('Edit lyrics'));
  fireEvent.change(screen.getByLabelText(/paste your copy/), { target: { value: '' } });
  fireEvent.click(screen.getByText('Remove lyrics'));
  expect(screen.getByLabelText(/paste your copy/)).toHaveValue('');
  expect(window.localStorage.getItem('guitar:xmas:rockin-around:lyrics')).toBeNull();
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
      const transposed = transposeChord(symbol, song.key, key);
      const pitches = getChordPitchClassesFromSymbol(transposed);
      expect(romanForChord(transposed, key)).toBe(romanForChord(symbol, song.key));
      expect(pitches).toEqual(original.map(p => (p + offset + 12) % 12));
    });
  }
});
