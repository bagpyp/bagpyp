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
  expect(elements).toHaveLength(7);
  return elements.map(element => JSON.parse(element.dataset.props!));
}

function group(name: string) {
  return within(screen.getByRole('group', { name }));
}

function modeRow(name: string) {
  return within(within(screen.getByRole('region', { name: 'Mode selection' })).getByRole('group', { name }));
}

function click(name: string | RegExp) {
  fireEvent.click(screen.getByRole('button', { name }));
}

const tuning = [4, 9, 2, 7, 11, 4];

function pitches({ pattern }: Board) {
  return new Set(pattern.flatMap((row, string) => row.map(fret => (tuning[string] + fret) % 12)));
}

it('opens seven full-neck boards in playing order with all 18 modes directly available', () => {
  renderModal();
  expect(screen.getByRole('heading', { name: 'G Ionian' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Same tonic', pressed: true })).toBeInTheDocument();
  const boxes = boards();
  const starts = boxes.map(board => board.pattern[0][0]);
  expect(starts).toEqual([...starts].sort((a, b) => a - b));
  boxes.forEach(board => {
    expect(board.numFrets).toBe(24);
    expect(board).not.toHaveProperty('fretRange');
    expect(board.pattern.flat()).toHaveLength(17);
    expect(pitches(board)).toEqual(new Set([7, 9, 11, 0, 2, 4, 6]));
    expect(board.rootPitchClassOverride).toBe(7);
  });
  expect(modeRow('Major').getAllByRole('button')).toHaveLength(6);
  for (const family of ['Harmonic minor', 'Melodic minor', 'Harmonic major']) {
    expect(modeRow(family).getAllByRole('button')).toHaveLength(4);
  }
  click('Hide controls');
  expect(boards()).toEqual(boxes);
});

it('opens an old single-box link and moves only the sixth down a fret on every board', () => {
  renderModal('?box=1&tonic=4');
  expect(screen.getByRole('heading', { name: 'D Mixolydian' })).toBeInTheDocument();
  const original = boards();
  const necks = () => screen.getAllByRole('group', { name: /fretboard$/ });
  const offsets = [0, 104, 259, 0, 0, 0, 50];
  necks().forEach((neck, i) => { neck.scrollLeft = offsets[i]; });
  fireEvent.click(group('One fret away').getByRole('button', { name: /6 → ♭6.*Mixolydian ♭6/ }));
  expect(screen.getByRole('heading', { name: 'D Mixolydian ♭6' })).toBeInTheDocument();
  boards().forEach((board, index) => {
    // Every B becomes B♭. All other locations, including the D and A anchors, stay fixed.
    const moved: [number, number][] = [];
    const expected = original[index].pattern.map((row, string) => row.map(fret => {
      if ((tuning[string] + fret) % 12 !== 11) return fret;
      moved.push([string, fret - 1]);
      return fret - 1;
    }));
    expect(moved.length).toBeGreaterThan(0);
    expect(board.pattern).toEqual(expected);
    expect(board.markers?.flatMap(marker => marker.positions)).toEqual(moved);
    expect(board.rootPitchClassOverride).toBe(2);
    expect(board.pitchClassLabels).toMatchObject({ 2: '1', 9: '5', 10: '♭6' });
  });
  expect(new URLSearchParams(window.location.search).get('key')).toBe('D');
  expect(new URLSearchParams(window.location.search).has('box')).toBe(false);
  expect(necks().map(neck => neck.scrollLeft)).toEqual(offsets);
  fireEvent.keyDown(document, { key: '\\' });
  expect(boards().map(board => board.pattern)).toEqual(original.map(board => board.pattern));
  expect(necks().map(neck => neck.scrollLeft)).toEqual(offsets);
});

it('rotates the tonic and arpeggio over identical fingerings with Same parent', () => {
  renderModal();
  click('Same parent');
  click('Arpeggio colors');
  const ionian = boards();
  fireEvent.click(modeRow('Major').getByRole('button', { name: 'A Dorian' }));
  expect(screen.getByRole('heading', { name: 'A Dorian' })).toBeInTheDocument();
  boards().forEach((board, index) => {
    expect(board.pattern).toEqual(ionian[index].pattern);
    expect(board.rootPitchClassOverride).toBe(9);
    expect(board.colorPitchClassesOnly).toEqual([9, 0, 4]);
    expect(board.pitchClassLabels).toMatchObject({ 9: '1', 0: '♭3', 4: '5' });
  });
  click('Same tonic');
  click('Harmonic Minor');
  expect(screen.getByRole('heading', { name: 'A Harmonic Minor' })).toBeInTheDocument();
  boards().forEach(board => expect(board.rootPitchClassOverride).toBe(9));
});

it('mirrors harmonic major and minor on the same tonic and restores the shared practice view', () => {
  const view = renderModal('?key=F%23');
  click('Harmonic Major');
  click('Arpeggio colors');
  const original = boards();
  click(/^Mirror.*Harmonic Minor/);
  expect(screen.getByRole('heading', { name: 'F♯ Harmonic Minor' })).toBeInTheDocument();
  boards().forEach(board => expect(board.colorPitchClassesOnly).toEqual([6, 9, 1]));
  click(/^Mirror.*Harmonic Major/);
  expect(boards().map(board => board.pattern)).toEqual(original.map(board => board.pattern));
  const search = window.location.search;
  expect(new URLSearchParams(search).get('parent')).toBe('harmonic-major');
  view.unmount();
  renderModal(search);
  expect(screen.getByRole('heading', { name: 'F♯ Harmonic Major' })).toBeInTheDocument();
  expect(boards().map(board => board.pattern)).toEqual(original.map(board => board.pattern));
  boards().forEach(board => expect(board.colorPitchClassesOnly).toEqual([6, 10, 1]));
});

it('builds the exact Ionian fingerings by adding 4 and 7 back to the five-note core', () => {
  renderModal();
  const original = boards().map(board => board.pattern);
  const layer = screen.getByRole('combobox', { name: 'Notes to practice' });
  fireEvent.change(layer, { target: { value: 'pentatonic' } });
  boards().forEach(board => expect(pitches(board)).toEqual(new Set([7, 9, 11, 2, 4])));
  const degrees = group('Scale degrees');
  expect(degrees.getByRole('button', { name: '1 G' })).toBeDisabled();
  expect(degrees.getByRole('button', { name: '5 D' })).toBeDisabled();
  fireEvent.click(degrees.getByRole('button', { name: '4 C' }));
  boards().forEach(board => expect(pitches(board)).toEqual(new Set([7, 9, 11, 0, 2, 4])));
  fireEvent.click(degrees.getByRole('button', { name: '7 F♯' }));
  expect(boards().map(board => board.pattern)).toEqual(original);
  expect(layer).toHaveDisplayValue('Full scale');
  fireEvent.change(layer, { target: { value: 'skeleton' } });
  boards().forEach(board => expect(board.pattern.map(row => row.length)).toEqual([2, 2, 2, 2, 2, 2]));
});
