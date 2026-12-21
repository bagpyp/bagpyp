import '@testing-library/jest-dom';
import { useState } from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import BoxShapes from '@/components/BoxShapes';
import GuitarWorkbench from '@/components/GuitarWorkbench';
import { generateBoxShapePatterns, getDisplayOrderedBoxPatterns, getPitchClass, type BoxScaleFamily } from '@/lib/guitar/box-shapes';
import { getChordPitchClassesFromSymbol, parseChordSequence } from '@/lib/guitar/chord-symbols';
import { getMinorMode, MINOR_MODE_NAMES } from '@/lib/guitar/minor-modes';
import type { FretboardMarker, FretboardShapeOverlay } from '@/components/ScalePatternFretboard';

jest.mock('@/components/CircleOfFifthsSelector', () => ({
  __esModule: true,
  default: ({ onSelectKey, onSettingsToggle }: { onSelectKey: (key: string) => void; onSettingsToggle: () => void }) => <>
    <button onClick={() => onSelectKey('F#')}>Choose F#</button>
    <button onClick={onSettingsToggle}>Settings</button>
  </>,
}));
jest.mock('@/components/ScalePatternFretboard', () => ({
  __esModule: true,
  default: ({ pattern, markers, rootPitchClassOverride, pitchClassLabels, shapeOverlays, otherPositionNotes }: {
    pattern: number[][]; markers: FretboardMarker[]; rootPitchClassOverride: number;
    pitchClassLabels: Record<number, string>; shapeOverlays: FretboardShapeOverlay[];
    otherPositionNotes: { stringIdx: number; fret: number }[];
  }) => <div data-testid="box" data-pattern={JSON.stringify(pattern)} data-markers={JSON.stringify(markers)}
    data-root={rootPitchClassOverride} data-labels={JSON.stringify(pitchClassLabels)}
    data-overlays={JSON.stringify(shapeOverlays)} data-others={JSON.stringify(otherPositionNotes)} />,
}));
jest.mock('@/components/ChordProgressionsPanel', () => ({
  __esModule: true,
  default: ({ progressions, selectionLabel }: {
    progressions: { chordNames: string }[]; selectionLabel: string;
  }) => <div data-testid="progressions" data-tonic={selectionLabel.split(' ')[0]} data-selection={selectionLabel}
    data-loops={JSON.stringify(progressions.map(loop => loop.chordNames))}>{progressions[0]?.chordNames}</div>,
}));

function Workbench({ initialFamily = 'pentatonic', initialKey = 'C' }: { initialFamily?: BoxScaleFamily; initialKey?: string }) {
  const [key, setKey] = useState(initialKey);
  const [family, setFamily] = useState(initialFamily);
  return <BoxShapes selectedMajorKey={key} onSelectedMajorKeyChange={setKey} scaleFamily={family} onScaleFamilyChange={setFamily} />;
}

function selectPinchParent(name: string) {
  fireEvent.click(screen.getByRole('button', { name: 'Minor variants' }));
  fireEvent.click(screen.getByRole('button', { name }));
}

function expectScale(intervals: number[], root = 9) {
  const tuning = [4, 9, 2, 7, 11, 4];
  const boxes = screen.getAllByTestId('box');
  expect(boxes).toHaveLength(5);
  boxes.forEach((box) => {
    expect(Number(box.dataset.root)).toBe(root);
    const pattern: number[][] = JSON.parse(box.dataset.pattern!);
    const actualIntervals = [...new Set(pattern.flatMap((frets, stringIndex) => frets.map((fret) =>
      (tuning[stringIndex] + fret - root + 24) % 12)))].sort((a, b) => a - b);
    expect(actualIntervals).toEqual(intervals);
    expect(pattern[0]).toEqual(pattern[5]);
  });
}

it('offers Relative and Parallel directly and restores the selection from a shared URL', () => {
  const url = '/projects/guitar/boxes/pentatonic?key=A&center=minor&parent=harmonic-minor&mode=phrygian-dominant&root-follows-mode=0';
  window.history.replaceState(null, '', url);
  try {
    render(<GuitarWorkbench initialSection="boxes" boxFamily="pentatonic" syncBoxUrl routeUrl={url} />);
    const relative = screen.getByRole('button', { name: 'Relative' });
    const parallel = screen.getByRole('button', { name: 'Parallel' });
    expect(screen.getByRole('group', { name: 'Mode relationship' })).toContainElement(relative);
    expect(parallel).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('heading', { name: 'C Phrygian Dominant - 5 Box Shapes' })).toBeInTheDocument();
    fireEvent.click(relative);
    expect(relative).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('heading', { name: 'G Phrygian Dominant - 5 Box Shapes' })).toBeInTheDocument();
    expect(window.location.search).toContain('root-follows-mode=1');
    fireEvent.click(parallel);
    expect(parallel).toHaveAttribute('aria-pressed', 'true');
    expect(window.location.search).not.toContain('root-follows-mode');
    expect(screen.getByRole('heading', { name: 'C Phrygian Dominant - 5 Box Shapes' })).toBeInTheDocument();
  } finally {
    window.history.replaceState(null, '', '/');
  }
});

it('underlines each parent-degree numeral with its modal tonic color across both pentatonic families', () => {
  render(<Workbench initialKey="G" />);
  fireEvent.click(screen.getByRole('button', { name: 'Relative' }));
  const button = (name: string) => screen.getByRole('button', { name });
  const accent = (mode: string, numeral: string, color: string) =>
    expect(within(button(mode)).getByText(numeral)).toHaveStyle({ '--tonic-color': color });

  accent('Ionian', 'I', '#f97316');
  accent('Dorian', 'ii', '#84cc16');
  accent('Lydian', 'IV', '#ef4444');
  accent('Locrian', 'vii°', '#3b82f6');
  fireEvent.click(button('Parallel'));
  accent('Lydian', 'IV', '#f97316');
  accent('Locrian', 'vii°', '#f97316');
  fireEvent.click(button('Minor variants'));
  accent('Harmonic Minor', 'i', '#f97316');
  accent('Lydian Augmented', 'III+', '#f97316');
  fireEvent.click(button('Lydian Augmented'));
  expect(screen.getAllByTestId('box')[0]).toHaveAttribute('data-root', '7');
  fireEvent.click(button('Relative'));
  accent('Lydian Augmented', 'III+', '#ec4899');
});

it('accentuates exactly the modes with a perfect fifth and keeps every mode selectable', () => {
  render(<Workbench />);
  fireEvent.click(screen.getByRole('button', { name: 'Relative' }));
  const stable = ['Ionian', 'Dorian', 'Phrygian', 'Lydian', 'Mixolydian', 'Aeolian',
    'Harmonic Minor', 'Dorian ♯4', 'Phrygian Dominant', 'Lydian ♯2',
    'Melodic Minor', 'Dorian ♭2', 'Lydian Dominant', 'Mixolydian ♭6'];
  const assertMode = (name: string) => {
    const button = screen.getByRole('button', { name });
    expect(button).toBeEnabled();
    if (stable.includes(name)) {
      expect(button).toHaveClass('perfectFifth');
      expect(button).toHaveAccessibleDescription('Outlined modes contain a perfect fifth (1–5).');
    } else {
      expect(button).not.toHaveClass('perfectFifth');
    }
    fireEvent.click(button);
    expect(button).toHaveAttribute('aria-pressed', 'true');
  };
  [...stable.slice(0, 6), 'Locrian'].forEach(assertMode);
  fireEvent.click(screen.getByRole('button', { name: 'Minor variants' }));
  Object.values(MINOR_MODE_NAMES).flat().forEach(assertMode);
  fireEvent.click(screen.getByRole('button', { name: 'Parallel' }));
  for (const name of Object.values(MINOR_MODE_NAMES).flat()) {
    expect(screen.getByRole('button', { name })).toBeEnabled();
    expect(screen.getByRole('button', { name }).classList.contains('perfectFifth')).toBe(stable.includes(name));
  }
});

it.each([false, true])('switches between C minor and C major with m/M, with root following %s', (rootFollowsMode) => {
  const url = `/projects/guitar/boxes/pentatonic?key=C&center=minor&mode=aeolian&arpeggio-colors=1&root-follows-mode=${Number(rootFollowsMode)}`;
  window.history.replaceState(null, '', url);
  try {
    render(<GuitarWorkbench initialSection="boxes" boxFamily="pentatonic" syncBoxUrl routeUrl={url} />);
    expectScale([0, 2, 3, 5, 7, 8, 10], 0);

    fireEvent.keyDown(document, { key: 'M', shiftKey: true });
    expectScale([0, 2, 4, 5, 7, 9, 11], 0);
    expect(screen.getByRole('button', { name: 'Ionian' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('heading', { name: 'C Ionian - 5 Box Shapes' })).toBeInTheDocument();
    expect(window.location.search).toContain('key=C&mode=ionian');
    expect(new URLSearchParams(window.location.search).has('center')).toBe(false); // Major is the URL default.
    expect(window.location.search).toContain('arpeggio-colors=1');

    // Selecting the current mode again must leave it selected.
    fireEvent.keyDown(document, { key: 'M' });
    expectScale([0, 2, 4, 5, 7, 9, 11], 0);
    fireEvent.keyDown(document, { key: 'm' });
    expectScale([0, 2, 3, 5, 7, 8, 10], 0);
    expect(screen.getByRole('button', { name: 'Aeolian' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('heading', { name: 'C Aeolian - 5 Box Shapes' })).toBeInTheDocument();
    expect(window.location.search).toContain('key=C&center=minor&mode=aeolian');

    fireEvent.keyDown(document, { key: 'M', ctrlKey: true });
    fireEvent.keyDown(document, { key: 'M', metaKey: true });
    fireEvent.keyDown(document, { key: 'M', altKey: true });
    const input = document.createElement('input');
    document.body.append(input);
    fireEvent.keyDown(input, { key: 'M' });
    input.remove();
    expect(window.location.search).toContain('key=C&center=minor&mode=aeolian');

    fireEvent.keyDown(document, { key: 'M', ctrlKey: true, shiftKey: true });
    expect(new URLSearchParams(window.location.search).get('key')).toBe('Eb');
    expect(new URLSearchParams(window.location.search).has('center')).toBe(false);
  } finally {
    window.history.replaceState(null, '', '/');
  }
});

it.each([false, true])('selects diatonic modes with 0–7 without toggling them off, with root following %s', (rootFollowsMode) => {
  const url = `/projects/guitar/boxes/pentatonic?key=C&root-follows-mode=${Number(rootFollowsMode)}`;
  window.history.replaceState(null, '', url);
  try {
    render(<GuitarWorkbench initialSection="boxes" boxFamily="pentatonic" syncBoxUrl routeUrl={url} />);
    const modes = ['Ionian', 'Dorian', 'Phrygian', 'Lydian', 'Mixolydian', 'Aeolian', 'Locrian'];
    for (const [index, mode] of modes.entries()) {
      const key = String(index + 1);
      fireEvent.keyDown(document, { key });
      const modeButton = screen.getByRole('button', { name: mode, pressed: true });
      expect(modeButton).toHaveAttribute('aria-keyshortcuts', key);
      const search = new URLSearchParams(window.location.search);
      expect(search.get('mode')).toBe(mode.toLowerCase());
      expect(search.get('key')).toBe(rootFollowsMode && [1, 2, 5, 6].includes(index) ? 'A' : 'C');
      const boxes = screen.getAllByTestId('box').map(box => box.outerHTML);

      fireEvent.keyDown(document, { key });
      fireEvent.keyDown(document, { key, repeat: true });
      expect(modeButton).toHaveAttribute('aria-pressed', 'true');
      expect(screen.getAllByTestId('box').map(box => box.outerHTML)).toEqual(boxes);

      fireEvent.keyDown(document, { key: '0' });
      expect(screen.getByRole('button', { name: / (major|minor) pentatonic$/, pressed: true })).toBeInTheDocument();
      expect(new URLSearchParams(window.location.search).has('mode')).toBe(false);
      // Keyboard selection uses the same pitches, root, and labels as the mode button.
      fireEvent.click(screen.getByRole('button', { name: mode }));
      expect(screen.getAllByTestId('box').map(box => box.outerHTML)).toEqual(boxes);
    }
  } finally {
    window.history.replaceState(null, '', '/');
  }
});

it.each([
  { rootFollowsMode: false, mode: 'off' },
  { rootFollowsMode: true, mode: 'off' },
  { rootFollowsMode: false, mode: 'dorian' },
  { rootFollowsMode: true, mode: 'dorian' },
])('uses Ctrl+M/Ctrl+Shift+M for G major/E minor while keeping $mode, root following $rootFollowsMode', ({ rootFollowsMode, mode }) => {
  const url = `/projects/guitar/boxes/pentatonic?key=G&mode=${mode}&root-follows-mode=${Number(rootFollowsMode)}`;
  window.history.replaceState(null, '', url);
  try {
    render(<GuitarWorkbench initialSection="boxes" boxFamily="pentatonic" syncBoxUrl routeUrl={url} />);
    if (mode === 'off') {
      fireEvent.keyDown(document, { key: '0' });
      expectScale([0, 2, 4, 7, 9], 7);
    }
    const originalPatterns = screen.getAllByTestId('box').map(box => box.dataset.pattern);
    const assertSelection = (key: string, center: string) => {
      const search = new URLSearchParams(window.location.search);
      expect(search.get('key') ?? 'G').toBe(key);
      expect(search.get('center') ?? 'major').toBe(center);
      expect(search.get('mode') ?? 'off').toBe(mode);
      expect(screen.getByRole('button', { name: mode === 'off' ? `${key} ${center} pentatonic` : 'Dorian', pressed: true })).toBeInTheDocument();
      expect(screen.getAllByTestId('box').map(box => box.dataset.pattern)).toEqual(originalPatterns);
    };

    expect(fireEvent.keyDown(document, { key: 'm', ctrlKey: true })).toBe(false);
    assertSelection('E', 'minor');
    if (mode === 'off') expectScale([0, 3, 5, 7, 10], 4);
    fireEvent.keyDown(document, { key: 'm', ctrlKey: true, repeat: true });
    assertSelection('E', 'minor');

    expect(fireEvent.keyDown(document, { key: 'M', ctrlKey: true, shiftKey: true })).toBe(false);
    assertSelection('G', 'major');
    if (mode === 'off') expectScale([0, 2, 4, 7, 9], 7);
    fireEvent.keyDown(document, { key: 'M', ctrlKey: true, shiftKey: true, repeat: true });
    assertSelection('G', 'major');
  } finally {
    window.history.replaceState(null, '', '/');
  }
});

it('ignores Ctrl+M shortcuts in editors, with other command modifiers, and outside the pentatonic tonal-center controls', () => {
  const { unmount } = render(<Workbench initialKey="G" />);
  for (const shiftKey of [false, true]) {
    const shortcut = { key: shiftKey ? 'M' : 'm', ctrlKey: true, shiftKey };
    for (const modifier of ['metaKey', 'altKey']) fireEvent.keyDown(document, { ...shortcut, [modifier]: true });
    for (const tag of ['input', 'textarea', 'select', 'div']) {
      const editor = document.createElement(tag);
      if (tag === 'div') Object.defineProperty(editor, 'isContentEditable', { value: true });
      document.body.append(editor);
      try {
        fireEvent.keyDown(editor, shortcut);
      } finally {
        editor.remove();
      }
    }
  }
  expectScale([0, 2, 4, 7, 9], 7);
  expect(screen.queryByRole('button', { name: /^(Major|Minor)$/ })).not.toBeInTheDocument();
  unmount();

  render(<Workbench initialFamily="major" initialKey="G" />);
  const boxes = screen.getAllByTestId('box').map(box => box.outerHTML);
  fireEvent.keyDown(document, { key: 'm', ctrlKey: true });
  fireEvent.keyDown(document, { key: 'M', ctrlKey: true, shiftKey: true });
  expect(screen.getAllByTestId('box').map(box => box.outerHTML)).toEqual(boxes);
});

it('ignores mode shortcuts while typing or using command modifiers in either box family', () => {
  const { unmount } = render(<Workbench />);
  fireEvent.keyDown(document, { key: '2' });
  for (const key of ['0', '1', '3', '4', '5', '6', '7']) {
    for (const modifier of ['ctrlKey', 'metaKey', 'altKey']) {
      fireEvent.keyDown(document, { key, [modifier]: true });
    }
    for (const tag of ['input', 'textarea', 'select', 'div']) {
      const editor = document.createElement(tag);
      if (tag === 'div') Object.defineProperty(editor, 'isContentEditable', { value: true });
      document.body.append(editor);
      try {
        fireEvent.keyDown(editor, { key });
      } finally {
        editor.remove();
      }
    }
  }
  expect(screen.getByRole('button', { name: 'Dorian', pressed: true })).toBeInTheDocument();
  unmount();

  render(<Workbench initialFamily="major" />);
  const boxes = screen.getAllByTestId('box').map(box => box.outerHTML);
  for (const key of ['0', '1', '2', '3', '4', '5', '6', '7']) {
    for (const modifier of ['ctrlKey', 'metaKey', 'altKey']) {
      fireEvent.keyDown(document, { key, [modifier]: true });
    }
  }
  expect(screen.getAllByTestId('box').map(box => box.outerHTML)).toEqual(boxes);
  fireEvent.keyDown(document, { key: '2' });
  expect(screen.getByRole('button', { name: 'Dorian', pressed: true })).toBeInTheDocument();
});

it('keeps the open C-position Locrian targets above the nut', () => {
  const url = '/projects/guitar/boxes/pentatonic?key=C&center=minor&mode=locrian&root-follows-mode=0';
  window.history.replaceState(null, '', url);
  try {
    render(<GuitarWorkbench initialSection="boxes" boxFamily="pentatonic" syncBoxUrl routeUrl={url} />);
    const firstBox = screen.getAllByTestId('box')[0];
    const pattern: number[][] = JSON.parse(firstBox.dataset.pattern!);
    const markers: FretboardMarker[] = JSON.parse(firstBox.dataset.markers!);
    expectScale([0, 1, 3, 5, 6, 8, 10], 0);
    expect(pattern[3]).not.toContain(0); // Open G would be a natural fifth.
    const tuning = [4, 9, 2, 7, 11, 4];
    const targets = markers.flatMap(marker => marker.positions.map(([s, f]) => (tuning[s] + f) % 12));
    expect(new Set(targets)).toEqual(new Set([0, 6]));
    screen.getAllByTestId('box').forEach(box => {
      const frets: number[][] = JSON.parse(box.dataset.pattern!);
      expect(frets.flat().every(fret => fret >= 0 && fret <= 24)).toBe(true);
    });
  } finally {
    window.history.replaceState(null, '', '/');
  }
});

it('collapses the whole box controls panel and restores the current selection', () => {
  render(<Workbench />);
  selectPinchParent('Melodic Minor');
  fireEvent.click(screen.getByRole('button', { name: 'Dorian ♭2' }));
  fireEvent.click(screen.getByRole('button', { name: 'Hide box controls' }));
  expect(screen.queryByRole('button', { name: 'Dorian ♭2' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Chord Progressions' })).toBeNull();
  expect(screen.getAllByTestId('box')).toHaveLength(5);
  fireEvent.click(screen.getByRole('button', { name: 'Show box controls' }));
  expect(screen.getByRole('button', { name: 'Dorian ♭2' })).toHaveAttribute('aria-pressed', 'true');
});

it('changes from the relative pentatonic pair to three parallel minor scales', () => {
  render(<Workbench />);
  fireEvent.click(screen.getByRole('button', { name: 'Relative' }));
  // Hidden pentatonic target and mode choices must not leak into the new scales.
  fireEvent.click(screen.getByRole('button', { name: 'Dorian' }));
  selectPinchParent('Harmonic Minor');
  expect(screen.getByRole('button', { name: /^Harmonic Minor$/ })).toHaveAttribute('aria-pressed', 'true');
  expect(screen.getByRole('heading', { name: 'A Harmonic Minor - 5 Box Shapes' })).toBeInTheDocument();
  expectScale([0, 2, 3, 5, 7, 8, 11]);
  expect(screen.queryByRole('button', { name: 'Play skeleton only' })).not.toBeInTheDocument();
  expect(screen.getByText('Heptatonic Modes')).toBeInTheDocument();
  expect(screen.getAllByTestId('box').every((box) => {
    const markers: FretboardMarker[] = JSON.parse(box.dataset.markers!);
    return markers.some((marker) => marker.stroke === '#fbbf24' && marker.positions.length > 0);
  })).toBe(true);

  fireEvent.click(screen.getByRole('button', { name: 'Off' }));
  expectScale([0, 3, 5, 7, 11]);
  selectPinchParent('Melodic Minor');
  expect(screen.getByRole('button', { name: /^Melodic Minor$/ })).toHaveAttribute('aria-pressed', 'true');
  expectScale([0, 2, 3, 5, 7, 9, 11]);
  fireEvent.click(screen.getByRole('button', { name: 'Ordinary pentatonic' }));
  fireEvent.click(screen.getByRole('button', { name: 'Aeolian' }));
  expectScale([0, 2, 3, 5, 7, 8, 10]);
  fireEvent.click(screen.getByRole('button', { name: 'A minor pentatonic' }));
  expect(screen.getByRole('heading', { name: 'A Minor Pentatonic - 5 Box Shapes' })).toBeInTheDocument();
});

it.each([
  { family: 'Melodic Minor', aString: [0, 2, 4] },
  { family: 'Harmonic Minor', aString: [0, 2, 3] },
])('completes open E $family position 1 at the fourth fret', ({ family, aString }) => {
  render(<Workbench initialKey="G" />);
  fireEvent.click(screen.getByRole('button', { name: 'Relative' }));
  selectPinchParent(family);
  const firstBox = () => screen.getAllByTestId('box')[0].dataset;
  const { pattern, markers, overlays } = firstBox();
  const frets: number[][] = JSON.parse(pattern!);
  const targets: FretboardMarker[] = JSON.parse(markers!);
  const positions = targets.filter(marker => marker.variant === 'vibe').flatMap(marker => marker.positions);
  expect(frets[1]).toEqual(aString);
  expect(frets[2]).toEqual([1, 2, 4]); // D♯, E, F♯
  expect(positions).toContainEqual([1, aString[2]]);
  expect(positions).toContainEqual([2, 4]);

  fireEvent.click(screen.getByRole('button', { name: 'Off' }));
  expect(JSON.parse(firstBox().pattern!).slice(1, 3)).toEqual([[0, 2], [1, 2]]);
  expect(firstBox().overlays).toEqual(overlays);
});

it('keeps the open A harmonic minor box playable without sixth connectors', () => {
  render(<Workbench />);
  fireEvent.click(screen.getByRole('button', { name: 'Relative' }));
  selectPinchParent('Harmonic Minor');
  fireEvent.click(screen.getByRole('button', { name: 'Off' }));
  const skeletonOverlays = screen.getAllByTestId('box').map((box) => box.dataset.overlays);
  selectPinchParent('Harmonic Minor');

  const boxes = screen.getAllByTestId('box');
  const openBox = boxes.find((box) => {
    const overlays: FretboardShapeOverlay[] = JSON.parse(box.dataset.overlays!);
    return overlays.some(({ id, points }) => id === 'stack' && points.some(([string, fret]) => string === 3 && fret === 1));
  });
  expect(openBox).toBeDefined();
  const pattern: number[][] = JSON.parse(openBox!.dataset.pattern!);
  expect(pattern[3]).toEqual([1, 2]); // G string: G♯ and A
  expect(pattern[2]).toContain(3); // D string: F below the open box's G♯
  expectScale([0, 2, 3, 5, 7, 8, 11]);
  expect(boxes.map((box) => box.dataset.overlays)).toEqual(skeletonOverlays);
});

it('moves the open A melodic minor box 4 sixth onto the D string when it falls below the nut', () => {
  const url = '/projects/guitar/boxes/pentatonic?key=A&center=minor&parent=melodic-minor&mode=melodic-minor&panels=progressions%2Cchord-notes&practice-columns=2&labels=0&root-follows-mode=0';
  window.history.replaceState(null, '', url);
  try {
    render(<GuitarWorkbench initialSection="boxes" boxFamily="pentatonic" syncBoxUrl routeUrl={url} />);
    const box = screen.getAllByTestId('box')[0];
    const pattern: number[][] = JSON.parse(box.dataset.pattern!);
    const markers: FretboardMarker[] = JSON.parse(box.dataset.markers!);
    expect(pattern[3]).toEqual([1, 2]); // G♯, A
    expect(pattern[2]).toEqual([0, 2, 4]); // D, E, F♯
    expect(JSON.parse(box.dataset.labels!)[6]).toBe('F#');
    expect(markers.filter(marker => marker.variant === 'vibe').flatMap(marker => marker.positions))
      .toContainEqual([2, 4]);
    const overlays = box.dataset.overlays;
    fireEvent.click(screen.getByRole('button', { name: 'Off' }));
    expect(JSON.parse(box.dataset.pattern!)[2]).toEqual([0, 2]);
    fireEvent.click(screen.getByRole('button', { name: /Add 6 targets/ }));
    expect(JSON.parse(box.dataset.pattern!)[2]).toEqual([0, 2, 4]);
    expect(box.dataset.overlays).toBe(overlays);
  } finally {
    window.history.replaceState(null, '', '/');
  }
});

it('places the A melodic sixth before the blue stack seventh without adding connector lines', () => {
  render(<Workbench />);
  fireEvent.click(screen.getByRole('button', { name: 'Relative' }));
  selectPinchParent('Melodic Minor');
  fireEvent.click(screen.getByRole('button', { name: 'Off' }));
  const skeletonOverlays = screen.getAllByTestId('box').map((box) => box.dataset.overlays);
  selectPinchParent('Melodic Minor');

  const boxes = screen.getAllByTestId('box');
  const picturedBox = boxes.find((box) => {
    const overlays: FretboardShapeOverlay[] = JSON.parse(box.dataset.overlays!);
    return overlays.some(({ id, points }) => id === 'stack' && points.some(([string, fret]) => string === 2 && fret === 6));
  });
  expect(picturedBox).toBeDefined();
  const pattern: number[][] = JSON.parse(picturedBox!.dataset.pattern!);
  expect(pattern[2]).toEqual(expect.arrayContaining([4, 6])); // D string: F♯ before G♯
  expect(pattern[1]).not.toContain(9); // Remove the extra F♯ after the blue stack E
  expect(pattern[4]).toContain(7); // Keep the F♯ inside the red rectangle
  expect(boxes.map((box) => box.dataset.overlays)).toEqual(skeletonOverlays);
});

it.each(['harmonic-minor', 'melodic-minor'] as const)(
  'shows all seven notes in every %s heptatonic mode', (family) => {
    render(<Workbench initialKey="C" />);
    fireEvent.click(screen.getByRole('button', { name: 'Relative' }));
    fireEvent.click(screen.getByRole('button', { name: 'Minor variants' }));

    MINOR_MODE_NAMES[family].forEach((name, index) => {
      fireEvent.click(screen.getByRole('button', { name: new RegExp(`^${name}$`) }));
      const mode = getMinorMode(family, 'A', index);
      expectScale([...mode.intervals].sort((a, b) => a - b), mode.rootPitchClass);
      expect(screen.queryByRole('button', { name: 'Play skeleton only' })).not.toBeInTheDocument();
    });
  }
);

it('enters harmonic minor from a major center and returns to the skeleton with Off', () => {
  render(<Workbench initialKey="C" />);
  fireEvent.click(screen.getByRole('button', { name: 'Relative' }));
  selectPinchParent('Harmonic Minor');
  expect(screen.getByRole('heading', { name: 'A Harmonic Minor - 5 Box Shapes' })).toBeInTheDocument();
  expectScale([0, 2, 3, 5, 7, 8, 11]);
  expect(screen.getByRole('button', { name: 'Minor variants', pressed: true })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Melodic Minor', pressed: false })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Off' }));
  expect(screen.getByRole('button', { name: 'Off' })).toHaveAttribute('aria-pressed', 'true');
  expectScale([0, 3, 5, 7, 11]);
  expect(screen.getByText('Single-Note Targets')).toBeInTheDocument();
  expect(screen.getAllByTestId('box').every((box) => {
    const markers: FretboardMarker[] = JSON.parse(box.dataset.markers!);
    return markers.some((marker) => marker.stroke === '#fbbf24' && marker.positions.length > 0);
  })).toBe(true);
});

it('keeps melodic minor geometry fixed while rotating through its modes', () => {
  render(<Workbench initialFamily="melodic-minor" initialKey="A" />);
  expectScale([0, 2, 3, 5, 7, 9, 11]);
  const baseGeometry = () => screen.getAllByTestId('box').map((box) => box.dataset.overlays);
  const originalOverlays = baseGeometry();
  fireEvent.click(screen.getByRole('button', { name: 'Target tones' }));
  expectScale([0, 3, 5, 7, 11]);
  expect(baseGeometry()).toEqual(originalOverlays);
  fireEvent.click(screen.getByRole('button', { name: 'Pentatonic' }));
  fireEvent.click(screen.getByRole('button', { name: 'Relative' }));
  selectPinchParent('Melodic Minor');
  fireEvent.click(screen.getByRole('button', { name: 'Lydian Dominant' }));
  expect(screen.getByRole('heading', { name: 'D Lydian Dominant - 5 Box Shapes' })).toBeInTheDocument();
  expectScale([0, 2, 4, 6, 7, 9, 10], 2);
  fireEvent.click(screen.getByRole('button', { name: 'Off' }));
  expectScale([0, 3, 5, 7, 11]);
  expect(baseGeometry()).toEqual(originalOverlays);
  fireEvent.click(screen.getByRole('button', { name: 'Lydian Dominant' }));
  expectScale([0, 2, 4, 6, 7, 9, 10], 2);
});

it('shows Phrygian Dominant over the same harmonic-minor skeleton', () => {
  render(<Workbench initialKey="C" />);
  fireEvent.click(screen.getByRole('button', { name: 'Relative' }));
  selectPinchParent('Harmonic Minor');
  fireEvent.click(screen.getByRole('button', { name: 'Off' }));
  const positions = screen.getAllByTestId('box').map((box) => box.dataset.pattern);
  const overlays = screen.getAllByTestId('box').map((box) => box.dataset.overlays);
  fireEvent.click(screen.getByRole('button', { name: 'Phrygian Dominant' }));
  expect(screen.getByRole('heading', { name: 'E Phrygian Dominant - 5 Box Shapes' })).toBeInTheDocument();
  expect(screen.getByText('A Harmonic Minor → E Phrygian Dominant')).toBeInTheDocument();
  expect(screen.getByText(/Parent skeleton 1 · ♭3 · 4 · 5 · 7/)).toBeInTheDocument();
  expectScale([0, 1, 4, 5, 7, 8, 10], 4);
  fireEvent.click(screen.getByRole('button', { name: 'Off' }));
  expect(screen.getAllByTestId('box').map((box) => box.dataset.pattern)).toEqual(positions);
  expect(screen.getAllByTestId('box').map((box) => box.dataset.overlays)).toEqual(overlays);
  expect(screen.getAllByTestId('box').every((box) => Number(box.dataset.root) === 9)).toBe(true);
});

it('selects minor tonics directly and spells the leading tone correctly', () => {
  render(<Workbench initialFamily="harmonic-minor" initialKey="A" />);
  fireEvent.click(screen.getByRole('button', { name: 'Choose F#' }));
  expectScale([0, 2, 3, 5, 7, 8, 11], 6);
  expect(screen.getByRole('heading', { name: 'F# Harmonic Minor - 5 Box Shapes' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
  fireEvent.click(screen.getByText('Show interval labels'));
  const labels = JSON.parse(screen.getAllByTestId('box')[0].dataset.labels!);
  expect(labels[5]).toBe('E#');
});

it('keeps other-position notes inside the selected skeleton when targets are hidden', () => {
  render(<Workbench initialFamily="harmonic-minor" initialKey="A" />);
  fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
  fireEvent.click(screen.getByText('Show notes from other positions'));
  fireEvent.click(screen.getByRole('button', { name: 'Target tones' }));
  const tuning = [4, 9, 2, 7, 11, 4];
  screen.getAllByTestId('box').forEach((box) => {
    const others: { stringIdx: number; fret: number }[] = JSON.parse(box.dataset.others!);
    expect(others.length).toBeGreaterThan(0);
    others.forEach(({ stringIdx, fret }) => expect([0, 3, 5, 7, 11]).toContain((tuning[stringIdx] + fret - 9 + 24) % 12));
  });
});

it('restores the key, parent, and full mode from a shareable URL', () => {
  window.history.replaceState(null, '', '/projects/guitar/boxes/pentatonic');
  const first = render(<GuitarWorkbench initialSection="boxes" boxFamily="pentatonic"
    syncBoxUrl routeUrl="/projects/guitar/boxes/pentatonic" />);
  fireEvent.click(screen.getByRole('button', { name: 'Relative' }));
  selectPinchParent('Harmonic Minor');
  expect(window.location.search).toContain('parent=harmonic-minor');
  expect(window.location.search).toContain('mode=harmonic-minor');
  fireEvent.click(screen.getByRole('button', { name: 'Off' }));
  expect(window.location.search).toContain('mode=off');
  expect(window.location.search).not.toContain('tones=skeleton');
  fireEvent.click(screen.getByRole('button', { name: 'Phrygian Dominant' }));
  fireEvent.click(screen.getByRole('button', { name: 'Choose F#' }));
  expect(window.location.search).toContain('key=F%23');
  expect(window.location.search).toContain('mode=phrygian-dominant');
  expect(window.location.search).not.toContain('tones=skeleton');
  first.unmount();

  render(<GuitarWorkbench initialSection="boxes" boxFamily="pentatonic"
    syncBoxUrl routeUrl="/projects/guitar/boxes/pentatonic" />);
  expect(screen.getByRole('heading', { name: 'C# Phrygian Dominant - 5 Box Shapes' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Phrygian Dominant' })).toHaveAttribute('aria-pressed', 'true');
  expectScale([0, 1, 4, 5, 7, 8, 10], 1);
  window.history.replaceState(null, '', '/');
});

it.each([
  { family: 'harmonic-minor', button: 'Harmonic Minor', parents: ['G', 'F', 'E', 'D', 'C', 'B', 'Ab'] },
  { family: 'melodic-minor', button: 'Melodic Minor', parents: ['G', 'F', 'E', 'D', 'C', 'Bb', 'Ab'] },
] as const)('holds G through every parallel $family mode and moves its boxes to the matching parent', ({ family, button, parents }) => {
  render(<Workbench initialKey="G" />);
  fireEvent.click(screen.getByRole('button', { name: 'Parallel' }));
  selectPinchParent(button);
  fireEvent.click(screen.getByRole('button', { name: 'Chord Progressions' }));
  MINOR_MODE_NAMES[family].forEach((name, index) => {
    fireEvent.click(screen.getByRole('button', { name }));
    const root = 'G';
    expect(screen.getByRole('heading', { name: `${root} ${name} - 5 Box Shapes` })).toBeInTheDocument();
    expectScale(getMinorMode(family, 'G', index).intervals, 7);
    const expected = getDisplayOrderedBoxPatterns(generateBoxShapePatterns(parents[index], family), family);
    expect(screen.getAllByTestId('box').map(box => JSON.parse(box.dataset.pattern!)))
      .toEqual(expected.map(box => box.pattern));
    const panel = screen.getByTestId('progressions');
    expect(panel).toHaveAttribute('data-tonic', root);
    expect(panel.textContent).toMatch(new RegExp(`^${root}`));
  });
  fireEvent.click(screen.getByRole('button', { name: 'Off' }));
  expectScale([0, 3, 5, 7, 11], 7);
});

it('holds the chosen tonic for both circle clicks and keyboard shortcuts', () => {
  render(<Workbench initialKey="G" />);
  const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
  selectPinchParent('Harmonic Minor');
  click('Parallel');
  click('Phrygian Dominant');
  click('Choose F#');
  expectScale([0, 1, 4, 5, 7, 8, 10], 6);
  click('Locrian ♮6');
  expectScale([0, 1, 3, 5, 6, 9, 10], 6);
  click('Lydian ♯2');
  fireEvent.keyDown(document, { key: 'g' });
  expectScale([0, 3, 4, 6, 7, 9, 11], 7);
  selectPinchParent('Melodic Minor');
  expectScale([0, 2, 3, 5, 7, 9, 11], 7);
});

it('keeps the F middle pinch intact between C Phrygian Dominant and C Mixolydian ♭6', () => {
  const url = '/projects/guitar/boxes/pentatonic?key=A&center=minor&parent=harmonic-minor&mode=phrygian-dominant&panels=progressions%2Cchord-notes&practice-columns=2&labels=0&root-follows-mode=0';
  window.history.replaceState(null, '', url);
  try {
    render(<GuitarWorkbench initialSection="boxes" boxFamily="pentatonic" syncBoxUrl routeUrl={url} />);
    const boards = () => screen.getAllByTestId('box');
    const skeletons = () => boards().map(box => {
      const pattern: number[][] = JSON.parse(box.dataset.pattern!);
      const markers: FretboardMarker[] = JSON.parse(box.dataset.markers!);
      const targets = markers.filter(m => m.variant === 'vibe').flatMap(m => m.positions);
      return pattern.map((frets, s) => frets.filter(f => !targets.some(([i, j]) => i === s && j === f)));
    });
    expectScale([0, 1, 4, 5, 7, 8, 10], 0);
    expect(screen.getByText('F Harmonic Minor → C Phrygian Dominant')).toBeInTheDocument();
    expect(screen.getByText('Db = ♭2 · G = 5')).toBeInTheDocument();
    expect(verifyLoopsAgainstBoards()[0]).toBe('C7 Db C7 Db');
    const original = boards();
    const overlays = original.map(box => box.dataset.overlays);
    const anchors = skeletons();
    expect(anchors[0]).toEqual([[1, 4], [1, 3], [2, 3], [1, 3], [1, 5], [1, 4]]);
    expect(anchors).toEqual(generateBoxShapePatterns('F', 'harmonic-minor').map(box => box.skeleton!.pattern));

    fireEvent.click(screen.getByRole('button', { name: 'Melodic at the same degree' }));
    expectScale([0, 2, 4, 5, 7, 8, 10], 0);
    expect(screen.getByText('F Melodic Minor → C Mixolydian ♭6')).toBeInTheDocument();
    expect(screen.getByText('D = 2 · G = 5')).toBeInTheDocument();
    expect(verifyLoopsAgainstBoards()[0]).toBe('C7 FmMaj7 C7 FmMaj7');
    expect(skeletons()).toEqual(anchors);
    expect(boards().map(box => box.dataset.overlays)).toEqual(overlays);
    boards().forEach((box, index) => expect(box).toBe(original[index]));
    expect(window.location.search).toContain('key=A&center=minor');
    expect(window.location.search).not.toContain('root-follows-mode');
  } finally {
    window.history.replaceState(null, '', '/');
  }
});

it('opens A Dorian ♭2 on the G melodic minor skeleton with the tonic as a target', () => {
  const url = '/projects/guitar/boxes/pentatonic?key=A&center=minor&parent=melodic-minor&mode=dorian-flat-2&panels=progressions&root-follows-mode=0';
  window.history.replaceState(null, '', url);
  render(<GuitarWorkbench initialSection="boxes" boxFamily="pentatonic" syncBoxUrl routeUrl={url} />);
  expect(screen.getByText('G Melodic Minor → A Dorian ♭2')).toBeInTheDocument();
  expectScale([0, 1, 3, 5, 7, 9, 10], 9);
  expect(screen.getByTestId('progressions')).toHaveTextContent('Am7 Bbaug Am7 Bbaug');
  const box = screen.getAllByTestId('box')[0];
  const markers: FretboardMarker[] = JSON.parse(box.dataset.markers!);
  const tuning = [4, 9, 2, 7, 11, 4];
  const pitches = (marker: FretboardMarker) =>
    [...new Set(marker.positions.map(([s, f]) => (tuning[s] + f) % 12))];
  expect(markers.filter(marker => marker.variant === 'vibe').map(pitches)).toEqual([[9], [4]]); // A, E
  expect(markers.filter(marker => marker.stroke === '#fbbf24').map(pitches)).toEqual([[6]]); // F# → G
  fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
  fireEvent.click(screen.getByText('Show interval labels'));
  expect(JSON.parse(box.dataset.labels!)).toEqual({ 0: 'C', 2: 'D', 4: 'E', 6: 'F#', 7: 'G', 9: 'A', 10: 'Bb' });
  expect(window.location.search).toContain('key=A&center=minor');
  expect(window.location.search).not.toContain('root-follows-mode');
  window.history.replaceState(null, '', '/');
});

it('shows all seven notes when an older mode URL requests the skeleton', () => {
  window.history.replaceState(null, '',
    '/projects/guitar/boxes/pentatonic?key=A&center=minor&parent=harmonic-minor&mode=phrygian-dominant&tones=skeleton&root-follows-mode=1');
  render(<GuitarWorkbench initialSection="boxes" boxFamily="pentatonic"
    syncBoxUrl routeUrl="/projects/guitar/boxes/pentatonic" />);

  expect(screen.getByRole('heading', { name: 'E Phrygian Dominant - 5 Box Shapes' })).toBeInTheDocument();
  expectScale([0, 1, 4, 5, 7, 8, 10], 4);
  expect(window.location.search).not.toContain('tones=skeleton');
  window.history.replaceState(null, '', '/');
});

function verifyLoopsAgainstBoards() {
  const { tonic, loops } = screen.getByTestId('progressions').dataset;
  const recommendations: string[] = JSON.parse(loops!);
  expect(recommendations.length).toBeGreaterThan(0);
  const chords = recommendations.map(loop => parseChordSequence(loop).map(getChordPitchClassesFromSymbol));
  const backingNotes = new Set(chords.flat(2));
  const tuning = [4, 9, 2, 7, 11, 4];
  for (const board of screen.getAllByTestId('box')) {
    const pattern: number[][] = JSON.parse(board.dataset.pattern!);
    const pitches = new Set(pattern.flatMap((string, index) => string.map(fret => (tuning[index] + fret) % 12)));
    expect(Number(board.dataset.root)).toBe(getPitchClass(tonic!));
    expect(chords.every(loop => loop[0][0] === Number(board.dataset.root))).toBe(true);
    expect([...backingNotes].filter(pc => !pitches.has(pc))).toEqual([]);
  }
  return recommendations;
}

it.each([true, false])('matches every mode and its targets to the playing notes with root following %s', follows => {
  render(<Workbench initialKey="A" />);
  const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
  click(follows ? 'Relative' : 'Parallel');
  click('Chord Progressions');
  for (const mode of ['A major pentatonic', 'Ionian', 'Dorian', 'Phrygian', 'Lydian', 'Mixolydian', 'Aeolian', 'Locrian']) {
    click(mode);
    verifyLoopsAgainstBoards();
  }
  click('Minor variants');
  expectScale([0, 3, 5, 7, 11], follows ? 6 : 9);
  expect(verifyLoopsAgainstBoards()[0]).toBe(follows ? 'F#m F#mMaj7 F#m F#mMaj7' : 'Am AmMaj7 Am AmMaj7');
  const originalBoards = screen.getAllByTestId('box');
  const overlays = originalBoards.map(box => box.dataset.overlays);
  for (const family of ['harmonic-minor', 'melodic-minor'] as const) {
    for (const [index, name] of MINOR_MODE_NAMES[family].entries()) {
      click(name);
      const mode = getMinorMode(family, follows ? 'F#' : 'A', index, { rootFollowsMode: follows });
      expectScale(mode.intervals, mode.rootPitchClass);
      const targets = screen.getAllByRole('button', { name: /^Add .* targets/ });
      expect(targets).toHaveLength(7);
      const lit = targets.filter(target => target.getAttribute('aria-pressed') === 'true');
      expect(lit).toHaveLength(2);
      lit.forEach(button => expect(button).toBeDisabled());
      const markers: FretboardMarker[] = JSON.parse(screen.getAllByTestId('box')[0].dataset.markers!);
      const tuning = [4, 9, 2, 7, 11, 4];
      const highlighted = markers.filter(marker => marker.variant === 'vibe').map(marker => {
        const [string, fret] = marker.positions[0];
        return mode.degreeLabels[mode.pitchClasses.indexOf((tuning[string] + fret) % 12)];
      });
      expect(lit.map(button => button.textContent!.split(' ')[1])).toEqual(highlighted);
      if (follows) {
        expect(screen.getAllByTestId('box').map(box => box.dataset.overlays)).toEqual(overlays);
        expect(screen.getAllByTestId('box')[0]).toBe(originalBoards[0]);
      }
      verifyLoopsAgainstBoards();
    }
  }
});

it('switches sixths in one column and keeps number keys inside the chosen row', () => {
  render(<Workbench initialKey="A" />);
  const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
  click('Relative');
  click('Minor variants');
  click('Chord Progressions');
  click('Phrygian Dominant');
  expect(verifyLoopsAgainstBoards()[0]).toBe('C#7 D C#7 D');
  click('Melodic at the same degree');
  expect(screen.getByRole('button', { name: 'Mixolydian ♭6', pressed: true })).toBeInTheDocument();
  expect(verifyLoopsAgainstBoards()[0]).toBe('C#7 F#mMaj7 C#7 F#mMaj7');
  fireEvent.keyDown(document, { key: '6' });
  expect(screen.getByTestId('progressions').dataset.selection).toBe('D# Locrian ♮2');
  click('Harmonic at the same degree');
  expect(screen.getByTestId('progressions').dataset.selection).toBe('D Lydian ♯2');
  expect(screen.getByRole('button', { name: /Add 1 targets Tonic/, pressed: true })).toBeDisabled();
  expect(screen.getByRole('button', { name: /Add ♯4 targets/, pressed: true })).toBeDisabled();
  fireEvent.keyDown(document, { key: '0' });
  expectScale([0, 3, 5, 7, 11], 6);
});

it('restores manual pinch targets, matches both named fingerings, and clears extras with Off', () => {
  const url = '/projects/guitar/boxes/pentatonic?key=F%23&center=minor&panels=progressions';
  window.history.replaceState(null, '', url);
  const view = () => render(<GuitarWorkbench initialSection="boxes" boxFamily="pentatonic" syncBoxUrl routeUrl={url} />);
  const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
  const patterns = () => screen.getAllByTestId('box').map(box => box.dataset.pattern);
  try {
    const first = view();
    click('Minor variants');
    click(/Add 2\/9 targets/);
    expectScale([0, 2, 3, 5, 7, 11], 6);
    verifyLoopsAgainstBoards();
    click(/Add ♭6 targets/);
    const harmonic = patterns();
    const harmonicLoops = verifyLoopsAgainstBoards();
    expect(new URLSearchParams(window.location.search).get('pinch-targets')).toBe('2,8');
    first.unmount();
    view();
    expect(patterns()).toEqual(harmonic);
    click(/Add ♭6 targets/);
    click(/Add 6 targets/);
    const melodic = patterns();
    const melodicLoops = verifyLoopsAgainstBoards();
    expectScale([0, 2, 3, 5, 7, 9, 11], 6);
    click('Harmonic Minor');
    expect(patterns()).toEqual(harmonic);
    expect(verifyLoopsAgainstBoards()).toEqual(harmonicLoops);
    click('Melodic Minor');
    expect(patterns()).toEqual(melodic);
    expect(verifyLoopsAgainstBoards()).toEqual(melodicLoops);
    click(/Add ♭7 targets/);
    expectScale([0, 2, 3, 5, 7, 9, 10, 11], 6);
    expect(verifyLoopsAgainstBoards()).not.toEqual(melodicLoops);
    click('Off');
    expectScale([0, 3, 5, 7, 11], 6);
    expect(window.location.search).not.toContain('pinch-targets');
  } finally {
    window.history.replaceState(null, '', '/');
  }
});


it('keeps A as the tonic and spells every ordinary mode in parallel', () => {
  const url = '/projects/guitar/boxes/pentatonic?key=A&root-follows-mode=0';
  window.history.replaceState(null, '', url);
  try {
    render(<GuitarWorkbench initialSection="boxes" boxFamily="pentatonic" syncBoxUrl routeUrl={url} />);
    const modes: [string, number[]][] = [
      ['Ionian', [0, 2, 4, 5, 7, 9, 11]],
      ['Dorian', [0, 2, 3, 5, 7, 9, 10]],
      ['Phrygian', [0, 1, 3, 5, 7, 8, 10]],
      ['Lydian', [0, 2, 4, 6, 7, 9, 11]],
      ['Mixolydian', [0, 2, 4, 5, 7, 9, 10]],
      ['Aeolian', [0, 2, 3, 5, 7, 8, 10]],
      ['Locrian', [0, 1, 3, 5, 6, 8, 10]],
    ];
    for (const [name, intervals] of modes) {
      fireEvent.click(screen.getByRole('button', { name }));
      expectScale(intervals, 9);
      expect(new URLSearchParams(window.location.search).get('key')).toBe('A');
    }
  } finally {
    window.history.replaceState(null, '', '/');
  }
});
