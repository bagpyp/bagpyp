import { getMinorMode, MINOR_MODE_NAMES } from '../lib/minor-modes';
import { spellMinorScaleNotes } from '../lib/minor-scales';
import modeButtonStyles from './ModeButtons.module.css';

type Family = keyof typeof MINOR_MODE_NAMES;
const ROWS = ['harmonic-minor', 'melodic-minor'] as const;
const DEGREES = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];
const cell = 'min-h-11 rounded-md px-1.5 py-1.5 text-sm font-medium leading-tight transition-colors focus-visible:outline-sky-300';
const inactive = 'bg-slate-900/60 text-slate-300 hover:bg-slate-700 hover:text-white';
const selected = 'bg-primary-600 text-white';

interface Props {
  minorKey: string;
  family: Family;
  index: number;
  rootFollowsMode: boolean;
  perfectFifthLegendId: string;
  onSelect: (family: Family, index: number) => void;
}

export default function MiddlePinchModes({ minorKey, family, index, rootFollowsMode, perfectFifthLegendId, onSelect }: Props) {
  const rows = ROWS.map(row => {
    const modes = MINOR_MODE_NAMES[row].map((name, column) => {
      const mode = getMinorMode(row, minorKey, column, { rootFollowsMode });
      const notes = spellMinorScaleNotes(mode.parentKey, mode.parentIntervals);
      return {
        name,
        root: mode.rootName,
        targets: `${notes[1]} + ${notes[5]}`,
        hasPerfectFifth: mode.intervals.includes(7),
      };
    });
    return { row, modes, label: row === 'harmonic-minor' ? 'Harmonic' : 'Melodic' };
  });

  return (
    <div className="w-full space-y-2">
      <div className="grid grid-cols-2 items-stretch gap-1 rounded-lg bg-slate-800/85 p-1.5 shadow-inner shadow-black/40 ring-1 ring-white/10 lg:grid-cols-8">
        <button type="button" aria-pressed={index < 0} aria-keyshortcuts="0"
          onClick={() => onSelect(family, -1)}
          className={`${cell} col-span-2 lg:col-span-1 lg:min-h-7 lg:py-0 ${index < 0 ? selected : inactive}`}>
          Off
        </button>
        {DEGREES.map((degree, column) => (
          <span key={degree} aria-hidden="true" className={`hidden self-center text-xs font-semibold lg:block ${index === column ? 'text-sky-300' : 'text-slate-400'}`}>
            {degree}
          </span>
        ))}
        {/* On narrow screens each pair sits side by side, with the same row controls. */}
        {rows.map(({ row, modes, label }, rowIndex) => (
          <button key={row} type="button" aria-pressed={family === row && index >= 0}
            aria-label={`${label} at the same degree`} onClick={() => onSelect(row, Math.max(index, 0))}
            className={`${cell} lg:col-start-1 ${rowIndex === 0 ? 'lg:row-start-2' : 'lg:row-start-3'}
              ${family === row && index >= 0 ? 'bg-sky-950 text-sky-200' : inactive}`}>
            {label} <span className="block text-xs">{rowIndex ? '2 + 6' : '2 + ♭6'} · {modes[Math.max(index, 0)].targets}</span>
          </button>
        ))}
        {DEGREES.map((_, column) => rows.map(({ row, modes }, rowIndex) => {
          const isActive = family === row && index === column;
          const { name, root, targets, hasPerfectFifth } = modes[column];
          return (
            <button key={name} type="button" aria-pressed={isActive} aria-label={name}
              aria-keyshortcuts={family === row ? String(column + 1) : undefined}
              onClick={() => onSelect(row, column)}
              title={`${root} ${name} · ${targets}`}
              aria-describedby={hasPerfectFifth ? perfectFifthLegendId : undefined}
              className={`${cell} ${rowIndex === 0 ? 'lg:row-start-2' : 'lg:row-start-3'} ${isActive ? selected
                : index === column ? 'bg-sky-950 text-sky-100 ring-1 ring-inset ring-sky-700 hover:bg-sky-900' : inactive}
                ${hasPerfectFifth ? modeButtonStyles.perfectFifth : ''}`}>
              <span className={`mb-0.5 block text-xs font-semibold ${isActive ? 'text-white' : 'text-sky-300'}`}>
                <span className="lg:hidden">{DEGREES[column]} · </span>{root}
              </span>
              {name}
            </button>
          );
        }))}
      </div>
      <p className="text-xs text-slate-400">Choose Harmonic or Melodic to keep the same degree. Keys 1–7 select a mode in the current row. 0 clears the targets.</p>
    </div>
  );
}
