import { fireEvent, render, screen } from '@testing-library/react';
import BoxShapes from '@/components/BoxShapes';
import { generateBoxShapePatterns, getBoxPositionLabel } from '@/lib/guitar/box-shapes';

jest.mock('@/components/CircleOfFifthsSelector', () => ({
  __esModule: true,
  default: ({ onSettingsToggle }: { onSettingsToggle: () => void }) =>
    <button onClick={onSettingsToggle}>Settings</button>,
}));
jest.mock('@/lib/guitar/sound', () => ({ resumeAudioContext: jest.fn(), stopAllSounds: jest.fn() }));

it('keeps each CAGED label with its box as the key changes and lets you hide them', () => {
  const boxes = (key: string) => <BoxShapes selectedMajorKey={key} onSelectedMajorKeyChange={jest.fn()} />;
  const { rerender } = render(boxes('G'));
  const labels = () => screen.queryAllByRole('img', { name: /^Position / })
    .map((badge) => badge.getAttribute('aria-label'));
  const order = ['1G', '2E', '3D', '4C', '5A'].map(([number, form]) => `Position ${number}, ${form} shape`);
  expect(labels()).toEqual(order);
  rerender(boxes('C'));
  expect(labels()).toEqual([...order.slice(3), ...order.slice(0, 3)]);
  fireEvent.click(screen.getByText('Settings'));
  fireEvent.click(screen.getByRole('switch', { name: 'Show position labels' }));
  expect(labels()).toEqual([]);
});

it.each(['harmonic-minor', 'melodic-minor'] as const)('uses the displayed tonic for %s forms', (family) => {
  const shapes = generateBoxShapePatterns('A', family);
  expect(shapes.map(shape => getBoxPositionLabel(shape, 9)?.form)).toEqual(['E', 'D', 'C', 'A', 'G']);
  expect(getBoxPositionLabel(shapes[0], 0)).toEqual({ number: 1, form: 'G' });
});

it('starts C minor at the C shape and keeps the CAGED forms with positions 34512', () => {
  render(<BoxShapes selectedMajorKey="C" onSelectedMajorKeyChange={jest.fn()} />);
  fireEvent.keyDown(document, { key: 'm' });
  expect(screen.getAllByRole('img', { name: /^Position / }).map(badge => badge.getAttribute('aria-label')))
    .toEqual(['3C', '4A', '5G', '1E', '2D'].map(([number, form]) => `Position ${number}, ${form} shape`));
});
