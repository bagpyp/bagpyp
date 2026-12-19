'use client';

import React, { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { getPitchClass } from '../lib/box-shapes';
import { chordNotesFromSymbol, parseChordSequence } from '../lib/chord-symbols';
import { STRING_NAMES } from '../lib/constants';
import type { PracticeProgression } from '../lib/progression-recommendations';
import { getProgressionVoicing } from '../lib/progression-voicings';
import CompactHorizontalFretboard from './CompactHorizontalFretboard';
import VoicingPositionSelector from './VoicingPositionSelector';

interface ChordProgressionsPanelProps {
  selectionLabel: string;
  progressions: PracticeProgression[];
  onClose: () => void;
}

function ProgressionShapes({ progression }: { progression: PracticeProgression }) {
  const [slot, setSlot] = useState({ stringGroup: 3, position: 0 });
  const { stringGroup, position } = slot;
  const chords = useMemo(() => parseChordSequence(progression.chordNames).map(symbol => ({
    symbol,
    names: chordNotesFromSymbol(symbol),
    voicing: getProgressionVoicing(symbol, stringGroup, position),
  })), [progression.chordNames, stringGroup, position]);

  // All diagrams share fret lines so a stationary finger stays in the same place.
  const frets = chords.flatMap(({ voicing }) => voicing?.frets ?? []);
  const start = frets.length ? Math.max(0, Math.min(...frets) - 1) : 0;
  const end = Math.max(start + 4, ...frets);
  const group = STRING_NAMES.slice(3 - stringGroup, 6 - stringGroup).join('–');

  return (
    <div className="border-t border-slate-700 px-3 pb-3">
      <div className="flex items-center justify-between gap-2 py-2">
        <div className="text-xs text-slate-300" aria-live="polite">
          <p className="font-semibold text-sky-300">Group {stringGroup + 1} · <span className="whitespace-nowrap">{group}</span></p>
          <p className="mt-1">Position {position + 1}</p>
          <p className="mt-1 text-slate-400">Frets {start === 0 ? '0' : start + 1}–{end}</p>
        </div>
        <VoicingPositionSelector selected={slot} onChange={setSlot} />
      </div>
      <ol className="space-y-1.5">
        {chords.map(({ symbol, names, voicing }, index) => (
          <li key={index}>
            <div className="flex flex-wrap items-baseline justify-between gap-x-2 text-sm">
              <span className="font-semibold text-white">{symbol}</span>
              <span className="text-xs text-slate-300">{names.join(' · ')}</span>
              {voicing && <span className="font-mono text-xs text-sky-200" aria-hidden="true">
                {STRING_NAMES.map((_, s) => voicing.frets[voicing.strings.indexOf(s)] ?? 'x').join(' ')}
              </span>}
            </div>
            {voicing && (
              <CompactHorizontalFretboard
                chordName={symbol}
                voicing={voicing}
                rootPc={getPitchClass(names[0])}
                fretRange={{ start, end }}
                boardWidth={260}
                showIntervalLabels={false}
              />
            )}
          </li>
        ))}
      </ol>
      <p className="mt-3 text-xs leading-relaxed text-slate-300">{progression.whyItFits}</p>
    </div>
  );
}

export default function ChordProgressionsPanel({
  selectionLabel, progressions, onClose,
}: ChordProgressionsPanelProps) {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const panel = useRef<HTMLElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const selected = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    if (panel.current && panel.current.getBoundingClientRect().top > window.innerHeight - 150) {
      panel.current.scrollIntoView?.({ block: 'start' });
    }
  }, []);

  useLayoutEffect(() => {
    if (!selected.current || !list.current) return;
    list.current.scrollTop = selected.current.offsetTop - 8;
    panel.current?.scrollIntoView?.({ block: 'nearest' });
  }, [expandedId]);

  return (
    <aside ref={panel} aria-label="Chord Progressions"
      className="mx-auto flex max-h-[calc(100dvh-12.5rem)] scroll-mt-48 min-[380px]:max-h-[min(80dvh,calc(100dvh-9rem))] min-[380px]:scroll-mt-36 w-full max-w-md flex-col overflow-hidden rounded-xl border border-slate-700 bg-slate-800 text-left shadow-lg lg:sticky lg:top-36 lg:order-last lg:max-h-[calc(100dvh-10rem)] [.fullscreen-active_&]:lg:top-20 [.fullscreen-active_&]:lg:max-h-[calc(100dvh-6rem)]">
      <header className="flex items-center justify-between gap-2 border-b border-slate-700 py-2 pl-4 pr-2">
        <div>
          <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-100">Chord Progressions</h2>
          <p className="mt-1 text-sm text-sky-200">{selectionLabel}</p>
        </div>
        <button type="button" aria-label="Close chord progressions" onClick={onClose}
          className="h-10 w-10 shrink-0 rounded text-xl text-slate-300 hover:bg-slate-700">×</button>
      </header>
      <div ref={list} className="relative space-y-2 overflow-y-auto p-2">
        {!progressions.length && <p className="p-2 text-sm text-slate-300">
          No progression fits these notes. Add more notes or choose the full scale.
        </p>}
        {progressions.map(progression => {
          const expanded = expandedId === progression.id;
          return (
            <div key={progression.id} ref={expanded ? selected : null}
              className={`rounded-lg border bg-slate-900 ${expanded ? 'border-sky-400' : 'border-slate-700'}`}>
              <button type="button" aria-expanded={expanded}
                className="w-full rounded-lg px-3 py-2 text-left hover:bg-slate-700/50 focus-visible:outline-sky-300"
                onClick={() => setExpandedId(expanded ? null : progression.id)}>
                <span className="flex items-center justify-between gap-2 text-sm font-semibold text-slate-100">
                  {progression.title}<span aria-hidden="true" className="text-slate-400">{expanded ? '▾' : '▸'}</span>
                </span>
                <span className="block font-mono text-xs leading-5 text-slate-400">{progression.romanNumerals}</span>
                <span className="block font-mono text-sm text-sky-300">{progression.chordNames}</span>
              </button>
              {expanded && <ProgressionShapes progression={progression} />}
            </div>
          );
        })}
      </div>
    </aside>
  );
}
