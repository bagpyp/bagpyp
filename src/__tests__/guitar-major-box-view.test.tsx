import '@testing-library/jest-dom';
import { fireEvent, render, screen, within } from '@testing-library/react';
import type { ComponentProps } from 'react';
import GuitarWorkbench from '@/components/GuitarWorkbench';
import type ScalePatternFretboard from '@/components/ScalePatternFretboard';

type Board = ComponentProps<typeof ScalePatternFretboard>;

jest.mock('@/components/ScalePatternFretboard', () => ({
  __esModule: true,
  default: (props: Board) => <div data-testid="board" data-props={JSON.stringify(props)} />,
}));

function renderModal(search = '') {
  const routeUrl = `/projects/guitar/boxes/major${search}`;
  window.history.replaceState(null, '', routeUrl);
  return render(<GuitarWorkbench initialSection="boxes" boxFamily="major" syncBoxUrl routeUrl={routeUrl} />);
}

afterEach(() => {
  window.history.replaceState(null, '', '/');
});

function boards(): Board[] {
  const elements = screen.getAllByTestId('board');
  expect(elements).toHaveLength(5);
  return elements.map(element => JSON.parse(element.dataset.props!));
}

function group(name: string) {
  return within(screen.getByRole('group', { name }));
}

function click(name: string | RegExp) {
  fireEvent.click(screen.getByRole('button', { name }));
}

const tuning = [4, 9, 2, 7, 11, 4];

function pitches({ pattern }: Board) {
  return new Set(pattern.flatMap((row, string) => row.map(fret => (tuning[string] + fret) % 12)));
}

function selectMode(name: string) {
  const select = screen.getByRole('combobox', { name: 'Practice mode' });
  const option = within(select).getByRole('option', { name }) as HTMLOptionElement;
  fireEvent.change(select, { target: { value: option.value } });
}

function selectLayer(value: string) {
  fireEvent.change(screen.getByRole('combobox', { name: 'Notes to practice' }), { target: { value } });
}

it('opens the familiar five G major positions and builds the scale from two optional notes', () => {
  renderModal();
  expect(screen.getByRole('heading', { name: 'G Ionian' })).toBeInTheDocument();
  expect(group('Starting skeletons').getAllByRole('button')).toHaveLength(4);
  const original = boards();
  expect(original.map(b => b.positionLabel?.form)).toEqual(['G', 'E', 'D', 'C', 'A']);
  expect(original.map(b => b.pattern[0][0])).toEqual([0, 3, 5, 7, 10]);
  selectLayer('skeleton');
  boards().forEach((board, i) => {
    expect(board.pattern.map(row => row.length)).toEqual([2, 2, 2, 2, 2, 2]);
    expect(pitches(board)).toEqual(new Set([7, 9, 11, 2, 4]));
    expect(board.shapeOverlays).toEqual(original[i].shapeOverlays);
    expect(board.positionLabel).toEqual(original[i].positionLabel);
  });
  click('4 C');
  boards().forEach(b => expect(pitches(b)).toEqual(new Set([7, 9, 11, 0, 2, 4])));
  click('7 F♯');
  expect(boards()).toEqual(original);
  click('Hide box controls');
  expect(screen.queryByRole('group', { name: 'Starting skeletons' })).toBeNull();
  expect(screen.getByRole('heading', { name: 'G Ionian' })).toBeVisible();
  click('Show box controls');
  expect(boards()).toEqual(original);
});

it('shows colored parent degrees for relative skeleton choices and the locked parallel tonic', () => {
  renderModal('?lock=relative');
  const modeSelect = screen.getByRole('combobox', { name: 'Practice mode' });
  const lydian = (tonic: string) => within(modeSelect).getByRole('option', { name: `IV · ${tonic} Lydian` });
  expect(lydian('C')).toHaveStyle({ color: '#ef4444' });
  expect(group('Modes on this skeleton').getByText('I')).toHaveStyle({ '--tonic-color': '#f97316' });
  click('Parallel');
  expect(lydian('G')).toHaveStyle({ color: '#f97316' });
});

it('keeps the same physical Y dots for G major and E minor with their own triads', () => {
  renderModal('?lock=relative');
  click('Arpeggio colors');
  selectLayer('skeleton');
  const original = boards();
  click('Y · E minor');
  boards().forEach((board, i) => {
    expect(board.pattern).toEqual(original[i].pattern);
    expect(board.shapeOverlays).toEqual(original[i].shapeOverlays);
    expect(board.colorPitchClassesOnly).toEqual([4, 7, 11]);
  });
  click('Dorian ♭2');
  boards().forEach(board => expect(pitches(board)).toEqual(new Set([4, 5, 7, 9, 11, 1, 2])));
  expect(screen.getByRole('heading', { name: 'E Dorian ♭2' })).toBeInTheDocument();
});

it('keeps the original D Mixolydian link and independently positioned necks through the Z variations', () => {
  renderModal('?box=1&tonic=4');
  expect(screen.getByRole('heading', { name: 'D Mixolydian' })).toBeInTheDocument();
  click('Arpeggio colors');
  const original = boards();
  const necks = () => screen.getAllByRole('group', { name: /fretboard$/ });
  const offsets = [0, 104, 259, 0, 50];
  necks().forEach((neck, i) => { neck.scrollLeft = offsets[i]; });
  click('♭6 B♭');
  expect(screen.getByRole('heading', { name: 'D Mixolydian ♭6' })).toBeInTheDocument();
  boards().forEach((board, index) => {
    const expected = original[index].pattern.map((row, string) => row.map(fret =>
      (tuning[string] + fret) % 12 === 11 ? fret - 1 : fret));
    expect(board.pattern).toEqual(expected);
    expect(board.shapeOverlays).toEqual(original[index].shapeOverlays);
    expect(board.positionLabel).toEqual(original[index].positionLabel);
    expect(board.colorPitchClassesOnly).toEqual([2, 6, 9]);
  });
  expect(necks().map(neck => neck.scrollLeft)).toEqual(offsets);
  fireEvent.keyDown(document, { key: '\\' });
  expect(boards()).toEqual(original);
  expect(necks().map(neck => neck.scrollLeft)).toEqual(offsets);
  click('Phrygian Dominant');
  boards().forEach(b => expect(pitches(b)).toEqual(new Set([2, 3, 6, 7, 9, 10, 0])));
  expect(new URLSearchParams(window.location.search).get('key')).toBe('D');
  expect(new URLSearchParams(window.location.search).has('box')).toBe(false);
});

it('reaches all 18 modes on a frozen X skeleton and also supports a locked tonic', () => {
  renderModal('?lock=relative');
  click('X · A minor');
  const original = boards();
  const options = () => within(screen.getByRole('combobox', { name: 'Practice mode' })).getAllByRole('option');
  expect(options()).toHaveLength(18);
  selectMode('VI · C Lydian ♯2');
  boards().forEach((board, i) => {
    expect(board.shapeOverlays).toEqual(original[i].shapeOverlays);
    expect(pitches(board)).toEqual(new Set([0, 3, 4, 6, 7, 9, 11]));
  });
  click('Parallel');
  expect(options()).toHaveLength(18);
  click('Z · C major');
  expect(screen.getByRole('heading', { name: 'C Mixolydian' })).toBeInTheDocument();
  click('Mixolydian ♭2');
  boards().forEach(b => expect(pitches(b)).toEqual(new Set([0, 1, 4, 5, 7, 9, 10])));
});

it('switches skeletons without changing Dorian, and restores the choice from the URL', () => {
  const view = renderModal('?key=A&mode=dorian');
  const original = boards();
  click(/Keep A Dorian/);
  const switched = boards();
  expect(switched.map(b => b.shapeOverlays)).not.toEqual(original.map(b => b.shapeOverlays));
  switched.forEach(board => {
    expect(board.rootPitchClassOverride).toBe(9);
    expect(pitches(board)).toEqual(pitches(original[0]));
  });
  const search = window.location.search;
  view.unmount();
  renderModal(search);
  expect(boards()).toEqual(switched);
  click(/^Mirror.*Mixolydian/);
  expect(screen.getByRole('heading', { name: 'A Mixolydian' })).toBeInTheDocument();
});

it('moves the C major progression around the neck without changing the scale boards', () => {
  renderModal('?key=C');
  const original = boards();
  click('Chord Progressions');
  const panel = within(screen.getByRole('complementary', { name: 'Chord Progressions' }));
  expect(window.location.search).toContain('panels=progressions');
  click(/Doo-Wop Cycle/);
  expect(panel.getAllByRole('listitem')).toHaveLength(4);
  expect(panel.getByRole('button', { name: 'String group 4, Position 1' })).toHaveAttribute('aria-pressed', 'true');
  expect(panel.getByRole('img', { name: 'C, string 6 fret 3, string 5 fret 3, string 4 fret 2' })).toBeInTheDocument();
  fireEvent.keyDown(panel.getByRole('button', { name: 'String group 4, Position 1' }), { key: 'ArrowRight' });
  expect(panel.getByRole('button', { name: 'String group 4, Position 2' })).toHaveFocus();
  click('String group 1, Position 4');
  expect(panel.getByRole('img', { name: 'C, string 3 fret 12, string 2 fret 13, string 1 fret 12' })).toBeInTheDocument();
  expect(boards()).toEqual(original);
  click(/Major Cadence/);
  expect(panel.getByRole('button', { name: 'String group 4, Position 1' })).toHaveAttribute('aria-pressed', 'true');
  expect(panel.getByRole('button', { name: /Doo-Wop Cycle/ })).toHaveAttribute('aria-expanded', 'false');
  click(/Major Cadence/);
  expect(panel.queryByRole('list')).toBeNull();
  selectLayer('skeleton');
  click(/Relative minor/);
  expect(panel.getByText('C · E · G · A')).toBeInTheDocument();
  selectLayer('anchors');
  expect(panel.getByText(/No progression fits/)).toBeInTheDocument();
  click('Close chord progressions');
  expect(window.location.search).not.toContain('panels');
});
