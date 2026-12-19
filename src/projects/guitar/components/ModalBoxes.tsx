'use client';

import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import ChordProgressionsPanel from './ChordProgressionsPanel';
import { getProgressionsForNotes } from '../lib/progression-recommendations';
import CircleOfFifthsSelector from './CircleOfFifthsSelector';
import ScalePatternFretboard, { type FretboardMarker } from './ScalePatternFretboard';
import { getMajorKeyOptions, getNoteName, getPitchClass, normalizeMajorKeyName, type CagedForm } from '../lib/box-shapes';
import { readBoxViewUrl } from '../lib/box-view-url';
import { getModalFingerings } from '../lib/modal-fingerings';
import { DIMENSIONS } from '../lib/fretboard-dimensions';
import { getFretPosition } from '../lib/fretboard-physics';
import {
  displayNote, getChoiceTonic, getDefaultChoice, getMirrorMode, getModalDegreeLabel,
  getReferenceKey, getVoicings, MODAL_FAMILIES, MODAL_PRIMITIVES, PRACTICE_MODES,
  readModalSelection, SKELETON_CHOICES, STARTING_GRIPS, type SkeletonChoice,
} from '../lib/modal-boxes';
import { spellMinorScaleNotes } from '../lib/minor-scales';
import { getNoteColor } from '../lib/note-colors';

interface ModalBoxesProps {
  majorKey: string;
  onSelectKey: (key: string) => void;
  onSelectPentatonic: () => void;
  syncUrl: boolean;
  routeUrl?: string;
}

const PRESETS = [
  ['full', 'Full scale'], ['skeleton', 'Skeleton'], ['anchors', '1 + 5'], ['triad', 'Triad'],
] as const;
type Preset = (typeof PRESETS)[number][0];
type Layer = Preset | number[];
const TRIAD = [0, 2, 4];
const ALL = [0, 1, 2, 3, 4, 5, 6];
const FORM_BY_STRINGS: Record<string, CagedForm> = { '025': 'E', '035': 'G', '13': 'A', '14': 'C', '24': 'D' };

function getMoving(choice: SkeletonChoice) {
  return MODAL_PRIMITIVES[choice.primitive].degrees.map(index => (index - choice.degree + 7) % 7);
}

function getDegrees(layer: Layer, choice: SkeletonChoice) {
  if (Array.isArray(layer)) return layer;
  if (layer === 'anchors') return [0, 4];
  if (layer === 'triad') return TRIAD;
  if (layer === 'skeleton') return ALL.filter(index => !getMoving(choice).includes(index));
  return ALL;
}

function readLayer(params: URLSearchParams): Layer {
  const value = params.get('tones') ?? '';
  if (value === 'pentatonic') return 'skeleton';
  if (/^[1-7]+$/.test(value)) return ALL.filter(index => value.includes(String(index + 1)));
  return PRESETS.find(([id]) => id === value)?.[0] ?? 'full';
}

function initialPractice(search: string, key: string) {
  const { choice } = readModalSelection(search, key);
  const settings = readBoxViewUrl(search);
  const params = new URLSearchParams(search);
  return {
    choice, parallel: params.get('lock') === 'tonic', layer: readLayer(params),
    previous: null as { choice: SkeletonChoice; key: string } | null,
    labels: settings.labels, shapes: settings.shapes, halos: settings.halos,
    positions: settings.positionLabels, others: settings.otherPositions,
    progressions: settings.progressions, arpeggio: settings.arpeggioColors, twoColumns: settings.twoColumns,
  };
}

type Practice = ReturnType<typeof initialPractice>;

function practiceSearch(key: string, practice: Practice) {
  const params = new URLSearchParams();
  const { choice, layer } = practice;
  const { mode } = choice;
  if (key !== 'G') params.set('key', key);
  if (mode.parent !== 'diatonic') params.set('parent', mode.parent);
  if (mode !== PRACTICE_MODES[0]) params.set('mode', mode.slug);
  if (choice !== getDefaultChoice(mode)) {
    params.set('skeleton', choice.primitive);
    params.set('variation', String(choice.variation));
  }
  if (practice.parallel) params.set('lock', 'tonic');
  if (layer !== 'full') params.set('tones', Array.isArray(layer) ? layer.map(index => index + 1).join('') : layer);
  if (!practice.labels) params.set('labels', '0');
  if (!practice.shapes) params.set('shapes', '0');
  if (!practice.halos) params.set('halos', '0');
  if (!practice.positions) params.set('position-labels', '0');
  if (practice.others) params.set('other-positions', '1');
  if (practice.progressions) params.set('panels', 'progressions');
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
// Only reframe when the viewport or the key changes. All variations on a skeleton use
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

function ModalBoards({ reference, tonic, practice }: { reference: string; tonic: string; practice: Practice }) {
  const { choice, layer, others } = practice;
  const { mode, primitive, degree, altered } = choice;
  const root = getPitchClass(tonic);
  const boxes = useMemo(() => getModalFingerings(reference, primitive, altered), [reference, primitive, altered]);
  const degrees = getDegrees(layer, choice);
  const moving = getMoving(choice);
  const notes = spellMinorScaleNotes(tonic, mode.intervals);
  const labels = Object.fromEntries(mode.intervals.map((interval, index) => [
    (root + interval) % 12, practice.labels ? getModalDegreeLabel(interval, index) : displayNote(notes[index]),
  ]));
  const triad = TRIAD.map(index => (root + mode.intervals[index]) % 12);
  const modalDegree = (index: number) => (index - degree + 7) % 7;
  const patterns = boxes.map(box => box.pattern.map((row, string) =>
    row.filter((_, i) => degrees.includes(modalDegree(box.degrees[string][i])))));
  const union = others ? patterns[0].map((_, string) =>
    [...new Set(patterns.flatMap(pattern => pattern[string]))]) : [];

  return (
    <section aria-label="Five skeleton positions">
      <p id="modal-neck-instructions" className="sr-only">Scroll or drag to position this fretboard. Double-click to reset.</p>
      <div className={`pb-4 ${practice.twoColumns ? 'gap-x-5 lg:columns-2' : ''}`}>
        {boxes.map((box, index) => {
          const pattern = patterns[index];
          const otherPositionNotes = union.flatMap((row, stringIdx) => row
            .filter(fret => !pattern[stringIdx].includes(fret)).map(fret => ({ stringIdx, fret })));
          const markers: FretboardMarker[] = moving.filter(d => degrees.includes(d)).map(d => ({
            stroke: '#a5f3fc', strokeWidth: 3, ringOffset: 4,
            positions: box.pattern.flatMap((row, string) => row.flatMap((fret, i): [number, number][] =>
              modalDegree(box.degrees[string][i]) === d ? [[string, fret]] : [])),
          }));
          const bassNote = displayNote(notes[modalDegree(box.degrees[0][0])]);
          const title = `Box ${box.number} · ${bassNote} at fret ${box.pattern[0][0]}`;
          const rootStrings = box.degrees.flatMap((row, i) => row.includes(degree) ? [i] : []).join('');
          const form = !moving.includes(0) && FORM_BY_STRINGS[rootStrings];
          const showOutlines = practice.shapes && ALL.every(d => moving.includes(d) || degrees.includes(d));
          return (
            <article key={box.number} aria-label={title}
              className={`break-inside-avoid items-center gap-3 py-2 ${practice.twoColumns ? '' : 'md:flex md:py-0'}`}>
              {practice.positions && (
                <div className={`flex shrink-0 items-baseline gap-3 text-sm text-slate-400 ${practice.twoColumns ? '' : 'md:block md:w-24'}`}>
                  <h2 className="text-base font-semibold text-slate-100">Box {box.number}</h2>
                  <p className="tabular-nums">{bassNote} · fret {box.pattern[0][0]}</p>
                </div>
              )}
              <ScrollableNeck title={title} {...box.fretRange}>
                <ScalePatternFretboard title={title} showTitle={false} selectedKey={reference}
                  positionLabel={practice.positions && form ? { number: box.number, form } : undefined}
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

function fixedNotes(tonic: string, choice: SkeletonChoice) {
  return spellMinorScaleNotes(tonic, choice.mode.intervals)
    .filter((_, i) => !getMoving(choice).includes(i)).map(displayNote).join(' ');
}

function choiceId(c: SkeletonChoice) {
  return [c.primitive, c.degree, c.variation].join('-');
}

export default function ModalBoxes({
  majorKey: key, onSelectKey, onSelectPentatonic, syncUrl, routeUrl,
}: ModalBoxesProps) {
  const [practice, setPractice] = useState(() => initialPractice(
    syncUrl && typeof window !== 'undefined' && window.location.pathname === '/projects/guitar/boxes/major'
      ? window.location.search : '', key
  ));
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [controlsOpen, setControlsOpen] = useState(true);
  const { choice, parallel, layer, previous } = practice;
  const { mode, primitive, degree } = choice;
  const reference = getReferenceKey(key, choice);
  const tonic = parallel ? key : getChoiceTonic(reference, choice);
  const root = getPitchClass(tonic);
  const notes = spellMinorScaleNotes(tonic, mode.intervals);
  const degrees = getDegrees(layer, choice);
  const moving = getMoving(choice);
  const fixed = ALL.filter(d => !moving.includes(d));
  const voicings = getVoicings(choice);
  const available = voicings.filter((c): c is SkeletonChoice => !!c);
  const mirror = getMirrorMode(mode);
  const tonicFor = (c: SkeletonChoice) => parallel ? key : getChoiceTonic(reference, c);
  const update = (patch: Partial<Practice>) => setPractice(current => ({ ...current, ...patch }));
  const grip = STARTING_GRIPS.find(g => g.primitive === primitive && g.degree === degree);
  const bridge = STARTING_GRIPS.filter(g => g !== grip).flatMap(getVoicings)
    .find(c => c?.mode === mode && c.primitive !== primitive);

  // In the fixed-shape view every option in a parent group shares the same
  // twelve dots. Y also lists the eight modes which need a change of skeleton.
  const local = SKELETON_CHOICES.filter(c => c.primitive === primitive);
  const other = PRACTICE_MODES.filter(m => !local.some(c => c.mode === m)).map(getDefaultChoice);
  const groups = parallel ? MODAL_FAMILIES.map(family => ({
    name: family.name,
    choices: family.modes.map(m => available.find(c => c.mode === m) ?? getDefaultChoice(m)),
  })) : [0, 1, 2, 3].map(variation => {
    const choices = local.filter(c => c.variation === variation);
    const first = choices[0];
    const parent = spellMinorScaleNotes(tonicFor(first), first.mode.intervals)[(7 - first.mode.parentDegree) % 7];
    return { name: `${displayNote(parent)} ${first.mode.family.toLowerCase()}`, choices };
  });
  if (!parallel && other.length) groups.push({ name: 'Change skeleton', choices: other });

  function choose(next: SkeletonChoice, nextKey = tonicFor(next), nextLayer: Layer = layer) {
    const normalizedKey = normalizeMajorKeyName(nextKey);
    if (next !== choice || normalizedKey !== key) {
      update({ choice: next, previous: { choice, key }, layer: nextLayer });
      if (normalizedKey !== key) onSelectKey(normalizedKey);
    } else update({ layer: nextLayer });
  }

  function selectGrip(start: SkeletonChoice) {
    const match = parallel && getVoicings(start).find(c => c?.mode === mode);
    choose(match || start, tonicFor(start), layer === 'skeleton' ? 'skeleton' : 'full');
  }

  function toggleDegree(d: number, next = choice) {
    const show = next !== choice || !degrees.includes(d);
    const selected = ALL.filter(i => i === d ? show : degrees.includes(i));
    if (!selected.length) return;
    const nextLayer = selected.length === 7 ? 'full' :
      selected.length === 5 && fixed.every(i => selected.includes(i)) ? 'skeleton' : selected;
    choose(next, key, nextLayer);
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
      if (event.repeat && ['0', "'", '\\'].includes(pressed)) return;
      if (pressed === '\\' && previous) choose(previous.choice, previous.key);
      else if (pressed === '0') update({ layer: layer === 'full' ? 'skeleton' : 'full' });
      else if (pressed === "'") update({ arpeggio: !practice.arpeggio });
      else if (pressed === 'm' || pressed === 'M') choose(STARTING_GRIPS[pressed === 'm' ? 2 : 1], key);
      else if (/^[a-gA-G]$/.test(pressed)) {
        const next = pressed.toUpperCase() + (pressed === pressed.toUpperCase() ? '#' : '');
        onSelectKey(next);
        update({ previous: null });
      } else if (/^[1-6]$/.test(pressed)) {
        const next = PRACTICE_MODES.find(m => m.parent === mode.parent && m.parentDegree === Number(pressed) - 1);
        if (next) choose(available.find(c => c.mode === next) ?? getDefaultChoice(next), key);
      } else if (pressed === 'ArrowLeft' || pressed === 'ArrowRight') {
        const step = pressed === 'ArrowRight' ? 1 : -1;
        choose(available[(available.indexOf(choice) + step + available.length) % available.length], key, 'full');
      } else return;
      event.preventDefault();
    }
    document.addEventListener('keydown', shortcut);
    return () => document.removeEventListener('keydown', shortcut);
  });

  function noteButton(d: number, target: SkeletonChoice, id: string) {
    const interval = target.mode.intervals[d];
    const color = getNoteColor(getNoteName(root + interval));
    const note = displayNote(spellMinorScaleNotes(tonic, target.mode.intervals)[d]);
    const label = getModalDegreeLabel(interval, d);
    const active = target === choice && degrees.includes(d);
    const locked = active && (d === 0 || d === 4);
    return (
      <button key={id} type="button" aria-pressed={active} disabled={locked}
        className={`flex min-h-12 flex-1 flex-col items-center justify-center rounded-md px-0.5 text-xs sm:w-11 sm:flex-none ${active
          ? moving.includes(d) ? 'bg-cyan-950 ring-1 ring-cyan-200' : 'bg-slate-800'
          : 'opacity-50 hover:bg-slate-800 hover:opacity-100'}`}
        title={locked ? 'Root and fifth stay in place' : target === choice ? `Toggle ${label}` : target.mode.name}
        onClick={() => toggleDegree(d, target)}>
        <span className="flex h-6 w-6 items-center justify-center rounded-full font-bold"
          style={{ background: color.bg, color: color.text }}>{label}</span>
        <span className="mt-0.5 text-slate-100">{note}</span>
      </button>
    );
  }

  function changeKey(next: string) {
    onSelectKey(next);
    update({ previous: null });
  }

  const parent = displayNote(notes[(7 - mode.parentDegree) % 7]);
  const modeName = displayNote(tonic) + ' ' + mode.name;
  return (
    <div className="min-h-screen bg-slate-900 text-slate-100">
      <div className="mx-auto max-w-[1860px] px-3 sm:px-5">
        <div className="mx-auto max-w-[1260px] py-3">
          <header className="flex flex-wrap items-center justify-between gap-2">
            <div role="group" aria-label="Box family" className="flex gap-1 rounded-lg bg-slate-950/60 p-1">
              <button type="button" className={buttonClass()} onClick={onSelectPentatonic}>Pentatonic (5)</button>
              <button type="button" className={buttonClass(true)} aria-pressed="true">Skeletons (5)</button>
            </div>
            <div className="hidden min-w-0 max-w-[800px] flex-1 md:block [&>svg]:min-w-0">
              <CircleOfFifthsSelector selectedKey={key} onSelectKey={changeKey} rootPitchClass={root}
                showSettingsButton isSettingsOpen={settingsOpen} onSettingsToggle={() => setSettingsOpen(open => !open)} />
            </div>
            <div className="flex gap-1 md:hidden">
              <select aria-label="Tonic" className={buttonClass()} value={key}
                onChange={event => changeKey(event.target.value)}>
                {getMajorKeyOptions().map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
              </select>
              <button type="button" className={buttonClass()} aria-expanded={settingsOpen}
                onClick={() => setSettingsOpen(open => !open)}>Display</button>
            </div>
            <button type="button" className={buttonClass(practice.progressions)} aria-pressed={practice.progressions}
              onClick={() => update({ progressions: !practice.progressions })}>Chord Progressions</button>
            <button type="button" className={buttonClass()} aria-expanded={controlsOpen}
              onClick={() => { setControlsOpen(open => !open); setSettingsOpen(false); }}>
              {controlsOpen ? 'Hide controls' : 'Show controls'}
            </button>
          </header>

          {settingsOpen && (
            <div className="my-2 flex flex-wrap items-center gap-2 rounded-xl border border-slate-700 bg-slate-950/60 p-3">
              {SETTINGS.map(([id, label]) => (
                <button key={id} type="button" role="switch" aria-checked={practice[id]} className={buttonClass(practice[id])}
                  onClick={() => update({ [id]: !practice[id] })}>{label}</button>
              ))}
              <p className="w-full text-xs text-slate-300">Drag each neck independently. Double-click to reset. Use A–G for the tonic, 1–6 for the parent degree, ← → for variations, \ to compare, 0 for the skeleton and &#39; for arpeggio colors.</p>
            </div>
          )}

          <section aria-label="Skeleton selection" className={`mt-1 space-y-2 ${controlsOpen ? '' : 'hidden'}`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div role="group" aria-label="Mode relationship" className="flex gap-1">
                <button type="button" className={buttonClass(!parallel)} aria-pressed={!parallel}
                  onClick={() => update({ parallel: false })}>Same shapes</button>
                <button type="button" className={buttonClass(parallel)} aria-pressed={parallel}
                  onClick={() => update({ parallel: true })}>Same tonic</button>
              </div>
              <p className="hidden text-sm text-slate-300 lg:block">
                {parallel ? `Start each skeleton on ${displayNote(tonic)}.`
                  : `Explore the relative roots of the ${displayNote(reference)} major shapes.`}
              </p>
              <div className="flex flex-wrap gap-1">
                {bridge && <button type="button" className={buttonClass()} onClick={() => choose(bridge, key)}>
                  <span className="text-cyan-200">{primitive} ↔ {bridge.primitive}</span> · Keep {modeName}
                </button>}
                <button type="button" className={buttonClass()} onClick={() => choose(getDefaultChoice(mirror), key)}>
                  Mirror <span className="text-sky-300">↔ {mirror.name}</span>
                </button>
              </div>
            </div>

            <div role="group" aria-label="Starting skeletons" className="grid grid-cols-2 gap-1.5 md:grid-cols-4">
              {STARTING_GRIPS.map(start => {
                const active = grip === start;
                const name = `${displayNote(tonicFor(start))} ${start.mode.intervals[2] === 4 ? 'major' : 'minor'}`;
                return (
                  <button type="button" key={choiceId(start)} aria-pressed={active}
                    aria-label={`${start.primitive} · ${name}`}
                    className={`flex items-center justify-start gap-2 rounded-lg border px-2 py-2 text-left sm:gap-3 sm:px-3 ${active
                      ? 'border-sky-400 bg-sky-950/80 text-white' : 'border-slate-700 bg-slate-800/70 text-slate-200 hover:bg-slate-700'}`}
                    onClick={() => selectGrip(start)}>
                    <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-lg font-semibold ${active
                      ? 'bg-sky-400 text-slate-950' : 'bg-slate-900 text-sky-300'}`}>{start.primitive}</span>
                    <span>
                      <span className="block text-sm font-semibold">{name}</span>
                      <span className="mt-0.5 block text-xs text-slate-300">{fixedNotes(tonicFor(start), start)}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </section>
        </div>

        <section aria-label="Practice controls" className={`sticky top-[133px] z-20 -mx-2 border-y border-slate-700 bg-slate-900/95 px-2 py-2 backdrop-blur [.fullscreen-active_&]:top-[69px] ${controlsOpen ? '' : 'hidden'}`}>
          <div className="mx-auto max-w-[1260px]">
            <div className="flex flex-wrap items-center justify-between gap-2 lg:grid lg:grid-cols-[1fr_auto_1fr]">
              <div className="relative rounded-md focus-within:ring-2 focus-within:ring-sky-300 lg:w-56" aria-live="polite">
                <h1 className="text-lg font-bold leading-tight">{modeName} <span aria-hidden="true" className="text-sm text-sky-300">▾</span></h1>
                <p className="text-xs text-slate-300">{parent} {mode.family.toLowerCase()} · <span className="text-sky-300">All 18 modes</span></p>
                <select aria-label="Practice mode" className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                  value={choiceId(choice)} onChange={event => {
                    const next = SKELETON_CHOICES.find(c => choiceId(c) === event.target.value);
                    if (next) choose(next, tonicFor(next), 'full');
                  }}>
                  {groups.map(row => (
                    <optgroup key={row.name} label={row.name}>
                      {row.choices.map(c => <option key={choiceId(c)} value={choiceId(c)}>
                        {displayNote(tonicFor(c))} {c.mode.name}{c.primitive !== primitive ? ` · ${c.primitive}` : ''}
                      </option>)}
                    </optgroup>
                  ))}
                </select>
              </div>
              <div className="order-last flex w-full items-end gap-2 sm:w-auto sm:gap-4 lg:order-none">
                <div className="flex-[5] sm:flex-none">
                  <p className="mb-1 text-xs font-medium text-slate-300">{primitive} · Fixed five</p>
                  <div role="group" aria-label="Fixed five" className="flex gap-0.5 sm:gap-1">
                    {fixed.map(d => noteButton(d, choice, String(d)))}
                  </div>
                </div>
                {moving.map((d, i) => {
                  const bit = 1 << i;
                  const pair = [voicings[choice.variation & ~bit], voicings[choice.variation | bit]];
                  return (
                    <div key={d} className="flex-[2] sm:w-[92px] sm:flex-none">
                      <p className="mb-1 text-xs font-medium text-cyan-200">{pair.every(Boolean) ? `Add ${d + 1}` : `Held ${d + 1}`}</p>
                      <div role="group" aria-label={`Degree ${d + 1}`} className="flex gap-0.5 sm:gap-1">
                        {pair.map((next, i) => next ? noteButton(d, next, String(i)) : null)}
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="flex flex-wrap items-center gap-1 lg:justify-self-end lg:justify-end">
                <select aria-label="Notes to practice" className={buttonClass()} value={Array.isArray(layer) ? 'custom' : layer}
                  onChange={event => update({ layer: event.target.value as Preset })}>
                  {PRESETS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                  {Array.isArray(layer) && <option value="custom" disabled>Custom</option>}
                </select>
                <button type="button" aria-pressed={practice.arpeggio} className={buttonClass(practice.arpeggio)}
                  onClick={() => update({ arpeggio: !practice.arpeggio })} aria-keyshortcuts="'">Arpeggio<span className="hidden lg:inline"> colors</span></button>
              </div>
            </div>
            <div className="mt-2 flex items-center gap-1">
              <div role="group" aria-label="Modes on this skeleton" className="grid flex-1 grid-cols-2 gap-1 sm:flex sm:flex-wrap">
                {available.map(c => <button key={choiceId(c)} type="button"
                  className={`${buttonClass(c === choice && layer === 'full')} max-sm:px-1 max-sm:text-xs`} aria-pressed={c === choice && layer === 'full'}
                  onClick={() => choose(c, key, 'full')}>{c.mode.name}</button>)}
              </div>
              {previous && <button type="button" onClick={() => choose(previous.choice, previous.key, 'full')} aria-keyshortcuts="\"
                title="Compare with previous mode (backslash)"
                aria-label={`Compare with ${displayNote(previous.key)} ${previous.choice.mode.name}`}
                className="min-h-10 rounded px-2 text-sm text-cyan-200 hover:bg-slate-800">↔ <span className="hidden md:inline">{displayNote(previous.key)} {previous.choice.mode.name}</span></button>}
            </div>
          </div>
        </section>
        <div className="relative mx-auto max-w-[1260px]">
          {practice.progressions && (
            <div className="mb-4 min-[2000px]:absolute min-[2000px]:bottom-0 min-[2000px]:left-[calc(100%+12px)] min-[2000px]:top-0 min-[2000px]:mb-0 min-[2000px]:w-[340px]">
            <ChordProgressionsPanel
              selectionLabel={layer === 'full' ? modeName : `${modeName} · ${degrees.map(d => displayNote(notes[d])).join(' ')}`}
              progressions={getProgressionsForNotes(tonic, degrees.map(d => mode.intervals[d]),
                moving.filter(d => degrees.includes(d)).map(d => mode.intervals[d]))}
              onClose={() => update({ progressions: false })}
            />
            </div>
          )}
          <ModalBoards reference={reference} tonic={tonic} practice={practice} />
        </div>
      </div>
    </div>
  );
}
