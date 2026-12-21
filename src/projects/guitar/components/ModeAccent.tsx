import type { CSSProperties } from 'react';
import styles from './ModeButtons.module.css';
import { getPitchClass } from '../lib/box-shapes';
import { getPitchClassColor } from '../lib/note-colors';

const DEGREES = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];

export function getModeAccent(tonic: string, degree: number, intervals: readonly number[]) {
  const minorThird = intervals[2] === 3;
  const fifth = intervals[4];
  const quality = fifth === 6 ? 'diminished' : fifth === 8 ? 'augmented' : minorThird ? 'minor' : 'major';
  const numeral = (minorThird ? DEGREES[degree].toLowerCase() : DEGREES[degree])
    + (quality === 'diminished' ? '°' : quality === 'augmented' ? '+' : '');
  return { numeral, color: getPitchClassColor(getPitchClass(tonic)).bg, chord: `${tonic} ${quality}` };
}

export default function ModeAccent({ accent, centered = false }: {
  accent: Pick<ReturnType<typeof getModeAccent>, 'numeral' | 'color'>;
  centered?: boolean;
}) {
  return (
    <span aria-hidden="true" className={`${styles.numeral} ${centered ? '' : 'mr-1.5'} inline-block min-w-4 border-b-2 pb-0.5 text-center text-xs font-semibold leading-none`}
      style={{ '--tonic-color': accent.color } as CSSProperties}>{accent.numeral}</span>
  );
}
