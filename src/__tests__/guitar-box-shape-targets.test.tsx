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
    rootPositions, rootPitchClassOverride, pitchClassLabels, colorPitchClassesOnly,
    activeChordPitchClasses,
  }: {
    title: string;
    pattern: number[][];
    markers: FretboardMarker[];
    ghostNotes?: FretboardGhostNote[];
    otherPositionNotes?: FretboardOtherPositionNote[];
    rootPositions: [number, number][];
    rootPitchClassOverride: number;
    pitchClassLabels: Record<number, string>;
    colorPitchClassesOnly?: readonly number[];
    activeChordPitchClasses?: number[];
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
      data-color-pitch-classes={JSON.stringify(colorPitchClassesOnly)}
      data-active-chord-pitch-classes={JSON.stringify(activeChordPitchClasses)}
    />
  ),
}));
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

describe('pentatonic box arpeggio colors', () => {
  function button(name: string) {
    return screen.getByRole('button', { name });
  }

  function boxPatterns() {
    return screen.getAllByTestId('box').map((box): number[][] => JSON.parse(box.dataset.pattern!));
  }

  function colorPitchClasses() {
    return JSON.parse(screen.getAllByTestId('box')[0].dataset.colorPitchClasses ?? 'null');
  }

  function pitchClassAt(string: number, fret: number) {
    return getNoteAtPosition(string, fret).pitchClass;
  }

  function arpeggioSwitch() {
    return screen.getByRole('switch', { name: /Arpeggio colors only/ });
  }

  it.each([
    { name: 'G major', minor: false, chord: [7, 11, 2] },
    { name: 'E minor', minor: true, chord: [4, 7, 11] },
  ])('colors the $name arpeggio without removing any notes', ({ minor, chord }) => {
    render(<BoxShapesWithKey initialMinorKey="E" />);
    if (minor) fireEvent.click(button('Minor'));

    const original = boxPatterns();
    expect(original).toHaveLength(5);
    expect(screen.queryByRole('button', { name: 'Arpeggios' })).not.toBeInTheDocument();
    fireEvent.click(button('Settings'));

    expect(arpeggioSwitch()).toHaveAttribute('aria-checked', 'false');
    fireEvent.click(arpeggioSwitch());
    expect(arpeggioSwitch()).toHaveAttribute('aria-checked', 'true');
    expect(colorPitchClasses()).toEqual(chord);
    expect(boxPatterns()).toEqual(original);
    expect(screen.getByText('Single-Note Targets')).toBeInTheDocument();

    fireEvent.keyDown(document, { key: "'" });
    expect(arpeggioSwitch()).toHaveAttribute('aria-checked', 'false');
    expect(colorPitchClasses()).toBeNull();
    expect(boxPatterns()).toEqual(original);

    fireEvent.keyDown(document, { key: "'" });
    expect(arpeggioSwitch()).toHaveAttribute('aria-checked', 'true');
    expect(colorPitchClasses()).toEqual(chord);
  });

  it('ignores the apostrophe shortcut while typing or holding the key', () => {
    render(<BoxShapesWithKey initialMinorKey="E" />);
    fireEvent.click(button('Settings'));
    const input = document.createElement('input');
    document.body.appendChild(input);

    fireEvent.keyDown(input, { key: "'" });
    fireEvent.keyDown(document, { key: "'", ctrlKey: true });
    fireEvent.keyDown(document, { key: "'", repeat: true });
    expect(arpeggioSwitch()).toHaveAttribute('aria-checked', 'false');

    input.remove();
  });

  it('uses the selected Dorian arpeggio without changing root-following or labels', () => {
    renderMinorBoxes('E');
    fireEvent.click(button('Dorian'));

    const box = screen.getAllByTestId('box')[0];
    expect(box).toHaveAttribute('data-root', '9');
    fireEvent.click(button('Settings'));
    const rootFollowsMode = screen.getByRole('switch', { name: 'Root follows mode' });
    fireEvent.click(rootFollowsMode);
    expect(box).toHaveAttribute('data-root', '4');
    expect(JSON.parse(box.dataset.labels!)[4]).toBe('1');
    const dorianPatterns = boxPatterns();

    fireEvent.click(arpeggioSwitch());
    expect(box).toHaveAttribute('data-root', '4');
    expect(JSON.parse(box.dataset.labels!)[4]).toBe('1');
    expect(colorPitchClasses()).toEqual([9, 0, 4]);
    expect(boxPatterns()).toEqual(dorianPatterns);
  });

  it('keeps target tones, playback ghosts, and other positions available', () => {
    renderMinorBoxes('E');
    fireEvent.click(screen.getByRole('button', { name: /Add 2\/9 targets/ }));
    fireEvent.click(button('Progressions'));
    fireEvent.click(button('Play B7'));

    const original = boxPatterns();
    expect(firstBox().targetPositions).toContainEqual([2, 4]);
    expect(JSON.parse(screen.getAllByTestId('box')[0].dataset.ghostNotes!)).not.toHaveLength(0);

    fireEvent.click(button('Settings'));
    fireEvent.click(arpeggioSwitch());
    fireEvent.click(screen.getByText('Show notes from other positions'));

    expect(boxPatterns()).toEqual(original);
    expect(colorPitchClasses()).toEqual([4, 7, 11]);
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
      expect(positions.some(([string, fret]) => ![4, 7, 11].includes(pitchClassAt(string, fret)))).toBe(true);
      expect(JSON.parse(box.dataset.activeChordPitchClasses!)).toEqual([11, 3, 6, 9]);
    }
  });

  it.each([
    { parent: 'Harmonic Minor', mode: 'Phrygian Dominant', root: 11, chord: [11, 3, 6] },
    { parent: 'Melodic Minor', mode: 'Lydian Dominant', root: 9, chord: [9, 1, 4] },
  ])('switches $mode to the paired major tonic and back with Root follows mode', ({ parent, mode, root, chord }) => {
    renderMinorBoxes('E');
    fireEvent.click(button(`${parent} Raised-seventh skeleton`));
    fireEvent.click(button(mode));
    const original = boxPatterns();

    fireEvent.click(button('Settings'));
    fireEvent.click(arpeggioSwitch());
    const followRoot = screen.getByRole('switch', { name: 'Root follows mode' });
    fireEvent.click(followRoot);

    expect(screen.getByRole('heading', { name: `G ${mode} - 5 Box Shapes` })).toBeInTheDocument();
    expect(button(mode)).toHaveAttribute('aria-pressed', 'true');
    for (const box of screen.getAllByTestId('box')) {
      expect(box.dataset.root).toBe('7');
      const labels = JSON.parse(box.dataset.labels!);
      expect(labels[7]).toBe('1');
      expect(labels[11]).toBe('3');
      expect(labels[5]).toBe('♭7');
    }
    expect(colorPitchClasses()).toEqual([7, 11, 2]);
    expect(boxPatterns()).not.toEqual(original);

    fireEvent.click(followRoot);
    expect(colorPitchClasses()).toEqual(chord);
    expect(boxPatterns()).toEqual(original);
    for (const box of screen.getAllByTestId('box')) {
      expect(box.dataset.root).toBe(String(root));
      expect(JSON.parse(box.dataset.labels!)[root]).toBe('1');
    }
  });

  it('uses the major third and altered fifth for the Altered mode', () => {
    renderMinorBoxes('A');
    fireEvent.click(button('Melodic Minor Raised-seventh skeleton'));
    fireEvent.click(button('Altered'));

    fireEvent.click(button('Settings'));
    fireEvent.click(arpeggioSwitch());

    expect(colorPitchClasses()).toEqual([8, 0, 2]);
  });
});
