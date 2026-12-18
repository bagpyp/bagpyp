import { act, fireEvent, render, screen } from '@testing-library/react';
import PracticeProgressionsPanel from '@/components/PracticeProgressionsPanel';
import { getProgressionSyncKey } from '@/lib/guitar/looper-sync';

const progression = {
  id: 'melodic-four',
  title: 'Major IV color',
  romanNumerals: 'imMaj7 IV7 V7',
  chordNames: 'F#mMaj7 B7 C#7',
  whyItFits: 'The IV chord features the major sixth.',
};
const props = {
  tonalCenterMode: 'minor' as const,
  tonalKey: 'F#',
  majorCenterKey: 'A',
  minorCenterKey: 'F#',
  scaleFamilyLabel: 'Middle pinch',
  selectionLabel: 'F# Melodic Minor',
  progressions: [progression],
  onClose: jest.fn(),
};

describe('practice progressions playback', () => {
  const originalAudioContext = window.AudioContext;

  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    window.AudioContext = originalAudioContext;
    window.localStorage.clear();
    jest.useRealTimers();
  });

  it('starts on chord one, follows the highlighted notes and silences an obsolete track', () => {
    const pitches = jest.fn();
    const symbol = jest.fn();
    const callbacks = { onActiveChordPitchClassesChange: pitches, onActiveChordSymbolChange: symbol };
    const close = jest.fn();
    const played: number[] = [];
    window.AudioContext = jest.fn(() => ({
      currentTime: 0,
      createOscillator: () => ({
        frequency: { value: 0 },
        detune: { value: 0 },
        connect: jest.fn(),
        start() { played.push(Math.round(69 + 12 * Math.log2(this.frequency.value / 440)) % 12); },
        stop: jest.fn(),
      }),
      createGain: () => ({
        gain: {
          setValueAtTime: jest.fn(),
          linearRampToValueAtTime: jest.fn(),
          exponentialRampToValueAtTime: jest.fn(),
        },
        connect: jest.fn(),
      }),
      close,
    })) as unknown as typeof AudioContext;

    const { rerender } = render(<PracticeProgressionsPanel {...props} {...callbacks} />);
    expect(screen.getByText('F# Melodic Minor')).toBeTruthy();
    expect(screen.queryByText(/A major/)).toBeNull();
    fireEvent.click(screen.getByText(progression.title));
    act(() => { jest.advanceTimersByTime(1000); });
    fireEvent.click(screen.getByRole('button', { name: 'Play backing track' }));
    expect(played).toEqual([6, 9, 1, 5]);
    expect(symbol).toHaveBeenCalledWith('F#mMaj7');
    expect(pitches).toHaveBeenLastCalledWith(played);

    const toggle = screen.getByRole('switch', { name: 'Show active chord tones on loop playback' });
    fireEvent.click(toggle);
    expect(pitches).toHaveBeenLastCalledWith(null);
    fireEvent.click(toggle);
    expect(pitches).toHaveBeenLastCalledWith([6, 9, 1, 5]);

    act(() => { jest.advanceTimersByTime(3000); });
    expect(symbol).toHaveBeenLastCalledWith('B7');
    expect(played.slice(4)).toEqual([11, 3, 6, 9]);
    expect(pitches).toHaveBeenLastCalledWith(played.slice(4));
    rerender(
      <PracticeProgressionsPanel
        {...props}
        {...callbacks}
        selectionLabel="F# Harmonic Minor"
        progressions={[{ ...progression, id: 'minor-four', title: 'Minor iv', chordNames: 'F#m Bm C#7' }]}
      />
    );
    expect(screen.getByText('F# Harmonic Minor')).toBeTruthy();
    expect(screen.queryByText(progression.title)).toBeNull();
    expect(symbol).toHaveBeenLastCalledWith(null);
    expect(pitches).toHaveBeenLastCalledWith(null);
    expect(close).toHaveBeenCalledTimes(1);
  });

  it('loads saved sync timings and clears the active chord without losing the saved loop', () => {
    const storageKey = 'guitar:loop-sync-configs:v1';
    const key = getProgressionSyncKey(progression, 'minor', 'F#', props.scaleFamilyLabel);
    const saved = JSON.stringify({
      [key]: { progressionKey: key, loopLabel: 'F# loop', loopDurationMs: 5000, chordOffsetsMs: [0, 1000, 3000] },
    });
    window.localStorage.setItem(storageKey, saved);
    const symbol = jest.fn();
    const { rerender } = render(<PracticeProgressionsPanel {...props} onActiveChordSymbolChange={symbol} />);
    fireEvent.click(screen.getByText(progression.title));
    fireEvent.click(screen.getByRole('button', { name: 'Play' }));
    expect(symbol).toHaveBeenLastCalledWith('F#mMaj7');
    act(() => { jest.advanceTimersByTime(1500); });
    expect(symbol).toHaveBeenLastCalledWith('B7');
    rerender(<PracticeProgressionsPanel {...props} progressions={[]} onActiveChordSymbolChange={symbol} />);
    expect(symbol).toHaveBeenLastCalledWith(null);
    expect(window.localStorage.getItem(storageKey)).toBe(saved);
  });
});
