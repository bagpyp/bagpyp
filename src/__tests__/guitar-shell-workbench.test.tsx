import '@testing-library/jest-dom';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { hrefForLocation } from '@/components/GuitarAppRoute';
import GuitarWorkbench from '@/components/GuitarWorkbench';
import ShellChords from '@/components/ShellChords';
import { getMajorKeyOptions, getPitchClass } from '@/lib/guitar/box-shapes';
import { STRING_TUNING_MIDI } from '@/lib/guitar/constants';
import {
  SHELL_OPTIONS, alteredFifths, shellExtensions, shellShapes, shellTwoFiveOne, standardPhrases, type ShellChord,
} from '@/lib/guitar/shell-chords';

jest.mock('@/components/NotesExplorer', () => () => null);

it('offers the six movable C shells, with the fifth omitted and guide tones on D and G', () => {
  const lowE = shellShapes('C', 6);
  const a = shellShapes('C', 5);
  expect(lowE.map(shape => shape.chord)).toEqual(['Cmaj7', 'C7', 'Cm7']);
  expect(lowE.map(shape => shape.tones.map(tone => tone.fret))).toEqual([[8, 9, 9], [8, 8, 9], [8, 8, 8]]);
  expect(a.map(shape => shape.tones.map(tone => tone.fret))).toEqual([[3, 2, 4], [3, 2, 3], [3, 1, 3]]);
  expect(lowE[2].tones.map(tone => tone.name)).toEqual(['C', 'Bb', 'Eb']);
  expect(a[2].tones.map(tone => tone.interval)).toEqual(['1', '♭3', '♭7']);
});

it.each(getMajorKeyOptions())('frets both groups in $label and connects ii–V–I with one common guide tone at each change', ({ value }) => {
  const root = getPitchClass(value);
  for (const bass of [6, 5] as const) {
    const grips = shellShapes(value, bass);
    const progression = shellTwoFiveOne(value, bass);
    expect(progression.map(shape => shape.tones[0].pitch)).toEqual([(root + 2) % 12, (root + 7) % 12, root]);
    expect(progression.map(shape => shape.bass)).toEqual([bass, bass === 6 ? 5 : 6, bass]);
    expect(progression.map(shape => shape.numeral)).toEqual(['ii7', 'V7', 'IΔ7']);
    for (const row of [grips, progression]) {
      const frets = row.flatMap(shape => shape.tones.map(tone => tone.fret));
      expect(Math.min(...frets)).toBeGreaterThanOrEqual(1);
      expect(Math.max(...frets)).toBeLessThanOrEqual(18);
      expect(Math.max(...frets) - Math.min(...frets)).toBeLessThanOrEqual(3);
      for (const shape of row) {
        expect(shape.tones.map(tone => tone.stringIndex)).toEqual([6 - shape.bass, 2, 3]);
        for (const tone of shape.tones) {
          expect((STRING_TUNING_MIDI[tone.stringIndex] + tone.fret) % 12).toBe(getPitchClass(tone.name));
        }
      }
    }
    for (const i of [1, 2]) {
      const motion = [1, 2].map(j => progression[i].tones[j].fret - progression[i - 1].tones[j].fret);
      expect(motion.sort()).toEqual([-1, 0]);
    }
  }
});

it('navigates from the other tools to the dedicated route and transposes both fretboards', () => {
  const onNavigate = jest.fn();
  render(<GuitarWorkbench initialSection="notes" onNavigate={onNavigate} />);
  fireEvent.click(screen.getByRole('button', { name: 'Shell Chords' }));
  expect(hrefForLocation(onNavigate.mock.calls[0][0])).toBe('/projects/guitar/shell-chords');
  expect(screen.getAllByRole('img')).toHaveLength(6);
  expect(screen.getByRole('img', { name: /^Cmaj7, low to high: 8 × 9 9 × ×/ })).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Select key F#' }));
  const charts = screen.getAllByRole('img', { name: /^F♯maj7,/ });
  expect(charts).toHaveLength(2);
  expect(within(charts[0]).getByText('E♯')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Intervals' }));
  expect(within(charts[0]).queryByText('E♯')).toBeNull();
  expect(within(charts[0]).getByText('7')).toBeVisible();
});

function checkGrip(shape: ShellChord) {
  const { tones } = shape;
  const frets = tones.map(tone => tone.fret);
  expect(new Set(tones.map(tone => tone.stringIndex)).size).toBe(tones.length);
  expect(Math.min(...frets)).toBeGreaterThanOrEqual(1);
  expect(Math.max(...frets)).toBeLessThanOrEqual(18);
  expect(Math.max(...frets) - Math.min(...frets)).toBeLessThanOrEqual(4);
  for (const tone of tones) {
    expect((STRING_TUNING_MIDI[tone.stringIndex] + tone.fret) % 12).toBe(tone.pitch);
    expect(getPitchClass(tone.name)).toBe(tone.pitch);
  }
}

it.each(getMajorKeyOptions())('adds the written tension to both root positions in $label', ({ value }) => {
  const intervals = { '♭5': 6, '♯5': 8, '♭9': 1, '9': 2, '♯9': 3, '11': 5, '♯11': 6, '♭13': 8, '13': 9 };
  for (const bass of [6, 5] as const) {
    for (const type of ['maj7', 'min7', '7'] as const) {
      for (const shape of shellExtensions(value, bass, type)) {
        checkGrip(shape);
        expect(shape.tones[3].interval).toBe(shape.addition);
        expect(shape.tones[3].pitch).toBe((getPitchClass(value) + intervals[shape.addition!]) % 12);
      }
    }
    for (const cadence of ['major', 'minor', 'major-IV'] as const) {
      const bare = shellTwoFiveOne(value, bass, [], cadence);
      bare.forEach(checkGrip);
      bare.forEach(({ type }, i) => {
        for (const extension of SHELL_OPTIONS[type]) {
          const row = shellTwoFiveOne(value, bass, bare.map((_, j) => i === j ? extension : undefined), cadence);
          checkGrip(row[i]);
          expect(row[i].tones.slice(0, 3)).toEqual(bare[i].tones);
          expect(row[i].tones[3].interval).toBe(extension);
        }
      });
    }
  }
});

it('shows all the extension grips with no playback controls', () => {
  render(<ShellChords />);
  expect(screen.queryByRole('button', { name: /Play/ })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Extensions' }));
  expect(screen.getAllByRole('img')).toHaveLength(12);
  expect(screen.getByRole('img', { name: /^Cmaj7♯11,/ })).toHaveAccessibleName(/F♯ \(♯11\)/);
  fireEvent.click(screen.getByRole('button', { name: '5th string' }));
  expect(screen.getByRole('img', { name: /^C9,/ })).toHaveAccessibleName(/× 3 2 3 3 ×/);
});

it('edits a ii–V–I one chord at a time and keeps the choices when transposing', () => {
  render(<ShellChords />);
  const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
  click('ii–V–I');
  click('Try 9 · 13 · 9');
  expect(screen.getByRole('img', { name: /^Dm9, low to high: × 5 3 5 5 ×/ })).toBeVisible();
  expect(screen.getByRole('img', { name: /^G13, low to high: 3 × 3 4 5 ×/ })).toBeVisible();
  expect(screen.getByRole('img', { name: /^Cmaj9, low to high: × 3 2 4 3 ×/ })).toBeVisible();
  click('Reset shells');
  const ii = screen.getByRole('group', { name: 'Extensions for D Minor 7th' });
  fireEvent.click(within(ii).getByRole('button', { name: '9' }));
  click('♯9');
  expect(screen.getAllByRole('img', { name: /^Dm9,/ })).toHaveLength(2);
  expect(screen.getAllByRole('img', { name: /^G7♯9, .*A♯ \(♯9\)/ })).toHaveLength(2);
  expect(screen.getAllByRole('img', { name: /^Cmaj7,/ })).toHaveLength(2);
  click('Select key G');
  expect(screen.getAllByRole('img', { name: /^D7♯9,/ })).toHaveLength(2);
  click('Reset shells');
  expect(screen.getAllByRole('img', { name: /^D7,/ })).toHaveLength(2);
  click('Minor');
  expect(screen.getAllByRole('img', { name: /^Am7♭5, .*E♭ \(♭5\)/ })).toHaveLength(2);
  expect(screen.queryByRole('button', { name: /Play/ })).toBeNull();
});

it('walks through both standards with independent edits, transposition and familiar starting keys', () => {
  render(<ShellChords />);
  const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
  click('Standards');
  expect(screen.getByRole('button', { name: 'Select key G', pressed: true })).toBeVisible();
  expect(screen.getByText('Cm7 → F7 → B♭maj7 → E♭maj7')).toBeVisible();
  click('Next phrase ›');
  click('♭9');
  expect(screen.getByText('Am7♭5 → D7♭9 → Gm7')).toBeVisible();
  click('Start over');
  expect(screen.getAllByRole('img', { name: /^F7,/ })).toHaveLength(2);
  click('Select key E');
  expect(screen.getByText('F♯m7♭5 → B7♭9 → Em7')).toBeVisible();
  click('Tune Up');
  expect(screen.getByRole('button', { name: 'Select key D', pressed: true })).toBeVisible();
  expect(standardPhrases('Tune Up', 'D').map(p => p.tonic)).toEqual(['D', 'C', 'Bb']);
  click('Next phrase ›');
  expect(screen.getAllByRole('img', { name: /^G7,/ })).toHaveLength(2);
  click('Next phrase ›');
  expect(screen.getAllByRole('img', { name: /^B♭maj7,/ })).toHaveLength(2);
});

it.each(getMajorKeyOptions())('builds diminished and augmented chords from the same grips in $label', ({ value }) => {
  for (const bass of [6, 5] as const) {
    const { diminished, augmented } = alteredFifths(value, bass);
    const formula = (shape: ShellChord) => {
      checkGrip(shape);
      return shape.tones.map(tone => (tone.pitch - getPitchClass(value) + 12) % 12).sort((a, b) => a - b);
    };
    expect(diminished.map(formula)).toEqual([[0, 3, 10], [0, 3, 6, 10], [0, 3, 6, 9], [0, 3, 6]]);
    expect(augmented.map(formula)).toEqual([[0, 4, 10], [0, 4, 8, 10], [0, 4, 8, 11], [0, 4, 8]]);
    for (const row of [diminished, augmented]) {
      const [base, altered, shifted, triad] = row;
      expect(altered.tones.slice(0, 3)).toEqual(base.tones);
      const seventh = bass === 6 ? 1 : 2;
      expect(shifted.tones[seventh].fret - altered.tones[seventh].fret).toBe(row === diminished ? -1 : 1);
      expect(shifted.tones.filter((_, i) => i !== seventh)).toEqual(triad.tones);
      expect(altered.tones.filter((_, i) => i !== seventh)).toEqual(triad.tones);
    }
  }
});

it('shows the diminished seventh spelling, compares fifths and changes the muted string with the bass', () => {
  render(<ShellChords />);
  const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
  click('Dim & Aug');
  expect(screen.getByRole('img', { name: /^Cdim7, low to high: 8 × 7 8 7 ×/ })).toHaveAccessibleName(/B♭♭ \(♭♭7\)/);
  expect(screen.getByRole('img', { name: /^Cm7♭5,/ })).toHaveAccessibleName(/G♭ \(♭5\)/);
  expect(screen.getByRole('img', { name: /^C7♯5,/ })).toHaveAccessibleName(/G♯ \(♯5\)/);
  expect(screen.getByRole('img', { name: /^Cmaj7♯5,/ })).toHaveAccessibleName(/B \(7\)/);
  expect(screen.getByRole('img', { name: /^Cdim, low to high: 8 × × 8 7 ×/ })).toBeVisible();
  click('5th string');
  expect(screen.getByRole('img', { name: /^Caug, low to high: × 3 2 × × 4/ })).toBeVisible();
  click('Intervals');
  expect(within(screen.getByRole('img', { name: /^Cdim7,/ })).getByText('♭♭7')).toBeVisible();
});

it('distinguishes altered fifths from enharmonic tensions on V in both practice views', () => {
  render(<ShellChords />);
  fireEvent.click(screen.getByRole('button', { name: 'ii–V–I' }));
  const dominant = within(screen.getByRole('group', { name: 'Extensions for G Dominant 7th' }));
  const choose = (name: string) => fireEvent.click(dominant.getByRole('button', { name }));
  choose('♯5');
  expect(screen.getAllByRole('img', { name: /^G7♯5, .*D♯ \(♯5\)/ })).toHaveLength(2);
  expect(screen.getByText('D♯ shares a fret with E♭ (♭13).')).toBeVisible();
  choose('♭13');
  expect(screen.getAllByRole('img', { name: /^G7♭13, .*E♭ \(♭13\)/ })).toHaveLength(2);
  choose('♭5');
  expect(screen.getAllByRole('img', { name: /^G7♭5, .*D♭ \(♭5\)/ })).toHaveLength(2);
  fireEvent.click(screen.getByRole('button', { name: 'Standards' }));
  fireEvent.click(screen.getByRole('button', { name: '♭5' }));
  expect(screen.getByText('Cm7 → F7♭5 → B♭maj7 → E♭maj7')).toBeVisible();
});
