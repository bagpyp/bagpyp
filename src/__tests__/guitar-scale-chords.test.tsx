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

function rows() {
  return within(chords().getByRole('group', { name: 'Scale chords' })).getAllByRole('button');
}

it('shows scale degrees, switches voicings and saves both panels independently', () => {
  const view = open('pentatonic', 'mode=ionian');
  fireEvent.click(screen.getByRole('button', { name: 'Chords' }));
  expect(rows().map(row => row.firstElementChild?.textContent)).toEqual(['I', 'ii', 'iii', 'IV', 'V', 'vi', 'vii°']);
  expect(rows().map(row => row.querySelector('strong')?.textContent)).toEqual(['G', 'Am', 'Bm', 'C', 'D', 'Em', 'F♯dim']);
  const original = chords().getByRole('img').getAttribute('aria-label');
  fireEvent.click(chords().getByRole('button', { name: 'Next voicing' }));
  expect(chords().getByRole('img').getAttribute('aria-label')).not.toBe(original);
  fireEvent.click(chords().getByRole('button', { name: 'Box 2' }));
  fireEvent.click(chords().getByRole('button', { name: 'Sevenths' }));
  expect(rows().map(row => row.firstElementChild?.textContent)).toEqual(['IΔ7', 'ii7', 'iii7', 'IVΔ7', 'V7', 'vi7', 'viiø7']);
  fireEvent.click(rows()[4]);
  expect(chords().getByRole('img')).toHaveAccessibleName(/^D7/);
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
  expect(rows().map(row => row.querySelector('strong')?.textContent)).toEqual(['G', 'Em']);
  fireEvent.click(screen.getByRole('button', { name: /^Add 4 targets/ }));
  expect(rows().some(row => row.querySelector('strong')?.textContent === 'C')).toBe(true);
  fireEvent.click(screen.getByRole('button', { name: 'Minor variants' }));
  fireEvent.click(screen.getByRole('button', { name: 'Harmonic Minor' }));
  expect(rows()[2]).toHaveTextContent('♭III+');
  expect(rows()[2]).toHaveTextContent('B♭aug');
  fireEvent.click(chords().getByRole('button', { name: 'Sevenths' }));
  expect(rows()[0]).toHaveTextContent('GmMaj7');
  expect(rows()[6]).toHaveTextContent('F♯dim7');
});

it('tracks partial Skeletons layers and retains the progressions panel', () => {
  open('major', 'panels=chords,progressions');
  const layer = screen.getByRole('combobox', { name: 'Notes to practice' });
  fireEvent.change(layer, { target: { value: 'triad' } });
  expect(rows()).toHaveLength(1);
  expect(rows()[0]).toHaveTextContent('G · B · D');
  fireEvent.change(layer, { target: { value: 'anchors' } });
  expect(rows()[0]).toHaveTextContent('G5');
  fireEvent.change(layer, { target: { value: 'full' } });
  expect(rows()).toHaveLength(7);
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
