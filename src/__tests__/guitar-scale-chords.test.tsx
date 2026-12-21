import '@testing-library/jest-dom';
import { fireEvent, render, screen, within } from '@testing-library/react';
import GuitarWorkbench from '@/components/GuitarWorkbench';
import { getPitchClass } from '@/lib/guitar/box-shapes';
import { STRING_TUNING_MIDI } from '@/lib/guitar/constants';
import { getModalFingerings } from '@/lib/guitar/modal-fingerings';
import { getChoiceTonic, SKELETON_CHOICES } from '@/lib/guitar/modal-boxes';
import { harmonizeBoxes, getBoxVoicings } from '@/lib/guitar/scale-chords';

jest.mock('@/components/ScalePatternFretboard', () => ({
  __esModule: true,
  default: () => null,
}));

afterEach(() => window.history.replaceState(null, '', '/'));

function open(family: 'major' | 'pentatonic', search: string) {
  const routeUrl = `/projects/guitar/boxes/${family}?${search}`;
  window.history.replaceState(null, '', routeUrl);
  return render(<GuitarWorkbench initialSection="boxes" boxFamily={family} syncBoxUrl routeUrl={routeUrl} />);
}

function chords() {
  return within(screen.getByRole('complementary', { name: 'Chords' }));
}

function diagrams() {
  return within(chords().getByRole('group', { name: 'Scale chords' })).getAllByRole('article');
}

it('opens all seven C major diagrams together and keeps voicing changes local to a degree', () => {
  open('pentatonic', 'key=C&mode=ionian&panels=chords');
  const names = ['C', 'Dm', 'Em', 'F', 'G', 'Am', 'Bdim'];
  expect(diagrams().map(card => card.getAttribute('aria-label'))).toEqual(names);
  const frets = () => chords().getAllByRole('img').map(img => img.getAttribute('aria-label'));
  const initial = frets();
  expect(initial).toHaveLength(7);
  expect(initial[6]).toMatch(/^Bdim/);
  const diminished = within(diagrams()[6]);
  expect(diminished.getByText('B · D · F')).toBeInTheDocument();
  fireEvent.click(diminished.getByRole('button', { name: 'Next voicing for Bdim' }));
  expect(frets().slice(0, 6)).toEqual(initial.slice(0, 6));
  expect(frets()[6]).not.toEqual(initial[6]);
  const changed = frets()[6];
  fireEvent.click(chords().getByRole('button', { name: 'Next voicing for C' }));
  expect(frets()[0]).not.toEqual(initial[0]);
  expect(frets()[6]).toEqual(changed);
  fireEvent.click(diminished.getByRole('button', { name: 'Enlarge Bdim diagram' }));
  expect(frets()[6]).toEqual(changed);
  fireEvent.click(diminished.getByRole('button', { name: 'Previous voicing for Bdim' }));
  expect(frets()[6]).toEqual(initial[6]);
  fireEvent.click(diminished.getByRole('button', { name: 'Shrink Bdim diagram' }));
  expect(chords().getAllByRole('img')).toHaveLength(7);
});

it('shows scale degrees, switches boxes and saves both panels independently', () => {
  const view = open('pentatonic', 'mode=ionian');
  fireEvent.click(screen.getByRole('button', { name: 'Chords' }));
  expect(diagrams().map(row => row.querySelector('button > span > span')?.textContent)).toEqual(['I', 'ii', 'iii', 'IV', 'V', 'vi', 'vii°']);
  expect(diagrams().map(row => row.querySelector('strong')?.textContent)).toEqual(['G', 'Am', 'Bm', 'C', 'D', 'Em', 'F♯dim']);
  fireEvent.click(chords().getByRole('button', { name: 'Box 2' }));
  fireEvent.click(chords().getByRole('button', { name: 'Sevenths' }));
  expect(diagrams().map(row => row.querySelector('button > span > span')?.textContent)).toEqual(['IΔ7', 'ii7', 'iii7', 'IVΔ7', 'V7', 'vi7', 'viiø7']);
  expect(chords().getAllByRole('img')).toHaveLength(7);
  expect(within(diagrams()[4]).getByRole('img')).toHaveAccessibleName(/^D7/);
  expect(chords().getByRole('button', { name: 'Box 2', pressed: true })).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Chord Progressions' }));
  const search = window.location.search.slice(1);
  expect(new URLSearchParams(search).get('panels')).toBe('chords,progressions');
  view.unmount();
  open('pentatonic', search);
  fireEvent.click(chords().getByRole('button', { name: 'Close chords' }));
  expect(screen.queryByRole('complementary', { name: 'Chords' })).toBeNull();
  expect(screen.getByRole('complementary', { name: 'Chord Progressions' })).toBeVisible();
  expect(new URLSearchParams(window.location.search).get('panels')).toBe('progressions');
});

it('uses only visible pitches when adding targets or selecting a minor variant', () => {
  open('pentatonic', 'panels=chords');
  expect(diagrams().map(row => row.querySelector('strong')?.textContent)).toEqual(['G', 'Em']);
  fireEvent.click(screen.getByRole('button', { name: /^Add 4 targets/ }));
  expect(diagrams().some(row => row.querySelector('strong')?.textContent === 'C')).toBe(true);
  fireEvent.click(screen.getByRole('button', { name: 'Minor variants' }));
  fireEvent.click(screen.getByRole('button', { name: 'Harmonic Minor' }));
  expect(diagrams()[2]).toHaveTextContent('♭III+');
  expect(diagrams()[2]).toHaveTextContent('B♭aug');
  fireEvent.click(chords().getByRole('button', { name: 'Sevenths' }));
  expect(diagrams()[0]).toHaveTextContent('GmMaj7');
  expect(diagrams()[6]).toHaveTextContent('F♯dim7');
});

it('tracks partial Skeletons layers and retains the progressions panel', () => {
  open('major', 'panels=chords,progressions');
  const layer = screen.getByRole('combobox', { name: 'Notes to practice' });
  fireEvent.change(layer, { target: { value: 'triad' } });
  expect(diagrams()).toHaveLength(1);
  expect(diagrams()[0]).toHaveTextContent('G · B · D');
  fireEvent.change(layer, { target: { value: 'anchors' } });
  expect(diagrams()[0]).toHaveTextContent('G5');
  fireEvent.change(layer, { target: { value: 'full' } });
  expect(diagrams()).toHaveLength(7);
  expect(chords().getAllByRole('img')).toHaveLength(7);
  fireEvent.click(screen.getByRole('button', { name: 'Close chord progressions' }));
  expect(new URLSearchParams(window.location.search).get('panels')).toBe('chords');
});

it('harmonizes every full skeleton by thirds and finds complete voicings on the drawn frets', () => {
  for (const choice of SKELETON_CHOICES) {
    const boxes = getModalFingerings('G', choice.primitive, choice.altered);
    const tonic = getChoiceTonic('G', choice);
    const scale = choice.mode.intervals.map(interval => (getPitchClass(tonic) + interval) % 12);
    const groups = harmonizeBoxes(tonic, boxes, scale);
    expect(groups.map(group => group.chords.length)).toEqual([7, 7]);
    for (const group of groups) {
      group.chords.forEach((chord, degree) => {
        expect(chord.pitches).toEqual(chord.pitches.map((_, index) => scale[(degree + index * 2) % 7]));
        const voicings = boxes.flatMap(box => getBoxVoicings(chord, box).map(voicing => ({ box, voicing })));
        expect(voicings.length).toBeGreaterThan(0);
        for (const { box, voicing } of voicings) {
          const pitches = voicing.strings.map((string, i) => {
            const fret = voicing.frets[i];
            if (!box.pattern[string].includes(fret)) throw new Error('Fret outside scale box');
            return (STRING_TUNING_MIDI[string] + fret) % 12;
          });
          expect(new Set(pitches)).toEqual(new Set(chord.pitches));
        }
      });
    }
  }
});
