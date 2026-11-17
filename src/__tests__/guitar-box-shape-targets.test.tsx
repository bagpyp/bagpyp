import '@testing-library/jest-dom';
import { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import BoxShapes from '@/components/BoxShapes';
import type {
  FretboardGhostNote,
  FretboardMarker,
  FretboardOtherPositionNote,
} from '@/components/ScalePatternFretboard';
import { getRelativeMajorKeyFromMinor } from '@/lib/guitar/box-shapes';
import { getNoteAtPosition } from '@/lib/guitar/fretboard-physics';

jest.mock('@/components/CircleOfFifthsSelector', () => ({
  __esModule: true,
  default: ({ onSettingsToggle }: { onSettingsToggle: () => void }) => (
    <button type="button" onClick={onSettingsToggle}>Settings</button>
  ),
}));
jest.mock('@/components/ScalePatternFretboard', () => ({
  __esModule: true,
  default: ({
    title, pattern, markers, ghostNotes = [], otherPositionNotes = [],
    rootPositions, rootPitchClassOverride, pitchClassLabels,
  }: {
    title: string;
    pattern: number[][];
    markers: FretboardMarker[];
    ghostNotes?: FretboardGhostNote[];
    otherPositionNotes?: FretboardOtherPositionNote[];
    rootPositions: [number, number][];
    rootPitchClassOverride: number;
    pitchClassLabels: Record<number, string>;
  }) => (
    <div
      data-testid="box"
      data-title={title}
      data-pattern={JSON.stringify(pattern)}
      data-markers={JSON.stringify(markers)}
      data-ghost-notes={JSON.stringify(ghostNotes)}
      data-other-position-notes={JSON.stringify(otherPositionNotes)}
      data-root-positions={JSON.stringify(rootPositions)}
      data-root={rootPitchClassOverride}
      data-labels={JSON.stringify(pitchClassLabels)}
    />
  ),
}));
jest.mock('@/components/MajorScaleRunExplorer', () => ({ __esModule: true, default: () => null }));
jest.mock('@/components/ChordCheatSheetPanel', () => ({ __esModule: true, default: () => null }));
jest.mock('@/components/PracticeProgressionsPanel', () => ({
  __esModule: true,
  default: ({ onActiveChordPitchClassesChange, onActiveChordSymbolChange }: {
    onActiveChordPitchClassesChange: (pitchClasses: number[]) => void;
    onActiveChordSymbolChange: (symbol: string) => void;
  }) => (
    <button type="button" onClick={() => {
      onActiveChordPitchClassesChange([11, 3, 6, 9]);
      onActiveChordSymbolChange('B7');
    }}>
      Play B7
    </button>
  ),
}));

function BoxShapesWithKey({ initialMinorKey }: { initialMinorKey: string }) {
  const [selectedKey, setSelectedKey] = useState(() => getRelativeMajorKeyFromMinor(initialMinorKey));
  return (
    <BoxShapes
      selectedMajorKey={selectedKey}
      onSelectedMajorKeyChange={setSelectedKey}
      scaleFamily="pentatonic"
    />
  );
}

function renderMinorBoxes(initialMinorKey: string) {
  render(<BoxShapesWithKey initialMinorKey={initialMinorKey} />);
  fireEvent.click(screen.getByRole('button', { name: 'Minor' }));
}

function firstBox() {
  const box = screen.getAllByTestId('box')[0];
  const pattern: number[][] = JSON.parse(box.dataset.pattern!);
  const markers: FretboardMarker[] = JSON.parse(box.dataset.markers!);
  return { pattern, targetPositions: markers.flatMap((marker) => marker.positions) };
}

describe('pentatonic box target positions', () => {
  it.each(['Ionian', 'Aeolian'])(
    'includes G# before A on the G string in the A/F# minor system with %s selected',
    (mode) => {
      renderMinorBoxes('F#');
      fireEvent.click(screen.getByRole('button', { name: mode }));

      const { pattern, targetPositions } = firstBox();
      expect(pattern[3]).toEqual([1, 2, 4]);
      expect(targetPositions).toContainEqual([3, 1]);
      expect(screen.getByRole('heading', {
        name: mode === 'Ionian'
          ? 'A Major Pentatonic - 5 Box Shapes'
          : 'F# Minor Pentatonic - 5 Box Shapes',
      })).toBeInTheDocument();
    }
  );

  it('adds and removes the same G# with the individual 2/9 target toggle', () => {
    renderMinorBoxes('F#');
    expect(firstBox().pattern[3]).toEqual([2, 4]);

    const toggle = screen.getByRole('button', { name: /Add 2\/9 targets/ });
    fireEvent.click(toggle);
    expect(firstBox().pattern[3]).toEqual([1, 2, 4]);
    expect(firstBox().targetPositions).toContainEqual([3, 1]);

    fireEvent.click(toggle);
    expect(firstBox().pattern[3]).toEqual([2, 4]);
    expect(firstBox().targetPositions).not.toContainEqual([3, 1]);
  });

  it('includes the open G string as the target immediately before F minor box 1', () => {
    renderMinorBoxes('F');
    fireEvent.click(screen.getByRole('button', { name: /Add 2\/9 targets/ }));

    expect(firstBox().pattern[3]).toEqual([0, 1, 3]);
    expect(firstBox().targetPositions).toContainEqual([3, 0]);
  });

  it('keeps box 2 compact instead of borrowing D a whole step before its B-string pair', () => {
    renderMinorBoxes('F#');
    fireEvent.click(screen.getByRole('button', { name: 'Aeolian' }));

    const box = screen.getAllByTestId('box').find((item) => (
      item.dataset.title === 'F# Minor Pentatonic (Box 2)'
    ))!;
    const pattern: number[][] = JSON.parse(box.dataset.pattern!);
    const markers: FretboardMarker[] = JSON.parse(box.dataset.markers!);
    expect(pattern[4]).toEqual([5, 7]);
    expect(markers.flatMap((marker) => marker.positions)).not.toContainEqual([4, 3]);
  });

  it.each(['Ionian', 'Aeolian'])(
    'shows the D-string F# stretch in the open G/E minor box with %s selected',
    (mode) => {
      renderMinorBoxes('E');
      expect(firstBox().pattern[2]).toEqual([0, 2]);

      fireEvent.click(screen.getByRole('button', { name: mode }));

      const { pattern, targetPositions } = firstBox();
      expect(pattern[2]).toEqual([0, 2, 4]);
      expect(targetPositions).toContainEqual([2, 4]);
      expect(pattern[3]).toEqual([0, 2]);
      for (const box of screen.getAllByTestId('box')) {
        const pattern: number[][] = JSON.parse(box.dataset.pattern!);
        const markers: FretboardMarker[] = JSON.parse(box.dataset.markers!);
        expect(pattern.flat().every((fret) => fret >= 0 && fret <= 24)).toBe(true);
        expect(markers.flatMap((marker) => marker.positions)
          .every(([, fret]) => fret >= 0 && fret <= 24)).toBe(true);
      }
    }
  );
});

describe('pentatonic box arpeggios', () => {
  function button(name: string) {
    return screen.getByRole('button', { name });
  }

  function boxPatterns() {
    return screen.getAllByTestId('box').map((box): number[][] => JSON.parse(box.dataset.pattern!));
  }

  function pitchClassAt(string: number, fret: number) {
    return getNoteAtPosition(string, fret).pitchClass;
  }

  function filterToChord(patterns: number[][][], chord: number[]) {
    return patterns.map((pattern) => pattern.map((frets, string) =>
      frets.filter((fret) => chord.includes(pitchClassAt(string, fret)))
    ));
  }

  it.each([
    { name: 'G major', minor: false, chord: [7, 11, 2] },
    { name: 'E minor', minor: true, chord: [4, 7, 11] },
  ])('filters the five original positions to the $name triad when heptatonic mode is off', ({ minor, chord }) => {
    render(<BoxShapesWithKey initialMinorKey="E" />);
    if (minor) fireEvent.click(button('Minor'));

    const original = boxPatterns();
    const arpeggios = button('Arpeggios');
    expect(original).toHaveLength(5);
    expect(arpeggios).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(arpeggios);

    expect(arpeggios).toHaveAttribute('aria-pressed', 'true');
    expect(boxPatterns()).toEqual(filterToChord(original, chord));

    fireEvent.click(arpeggios);
    expect(boxPatterns()).toEqual(original);
  });

  it('moves the labels and halos to A in Dorian and keeps the A minor arpeggio when root following is off', () => {
    renderMinorBoxes('E');
    fireEvent.click(button('Dorian'));

    const dorianPatterns = boxPatterns();
    const box = screen.getAllByTestId('box')[0];
    expect(box).toHaveAttribute('data-root', '9');
    const rootPositions: [number, number][] = JSON.parse(box.dataset.rootPositions!);
    expect(rootPositions.length).toBeGreaterThan(0);
    expect(new Set(rootPositions.map(([string, fret]) => pitchClassAt(string, fret)))).toEqual(new Set([9]));
    expect(JSON.parse(box.dataset.labels!)[9]).toBe('1');

    fireEvent.click(button('Settings'));
    const rootFollowsMode = screen.getByRole('switch', { name: 'Root follows mode' });
    expect(rootFollowsMode).toHaveAttribute('aria-checked', 'true');
    fireEvent.click(rootFollowsMode);
    expect(box).toHaveAttribute('data-root', '4');
    expect(JSON.parse(box.dataset.labels!)[4]).toBe('1');

    fireEvent.click(button('Arpeggios'));
    expect(box).toHaveAttribute('data-root', '9');
    expect(JSON.parse(box.dataset.labels!)).toMatchObject({ 9: '1', 0: 'b3', 4: '5' });
    const patterns = boxPatterns();
    expect(patterns).toHaveLength(5);
    expect(patterns).toEqual(filterToChord(dorianPatterns, [9, 0, 4]));
    for (const pattern of patterns) {
      const pitchClasses = pattern.flatMap((frets, string) => frets.map((fret) => pitchClassAt(string, fret)));
      expect(new Set(pitchClasses)).toEqual(new Set([9, 0, 4]));
    }
  });

  it('keeps single-note targets and playback ghosts outside the triad off the arpeggio boards', () => {
    renderMinorBoxes('E');
    fireEvent.click(screen.getByRole('button', { name: /Add 2\/9 targets/ }));
    fireEvent.click(button('Progressions'));
    fireEvent.click(button('Play B7'));

    expect(firstBox().targetPositions).toContainEqual([2, 4]);
    expect(JSON.parse(screen.getAllByTestId('box')[0].dataset.ghostNotes!)).not.toHaveLength(0);

    fireEvent.click(button('Arpeggios'));
    fireEvent.click(button('Settings'));
    fireEvent.click(screen.getByText('Show notes from other positions'));

    for (const box of screen.getAllByTestId('box')) {
      const markers: FretboardMarker[] = JSON.parse(box.dataset.markers!);
      const ghosts: FretboardGhostNote[] = JSON.parse(box.dataset.ghostNotes!);
      const otherNotes: FretboardOtherPositionNote[] = JSON.parse(box.dataset.otherPositionNotes!);
      const pattern: number[][] = JSON.parse(box.dataset.pattern!);
      const positions = [
        ...pattern.flatMap((frets, string) => frets.map((fret) => [string, fret])),
        ...markers.flatMap((marker) => marker.positions),
        ...ghosts.map(({ stringIdx, fret }) => [stringIdx, fret]),
        ...otherNotes.map(({ stringIdx, fret }) => [stringIdx, fret]),
      ];
      expect(positions.every(([string, fret]) => [4, 7, 11].includes(pitchClassAt(string, fret)))).toBe(true);
    }
  });
});
