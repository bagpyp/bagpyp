import type { ReactNode } from 'react';
import styles from './ChordProgressionsPanel.module.css';

export default function HarmonyPanel({ title, selectionLabel, side, onClose, children }: {
  title: string;
  selectionLabel: string;
  side: 'left' | 'right';
  onClose: () => void;
  children: ReactNode;
}) {
  const id = side === 'left' ? 'chords' : 'progressions';
  return (
    <aside id={`${id}-panel`} aria-label={title}
      className={`${styles.panel} ${side === 'left' ? styles.left : ''} flex flex-col overflow-hidden rounded-xl border border-slate-700 bg-slate-800 text-left shadow-lg`}>
      <header className="flex items-center justify-between shrink-0 gap-2 border-b border-slate-700 py-2 pl-4 pr-2">
        <div>
          <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-100">{title}</h2>
          <p className="mt-1 text-sm text-sky-200">{selectionLabel}</p>
        </div>
        <button type="button" aria-label={`Close ${title.toLowerCase()}`} onClick={() => {
          onClose();
          document.getElementById(`${id}-toggle`)?.focus();
        }}
          className="h-10 w-10 shrink-0 rounded text-xl text-slate-300 hover:bg-slate-700">×</button>
      </header>
      {children}
    </aside>
  );
}
