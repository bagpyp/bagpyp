'use client';

import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import CircleOfFifthsSelector from './CircleOfFifthsSelector';
import ScalePatternFretboard, { type FretboardMarker } from './ScalePatternFretboard';
import { getMajorKeyOptions, getNoteName, getPitchClass } from '../lib/box-shapes';
import { readBoxViewUrl } from '../lib/box-view-url';
import { getModalFingerings } from '../lib/modal-fingerings';
import { DIMENSIONS } from '../lib/fretboard-dimensions';
import { getFretPosition } from '../lib/fretboard-physics';
import {
  displayNote, getChangingDegrees, getMirrorMode, getModalDegreeLabel, getOneFretMoves,
  MODAL_FAMILIES, modalKeys, PRACTICE_MODES, readModalSelection, type ModalMode,
} from '../lib/modal-boxes';
import { spellMinorScaleNotes } from '../lib/minor-scales';
import { getNoteColor } from '../lib/note-colors';

interface ModalBoxesProps {
  majorKey: string;
  onSelectKey: (key: string) => void;
  onSelectPentatonic: () => void;
  onOpenClassic: () => void;
  syncUrl: boolean;
  routeUrl?: string;
}

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI'];
const PRESETS = [
  ['full', 'Full scale'], ['anchors', '1 + 5'], ['triad', 'Triad'],
  ['pentatonic', '5-note core'], ['skeleton', '2 per string'],
] as const;
type Preset = (typeof PRESETS)[number][0];
type Layer = Preset | number[];
const TRIAD = [0, 2, 4];
const ALL = [0, 1, 2, 3, 4, 5, 6];

function getDegrees(layer: Layer, mode: ModalMode) {
  if (Array.isArray(layer)) return layer;
  if (layer === 'anchors') return [0, 4];
  if (layer === 'triad') return TRIAD;
  if (layer === 'pentatonic') return mode.intervals[2] === 4 ? [0, 1, 2, 4, 5] : [0, 2, 3, 4, 6];
  return ALL;
}

function readLayer(params: URLSearchParams): Layer {
  const value = params.get('tones') ?? '';
  const preset = PRESETS.find(([id]) => id === value);
  if (preset) return preset[0];
  if (/^[1-7]+$/.test(value) && value.includes('1') && value.includes('5')) {
    return ALL.filter(index => value.includes(String(index + 1)));
  }
  return 'full';
}

function initialPractice(search: string, key: string) {
  const { mode, relative } = readModalSelection(search, key);
  const settings = readBoxViewUrl(search);
  return {
    mode, relative, layer: readLayer(new URLSearchParams(search)),
    previous: null as ModalMode | null,
    labels: settings.labels, shapes: settings.shapes, halos: settings.halos,
    positions: settings.positionLabels, others: settings.otherPositions,
    arpeggio: settings.arpeggioColors, twoColumns: settings.twoColumns,
  };
}

type Practice = ReturnType<typeof initialPractice>;

function practiceSearch(key: string, practice: Practice) {
  const params = new URLSearchParams();
  const { mode, layer } = practice;
  if (key !== 'G') params.set('key', key);
  if (mode.parent !== 'diatonic') params.set('parent', mode.parent);
  if (mode !== PRACTICE_MODES[0]) params.set('mode', mode.slug);
  if (practice.relative) params.set('root-follows-mode', '1');
  if (layer !== 'full') params.set('tones', Array.isArray(layer) ? layer.map(index => index + 1).join('') : layer);
  if (!practice.labels) params.set('labels', '0');
  if (!practice.shapes) params.set('shapes', '0');
  if (!practice.halos) params.set('halos', '0');
  if (!practice.positions) params.set('position-labels', '0');
  if (practice.others) params.set('other-positions', '1');
  if (practice.arpeggio) params.set('arpeggio-colors', '1');
  if (practice.twoColumns) params.set('practice-columns', '2');
  return params.toString();
}

function buttonClass(active = false) {
  return `min-h-10 rounded-md px-3 py-2 text-sm font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-300 ${active
    ? 'bg-primary-600 text-white'
    : 'bg-slate-800 text-slate-300 hover:bg-slate-700 hover:text-white'}`;
}

const SETTINGS = [
  ['labels', 'Interval labels'], ['halos', 'Root halos'], ['positions', 'Box labels'],
  ['shapes', 'Rectangle + stack'], ['others', 'Other positions'],
  ['arpeggio', "Arpeggio colors only (')"], ['twoColumns', 'Two columns'],
] as const;

// Leave room on either side of the neck for lining up individual screenshots.
// Only reframe when the viewport or the key changes. All modes for a key use
// the same bounds, so switching modes retains each manually chosen offset.
function ScrollableNeck({ title, start, end, children }: {
  title: string;
  start: number;
  end: number;
  children: React.ReactNode;
}) {
  const viewport = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; left: number } | null>(null);
  const frame = useCallback(() => {
    const el = viewport.current;
    if (!el || !el.firstElementChild) return;
    const width = el.clientWidth;
    const board = el.firstElementChild.clientWidth;
    const center = (getFretPosition(start) + getFretPosition(end)) / (2 * getFretPosition(24));
    const x = board * (DIMENSIONS.openStringOffset + center * DIMENSIONS.svgWidth) / DIMENSIONS.viewBoxWidth;
    const pan = Math.max(0, Math.min(board - width, x - width / 2));
    el.scrollLeft = width / 2 + pan;
  }, [start, end]);
  useLayoutEffect(() => {
    const el = viewport.current;
    if (!el) return;
    frame();
    if (typeof ResizeObserver === 'undefined') return;
    let width = el.clientWidth;
    const observer = new ResizeObserver(() => {
      if (width === el.clientWidth) return;
      width = el.clientWidth;
      frame();
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [frame]);

  return (
    <div ref={viewport} tabIndex={0} role="group" aria-label={title + ' fretboard'}
      className="min-w-0 flex-1 cursor-grab select-none overflow-x-auto overscroll-x-contain [scrollbar-width:none] active:cursor-grabbing"
      aria-describedby="modal-neck-instructions"
      onKeyDown={event => {
        if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') event.stopPropagation();
      }}
      onDoubleClick={frame}
      onPointerDown={event => {
        if (event.pointerType !== 'mouse' || event.button !== 0) return;
        drag.current = { x: event.clientX, left: event.currentTarget.scrollLeft };
        event.currentTarget.setPointerCapture(event.pointerId);
      }}
      onPointerMove={event => {
        if (drag.current) event.currentTarget.scrollLeft = drag.current.left + drag.current.x - event.clientX;
      }}
      onLostPointerCapture={() => { drag.current = null; }}
    >
      <div className="mx-[50%] w-full min-w-[840px]">{children}</div>
    </div>
  );
}

function ModalBoards({ scaleKey, practice }: { scaleKey: string; practice: Practice }) {
  const { mode, relative, layer, previous, others } = practice;
  const { tonic } = modalKeys(scaleKey, mode, relative);
  const root = getPitchClass(tonic);
  const intervals = relative ? mode.parentIntervals : mode.intervals;
  const boxes = useMemo(() => getModalFingerings(scaleKey, intervals), [scaleKey, intervals]);
  const degrees = getDegrees(layer, mode);
  const notes = spellMinorScaleNotes(tonic, mode.intervals);
  const labels = Object.fromEntries(mode.intervals.map((interval, index) => [
    (root + interval) % 12, practice.labels ? getModalDegreeLabel(interval, index) : displayNote(notes[index]),
  ]));
  const triad = TRIAD.map(index => (root + mode.intervals[index]) % 12);
  const changed = previous && !relative ? getChangingDegrees([previous, mode]) : [];
  const offset = relative ? mode.parentDegree : 0;
  const modalDegree = (degree: number) => (degree - offset + 7) % 7;
  const patterns = boxes.map(box => layer === 'skeleton' ? box.skeleton
    : box.pattern.map((row, string) => row.filter((_, i) => degrees.includes(modalDegree(box.degrees[string][i])))));
  const union = others ? patterns[0].map((_, string) =>
    [...new Set(patterns.flatMap(pattern => pattern[string]))]) : [];

  return (
    <section aria-label="Seven modal positions">
      <p id="modal-neck-instructions" className="sr-only">Scroll or drag to position this fretboard. Double-click to reset.</p>
      <div className={`pb-4 ${practice.twoColumns ? 'gap-x-5 lg:columns-2' : ''}`}>
        {boxes.map((box, index) => {
          const pattern = patterns[index];
          const first = modalDegree(box.degrees[0][0]);
          const otherPositionNotes = union.flatMap((row, stringIdx) => row
            .filter(fret => !pattern[stringIdx].includes(fret)).map(fret => ({ stringIdx, fret })));
          const markers: FretboardMarker[] = changed.map(degree => ({
            stroke: '#a5f3fc', strokeWidth: 3, ringOffset: 4,
            positions: box.pattern.flatMap((row, string) => row.flatMap((fret, i): [number, number][] =>
              modalDegree(box.degrees[string][i]) === degree ? [[string, fret]] : [])),
          }));
          const bassNote = displayNote(notes[first]);
          const title = `Box ${box.number} · ${bassNote} at fret ${box.pattern[0][0]}`;
          const showOutlines = practice.shapes && (layer === 'full' || layer === 'skeleton');
          return (
            <article key={box.number} aria-label={title}
              className={`break-inside-avoid items-center gap-3 py-2 ${practice.twoColumns ? '' : 'md:flex md:py-0'}`}>
              {practice.positions && (
                <div className={`flex shrink-0 items-baseline gap-3 text-sm text-slate-400 ${practice.twoColumns ? '' : 'md:block md:w-24'}`}>
                  <h2 className="text-base font-semibold text-slate-100">Box {box.number}</h2>
                  <p className="tabular-nums">{bassNote} · fret {box.pattern[0][0]}</p>
                  {showOutlines && <span className="text-xs text-sky-300">Shape {box.primitive}</span>}
                </div>
              )}
              <ScrollableNeck title={title} {...box.fretRange}>
                <ScalePatternFretboard title={title} showTitle={false} selectedKey={scaleKey}
                  pattern={pattern} rootPositions={[]} rootPitchClassOverride={root}
                  pitchClassLabels={labels} markers={markers} showRootHalos={practice.halos}
                  colorPitchClassesOnly={practice.arpeggio ? triad : undefined}
                  otherPositionNotes={otherPositionNotes}
                  shapeOverlays={showOutlines ? box.overlays : []} numFrets={24} />
              </ScrollableNeck>
            </article>
          );
        })}
      </div>
    </section>
  );
}

export default function ModalBoxes({
  majorKey: key, onSelectKey, onSelectPentatonic, onOpenClassic, syncUrl, routeUrl,
}: ModalBoxesProps) {
  const [practice, setPractice] = useState(() => initialPractice(
    syncUrl && typeof window !== 'undefined' ? window.location.search : '', key
  ));
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [controlsOpen, setControlsOpen] = useState(true);
  const { mode, relative, layer, previous } = practice;
  const { tonic, parent } = modalKeys(key, mode, relative);
  const root = getPitchClass(tonic);
  const notes = spellMinorScaleNotes(tonic, mode.intervals);
  const degrees = getDegrees(layer, mode);
  const mirror = getMirrorMode(mode);
  const family = MODAL_FAMILIES.find(family => family.parent === mode.parent)!;
  const changed = previous && !relative ? getChangingDegrees([previous, mode]) : [];
  const update = (patch: Partial<Practice>) => setPractice(current => ({ ...current, ...patch }));

  function chooseMode(next: ModalMode) {
    if (next.id !== mode.id) update({ mode: next, previous: mode });
  }

  function changeReference(nextRelative: boolean) {
    if (relative === nextRelative) return;
    onSelectKey(nextRelative ? parent : tonic);
    update({ relative: nextRelative, previous: null });
  }

  function toggleDegree(index: number) {
    if (index === 0 || index === 4) return;
    const next = ALL.filter(i => i === index ? !degrees.includes(i) : degrees.includes(i));
    update({ layer: next.length === 7 ? 'full' : next });
  }

  useEffect(() => {
    if (!syncUrl || window.location.pathname !== '/projects/guitar/boxes/major') return;
    const search = practiceSearch(key, practice);
    const url = `${window.location.pathname}${search ? `?${search}` : ''}${window.location.hash}`;
    if (url !== `${window.location.pathname}${window.location.search}${window.location.hash}`) {
      window.history.replaceState(window.history.state, '', url);
    }
  }, [syncUrl, key, practice, routeUrl]);

  useEffect(() => {
    function shortcut(event: KeyboardEvent) {
      if (event.altKey || event.metaKey || event.ctrlKey || event.defaultPrevented ||
        event.target instanceof HTMLInputElement || event.target instanceof HTMLSelectElement ||
        event.target instanceof HTMLTextAreaElement || (event.target instanceof HTMLElement && event.target.isContentEditable)) return;
      const pressed = event.key;
      const numberMode = family.modes.find(candidate => candidate.parentDegree + 1 === Number(pressed));
      if (event.repeat && ['0', "'", '\\'].includes(pressed)) return;
      if (numberMode) chooseMode(numberMode);
      else if (pressed === '\\' && previous) chooseMode(previous);
      else if (pressed === '0') update({ layer: layer === 'full' ? 'skeleton' : 'full' });
      else if (pressed === "'") update({ arpeggio: !practice.arpeggio });
      else if (pressed === 'm' || pressed === 'M') {
        if (relative) changeReference(false);
        chooseMode(PRACTICE_MODES[pressed === 'm' ? 5 : 0]);
      } else if (/^[a-gA-G]$/.test(pressed)) {
        onSelectKey(pressed.toUpperCase() + (pressed === pressed.toUpperCase() ? '#' : ''));
      } else if (pressed === 'ArrowLeft' || pressed === 'ArrowRight') {
        const index = family.modes.findIndex(candidate => candidate.id === mode.id);
        const step = pressed === 'ArrowRight' ? 1 : -1;
        chooseMode(family.modes[(index + step + family.modes.length) % family.modes.length]);
      } else return;
      event.preventDefault();
    }
    document.addEventListener('keydown', shortcut);
    return () => document.removeEventListener('keydown', shortcut);
  });

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100">
      <div className="mx-auto max-w-[1860px] px-3 sm:px-5">
        <div className="mx-auto max-w-[1260px] py-3">
          <header className="flex flex-wrap items-center justify-between gap-2">
            <div role="group" aria-label="Box family" className="flex gap-1 rounded-lg bg-slate-950/60 p-1">
              <button type="button" className={buttonClass(true)} aria-pressed="true">Modal (7)</button>
              <button type="button" className={buttonClass()} onClick={onSelectPentatonic}>Pentatonic (5)</button>
            </div>
            <div className="hidden min-w-0 max-w-[800px] flex-1 md:block [&>svg]:min-w-0">
              <CircleOfFifthsSelector selectedKey={key} onSelectKey={onSelectKey} rootPitchClass={root}
                showSettingsButton isSettingsOpen={settingsOpen} onSettingsToggle={() => setSettingsOpen(open => !open)} />
            </div>
            <div className="flex gap-1 md:hidden">
              <select aria-label={relative ? 'Parent key' : 'Tonic'} className={buttonClass()} value={key}
                onChange={event => onSelectKey(event.target.value)}>
                {getMajorKeyOptions().map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
              </select>
              <button type="button" className={buttonClass()} aria-expanded={settingsOpen}
                onClick={() => setSettingsOpen(open => !open)}>Display</button>
            </div>
            <button type="button" className={`${buttonClass()} hidden md:block`} aria-expanded={controlsOpen}
              onClick={() => setControlsOpen(open => !open)}>
              {controlsOpen ? 'Hide controls' : 'Show controls'}
            </button>
          </header>

          {settingsOpen && (
            <div className="my-2 flex flex-wrap items-center gap-2 rounded-xl border border-slate-700 bg-slate-950/60 p-3">
              {SETTINGS.map(([id, label]) => (
                <button key={id} type="button" role="switch" aria-checked={practice[id]} className={buttonClass(practice[id])}
                  onClick={() => update({ [id]: !practice[id] })}>{label}</button>
              ))}
              <button type="button" className="px-2 text-sm text-slate-400 underline" onClick={onOpenClassic}>Classic Major tools</button>
              <p className="w-full text-xs text-slate-400">Drag each neck to line up shapes. Double-click to reset it. Use A–G for the key, 1–6 for the parent degree, ← → to cycle modes, \ to compare, 0 for two notes per string and &#39; for arpeggio colors.</p>
            </div>
          )}

            <section aria-label="Mode selection" className={`mt-2 space-y-2 ${controlsOpen ? '' : 'md:hidden'}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div role="group" aria-label="Mode relationship" className="flex gap-1">
                  <button type="button" className={buttonClass(!relative)} aria-pressed={!relative}
                    onClick={() => changeReference(false)}>Same tonic</button>
                  <button type="button" className={buttonClass(relative)} aria-pressed={relative}
                    onClick={() => changeReference(true)}>Same parent</button>
                </div>
                <p className="hidden text-sm text-slate-300 lg:block">
                  {relative ? `Keep the ${displayNote(parent)} ${mode.family.toLowerCase()} fingerings and move the root.`
                    : `Keep 1 (${displayNote(tonic)}) and 5 (${displayNote(notes[4])}) at the same frets.`}
                </p>
                <button type="button" className={buttonClass()} onClick={() => chooseMode(mirror)}>
                  Mirror <span className="text-sky-300">↔ {mirror.name}</span>
                </button>
              </div>
              <div className="hidden space-y-1 rounded-xl bg-slate-950/50 p-1.5 ring-1 ring-white/10 md:block">
                {MODAL_FAMILIES.map(row => (
                  <div role="group" aria-label={row.name} key={row.parent}
                    className="grid grid-cols-2 items-stretch gap-1 md:grid-cols-[8rem_repeat(6,minmax(0,1fr))]">
                    <h2 className={`col-span-2 self-center px-2 py-1 text-sm font-semibold md:col-span-1 ${row.parent === mode.parent ? 'text-sky-300' : 'text-slate-400'}`}>{row.name}</h2>
                    {row.modes.map(option => (
                      <button key={option.id} type="button" aria-pressed={option.id === mode.id}
                        aria-keyshortcuts={option.parent === mode.parent ? String(option.parentDegree + 1) : undefined}
                        className={`${buttonClass(option.id === mode.id)} md:[grid-column:var(--column)] md:max-xl:px-1 md:max-xl:text-xs`}
                        style={{ '--column': option.parentDegree + 2 } as React.CSSProperties}
                        onClick={() => chooseMode(option)}>
                        <span aria-hidden="true" className="mr-1.5 text-[11px] font-semibold opacity-65">{ROMAN[option.parentDegree]}</span>
                        {relative && displayNote(spellMinorScaleNotes(key, option.parentIntervals)[option.parentDegree]) + ' '}{option.name}
                      </button>
                    ))}
                  </div>
                ))}
              </div>
            </section>
        </div>

        <section aria-label="Practice controls" className="sticky top-[133px] z-20 -mx-2 border-y border-slate-700 bg-slate-900/95 px-2 py-2 backdrop-blur [.fullscreen-active_&]:top-[69px]">
          <div className="mx-auto flex max-w-[1260px] flex-wrap items-center justify-between gap-2 lg:grid lg:grid-cols-[1fr_auto_1fr]">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative rounded-md focus-within:ring-2 focus-within:ring-sky-300" aria-live="polite">
                <h1 className="text-lg font-bold leading-tight">{displayNote(tonic)} {mode.name} <span aria-hidden="true" className="text-sm text-sky-300">▾</span></h1>
                <p className="text-xs text-slate-400">{displayNote(parent)} {mode.family.toLowerCase()} · {ROMAN[mode.parentDegree]}</p>
                <select aria-label="Practice mode" className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                  value={mode.id} onChange={event => chooseMode(PRACTICE_MODES.find(option => option.id === event.target.value)!)}>
                  {MODAL_FAMILIES.map(row => (
                    <optgroup key={row.parent} label={row.name}>
                      {row.modes.map(option => (
                        <option key={option.id} value={option.id}>
                          {displayNote(modalKeys(key, option, relative).tonic)} {option.name}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </div>
              {previous && <button type="button" onClick={() => chooseMode(previous)} aria-keyshortcuts="\"
                title={`Compare with ${previous.name} (backslash)`}
                className="min-h-10 rounded px-2 text-sm text-cyan-200 hover:bg-slate-800">↔ {previous.name}</button>}
            </div>
            <div role="group" aria-label="Scale degrees" className="flex w-full justify-between gap-0.5 sm:w-auto sm:gap-1">
              {notes.map((note, degree) => {
                const color = getNoteColor(getNoteName(root + mode.intervals[degree]));
                const label = getModalDegreeLabel(mode.intervals[degree], degree);
                const visible = degrees.includes(degree);
                const fixed = degree === 0 || degree === 4;
                return (
                  <button key={degree} type="button" className={`flex min-h-11 w-10 flex-col items-center rounded-md py-1 text-xs sm:w-12 ${changed.includes(degree) ? 'ring-2 ring-cyan-200' : ''} ${visible ? 'bg-slate-800' : 'opacity-50'}`}
                    disabled={fixed || layer === 'skeleton'} aria-pressed={visible}
                    title={fixed ? 'Root and fifth stay in place' : `Toggle ${label} on every string`}
                    onClick={() => toggleDegree(degree)}>
                    <span className="flex h-6 w-6 items-center justify-center rounded-full font-bold" style={{ background: color.bg, color: color.text }}>{label}</span>
                    <span className="mt-0.5 text-slate-200">{displayNote(note)}</span>
                  </button>
                );
              })}
            </div>
            <div className="flex flex-wrap gap-1 lg:justify-self-end">
              <select aria-label="Notes to practice" className={buttonClass()} value={Array.isArray(layer) ? 'custom' : layer}
                onChange={event => update({ layer: event.target.value as Preset })}>
                {PRESETS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                {Array.isArray(layer) && <option value="custom" disabled>Custom</option>}
              </select>
              <button type="button" aria-pressed={practice.arpeggio} className={buttonClass(practice.arpeggio)}
                onClick={() => update({ arpeggio: !practice.arpeggio })} aria-keyshortcuts="'">Arpeggio colors</button>
            </div>
          </div>
          {!relative && (
            <div role="group" aria-label="One fret away" className="mx-auto mt-2 flex max-w-[1260px] items-center gap-1 overflow-x-auto whitespace-nowrap">
              <span className="mr-2 text-xs font-semibold text-slate-400">One fret away</span>
              {getOneFretMoves(mode).map(move => (
                <button key={move.mode.id} type="button" className={buttonClass()}
                  onClick={() => chooseMode(move.mode)}>
                  <span className="mr-1 font-semibold text-cyan-200">{getModalDegreeLabel(mode.intervals[move.degree], move.degree)} → {getModalDegreeLabel(move.mode.intervals[move.degree], move.degree)}</span>{' '}
                  {move.mode.name}
                </button>
              ))}
            </div>
          )}
        </section>
        <ModalBoards scaleKey={key} practice={practice} />
      </div>
    </div>
  );
}
