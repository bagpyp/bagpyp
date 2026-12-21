'use client';

import React, { useEffect, useId, useRef, useState } from 'react';
import type { BoxScaleFamily } from '../lib/box-shapes';
import CircleOfFifthsSelector from './CircleOfFifthsSelector';

export const SEGMENT_WRAPPER_CLASS = 'inline-flex flex-wrap justify-center rounded-lg bg-slate-800/85 p-1.5 shadow-inner shadow-black/40 ring-1 ring-white/10';
export const CONTROL_LABEL_CLASS = 'mb-2 text-[11px] font-semibold uppercase tracking-wide text-slate-400';

export function getSegmentButtonClass(active = false) {
  return `min-h-[44px] rounded-md px-4 py-2 text-sm font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-300 ${active
    ? 'bg-primary-600 text-white'
    : 'bg-slate-900/60 text-slate-300 hover:bg-slate-700/70 hover:text-slate-100'}`;
}

export function BoxViewHeader({ title, selectedKey, rootPitchClass, onSelectKey, children }: {
  title: string;
  selectedKey: string;
  rootPitchClass?: number;
  onSelectKey: (key: string) => void;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const selector = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const dismiss = (event: MouseEvent) => {
      if (!selector.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', dismiss);
    return () => document.removeEventListener('mousedown', dismiss);
  }, [open]);

  return <>
    <h1 className="px-2 text-center text-2xl font-bold leading-tight text-white sm:text-3xl">{title}</h1>
    <div ref={selector} className="relative z-40 mx-auto w-full max-w-[970px]">
      <div className="overflow-x-auto">
        <CircleOfFifthsSelector selectedKey={selectedKey} rootPitchClass={rootPitchClass} onSelectKey={onSelectKey}
          showSettingsButton isSettingsOpen={open} onSettingsToggle={() => setOpen(current => !current)} />
      </div>
      <p className="mt-1 text-center text-[11px] text-slate-500 sm:hidden">Swipe sideways to choose from all twelve keys.</p>
      {open && <div className="absolute right-0 top-full z-50 w-64 rounded-lg border border-slate-200 bg-white shadow-xl dark:border-slate-700 dark:bg-slate-800">
        <p className="px-3 py-2 text-[10px] font-semibold uppercase tracking-wide text-slate-500">Display</p>
        <div className="border-t border-slate-200 px-3 py-2 dark:border-slate-700">{children}</div>
      </div>}
    </div>
  </>;
}

export function BoxControls({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(true);
  const id = useId();
  const label = open ? 'Hide box controls' : 'Show box controls';
  return (
    <section className={`relative mx-auto w-full max-w-[1320px] rounded-xl bg-slate-900/45 shadow-lg ring-1 ring-white/10 backdrop-blur-sm ${open ? 'p-4 pt-10' : 'h-10'}`}>
      <button type="button" aria-expanded={open} aria-controls={id} aria-label={label} title={label}
        onClick={() => setOpen(current => !current)}
        className="absolute right-1 top-0 flex h-10 items-center gap-2 rounded-md px-3 text-xs text-slate-300 hover:bg-slate-700/60 focus-visible:outline focus-visible:outline-sky-400">
        {!open && <span>{label}</span>}
        <svg aria-hidden="true" viewBox="0 0 16 16" className={`h-4 w-4 ${open ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" strokeWidth="1.5">
          <path d="m4 6 4 4 4-4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      <div id={id} hidden={!open}>{children}</div>
    </section>
  );
}

export function BoxFamilyControl({ family, onChange }: {
  family: BoxScaleFamily;
  onChange: (family: 'major' | 'pentatonic') => void;
}) {
  return <div className="text-center">
    <p className={CONTROL_LABEL_CLASS}>Box Family</p>
    <div role="group" aria-label="Box family" className={SEGMENT_WRAPPER_CLASS}>
      {(['pentatonic', 'major'] as const).map(value => (
        <button key={value} type="button" aria-pressed={family === value} className={getSegmentButtonClass(family === value)}
          onClick={() => { if (family !== value) onChange(value); }}>
          {value === 'pentatonic' ? 'Pentatonic' : 'Skeletons'}
        </button>
      ))}
    </div>
  </div>;
}

export function ModeRelationshipControl({ relative, onChange, children }: {
  relative: boolean;
  onChange: (relative: boolean) => void;
  children: React.ReactNode;
}) {
  return <div className="text-center">
    <p className={CONTROL_LABEL_CLASS}>Mode Relationship</p>
    <div role="group" aria-label="Mode relationship" className={SEGMENT_WRAPPER_CLASS}>
      {[true, false].map(value => (
        <button key={String(value)} type="button" aria-pressed={relative === value} className={getSegmentButtonClass(relative === value)}
          onClick={() => onChange(value)}>{value ? 'Relative' : 'Parallel'}</button>
      ))}
    </div>
    <p className="mt-1 text-xs text-slate-400">{children}</p>
  </div>;
}

export function HarmonyControls({ chords, progressions, onToggleChords, onToggleProgressions }: {
  chords: boolean;
  progressions: boolean;
  onToggleChords: () => void;
  onToggleProgressions: () => void;
}) {
  const panels = [
    { id: 'chords', label: 'Chords', open: chords, toggle: onToggleChords },
    { id: 'progressions', label: 'Chord Progressions', open: progressions, toggle: onToggleProgressions },
  ];
  return <div className="text-center">
    <p className={CONTROL_LABEL_CLASS}>Harmony</p>
    <div className={`${SEGMENT_WRAPPER_CLASS} gap-1 [&>button]:px-3`}>
      {panels.map(({ id, label, open, toggle }) => (
        <button key={id} id={`${id}-toggle`} type="button" aria-pressed={open}
          aria-controls={open ? `${id}-panel` : undefined} className={getSegmentButtonClass(open)}
          onClick={() => {
            toggle();
            if (!open) requestAnimationFrame(() => {
              const panel = document.getElementById(`${id}-panel`);
              if (panel && getComputedStyle(panel).position === 'static') {
                panel.scrollIntoView?.({ block: 'center' });
              }
            });
          }}>{label}</button>
      ))}
    </div>
    <p className="mt-1 text-xs text-slate-400">Chords follow the notes on the boards.</p>
  </div>;
}

export function DisplaySwitch({ label, checked, onChange }: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="mt-2 flex w-full items-center gap-3 py-1"
    >
      <span
        aria-hidden="true"
        className={`relative h-5 w-9 shrink-0 rounded-full transition-colors ${checked ? 'bg-[#34C759]' : 'bg-[#E5E7EB]'}`}
      >
        <span className={`absolute left-0.5 top-0.5 h-4 w-4 rounded-full bg-white shadow-sm transition-transform ${checked ? 'translate-x-4' : ''}`} />
      </span>
      <span className="text-xs text-slate-700 dark:text-slate-300">{label}</span>
    </button>
  );
}
