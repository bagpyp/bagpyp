import '@testing-library/jest-dom';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { hrefForLocation } from '@/components/GuitarAppRoute';
import GuitarWorkbench from '@/components/GuitarWorkbench';
import ShellChords from '@/components/ShellChords';
import { getMajorKeyOptions, getPitchClass } from '@/lib/guitar/box-shapes';
import { STRING_TUNING_MIDI } from '@/lib/guitar/constants';
import { shellShapes, shellTwoFiveOne } from '@/lib/guitar/shell-chords';
import { playChord, resumeAudioContext, stopAllSounds } from '@/lib/guitar/sound';

jest.mock('@/lib/guitar/sound', () => ({
  resumeAudioContext: jest.fn(async () => {}),
  playChord: jest.fn(),
  stopAllSounds: jest.fn(),
}));
jest.mock('@/components/NotesExplorer', () => () => null);

beforeEach(() => {
  jest.clearAllMocks();
  jest.useFakeTimers();
});

afterEach(() => jest.useRealTimers());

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
  fireEvent.click(screen.getByRole('button', { name: 'F♯' }));
  const charts = screen.getAllByRole('img', { name: /^F♯maj7,/ });
  expect(charts).toHaveLength(2);
  expect(within(charts[0]).getByText('E♯')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Intervals' }));
  expect(within(charts[0]).queryByText('E♯')).toBeNull();
  expect(within(charts[0]).getByText('7')).toBeVisible();
});

it('plays the written frets, updates the active chord, and cancels pending steps on key change', async () => {
  const view = render(<ShellChords />);
  fireEvent.click(screen.getByRole('button', { name: 'ii–V–I' }));
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: /Play ii–V–I, Strings 6/ })); });
  expect(playChord).toHaveBeenCalledWith(shellTwoFiveOne('C', 6)[0].tones, expect.any(Number));
  expect(screen.getByRole('button', { name: 'Stop Dm7, 6th-string root' })).toBeVisible();
  act(() => jest.advanceTimersByTime(1600));
  expect(screen.getByRole('button', { name: 'Stop G7, 5th-string root' })).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'G' }));
  act(() => jest.runAllTimers());
  expect(playChord).toHaveBeenCalledTimes(2);
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Play Gmaj7, 5th-string root' })); });
  expect(playChord).toHaveBeenLastCalledWith(shellTwoFiveOne('G', 5)[2].tones, expect.any(Number));
  view.unmount();
  expect(stopAllSounds).toHaveBeenCalled();
});

it('does not play a stale chord if audio becomes ready after leaving the tool', async () => {
  let ready!: () => void;
  jest.mocked(resumeAudioContext).mockReturnValueOnce(new Promise<void>(resolve => { ready = resolve; }));
  const view = render(<ShellChords />);
  fireEvent.click(screen.getByRole('button', { name: 'Play C7, 6th-string root' }));
  view.unmount();
  await act(async () => ready());
  expect(playChord).not.toHaveBeenCalled();
});
