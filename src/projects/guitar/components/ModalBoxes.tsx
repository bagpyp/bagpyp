'use client';

import React, { useEffect, useState } from 'react';
import ScalePatternFretboard, { type FretboardShapeOverlay } from './ScalePatternFretboard';
import { getMajorKeyOptions, getPitchClass, getRelativeMinorKeyFromMajor } from '../lib/box-shapes';
import {
  buildModalPosition, DEFAULT_MODAL_POSITION, displayNote, getChangingDegrees, getGeometryIntervals,
  getGeometryMode, getGeometryParent, getModalDegreeLabel, MAJOR_DEGREES, MODAL_POSITIONS,
  MODAL_PRIMITIVES, TRIAD_PRACTICE, type ModalPrimitive, type TriadQuality,
} from '../lib/modal-boxes';
import { spellMinorScaleNotes } from '../lib/minor-scales';

type Hold = TriadQuality | 'geometry';
type ModalView = {
  hold: Hold;
  position: number;
  primitive: ModalPrimitive;
  alterations: [boolean, boolean];
  tonicDegree: number;
  group: number;
  variant: number;
};

interface ModalBoxesProps {
  majorKey: string;
  onSelectKey: (key: string) => void;
  onSelectPentatonic: () => void;
  onOpenClassic: () => void;
  syncUrl: boolean;
  routeUrl?: string;
}

const TARGET_COLORS = ['#fbbf24', '#5eead4'];
const GEOMETRY_STATES = [[false, false], [true, false], [false, true], [true, true]];
const GEOMETRY_VARIANTS = Object.keys(MODAL_PRIMITIVES).flatMap(primitive =>
  GEOMETRY_STATES.map(alterations => getGeometryIntervals(primitive as ModalPrimitive, alterations))
);
const CONTROL = 'min-h-11 rounded-md border px-3 py-2 text-sm font-medium focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-300';

function buttonClass(active: boolean) {
  return `${CONTROL} ${active
    ? 'border-sky-400/70 bg-sky-400/15 text-sky-100'
    : 'border-slate-700 bg-slate-900 text-slate-300 hover:border-slate-500 hover:text-white'}`;
}

function readView(syncUrl: boolean): ModalView {
  const params = new URLSearchParams(syncUrl && typeof window !== 'undefined' ? window.location.search : '');
  const index = (field: string, max: number, fallback: number) => {
    const value = params.get(field);
    return value !== null && /^[0-9]$/.test(value) && Number(value) < max ? Number(value) : fallback;
  };
  const hold = params.get('hold');
  const position = index('box', 7, DEFAULT_MODAL_POSITION);
  const box = MODAL_POSITIONS[position];
  const primitive = params.get('primitive') as ModalPrimitive;
  const flags = index('alter', 4, 0);
  return {
    hold: hold === 'major' || hold === 'minor' ? hold : 'geometry',
    position,
    primitive: box.primitives.includes(primitive) ? primitive : box.primitive,
    alterations: [Boolean(flags & 1), Boolean(flags & 2)],
    tonicDegree: index('tonic', 7, box.tonicDegree),
    group: index('group', 3, 0),
    variant: index('variant', 3, 0),
  };
}

function positionsWhere(pattern: number[][], predicate: (string: number, index: number) => boolean): [number, number][] {
  return pattern.flatMap((row, string) => row.flatMap((fret, index): [number, number][] =>
    predicate(string, index) ? [[string, fret]] : []
  ));
}

function outlinePrimitive(pattern: number[][]): FretboardShapeOverlay[] {
  const rows = pattern.map(([left, right], string) => ({ left, right, string, rectangle: right - left > 2 }));
  const segments: (typeof rows)[] = [];
  for (const row of rows) {
    const last = segments[segments.length - 1];
    if (last?.[0].rectangle === row.rectangle) last.push(row);
    else segments.push([row]);
  }
  return segments.map((segment, index) => {
    const stroke = segment[0].rectangle ? '#ef4444' : '#60a5fa';
    const left = segment.map(({ string, left }): [number, number] => [string, left]);
    const right = segment.map(({ string, right }): [number, number] => [string, right]).reverse();
    return { id: `primitive-${index}`, points: [...left, ...right, left[0]], stroke, fill: stroke, fillOpacity: 0.3 };
  });
}

export default function ModalBoxes({ majorKey, onSelectKey, onSelectPentatonic, onOpenClassic, syncUrl, routeUrl }: ModalBoxesProps) {
  const [view, setView] = useState(() => readView(syncUrl));
  const [skeletonOnly, setSkeletonOnly] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const [showTriad, setShowTriad] = useState(false);
  const [useDegrees, setUseDegrees] = useState(true);
  const minorKey = getRelativeMinorKeyFromMajor(majorKey);
  const position = MODAL_POSITIONS[view.position];
  const { hold, primitive, alterations, tonicDegree, group, variant } = view;
  const geometry = hold === 'geometry';
  const choices = TRIAD_PRACTICE[hold === 'minor' ? 'minor' : 'major'][group];
  const intervals = geometry ? getGeometryIntervals(primitive, alterations) : choices[variant].intervals;
  const mode = geometry ? getGeometryMode(intervals, tonicDegree) : choices[variant];
  const notes = spellMinorScaleNotes(hold === 'minor' ? minorKey : majorKey, intervals);
  const tonic = notes[geometry ? tonicDegree : 0];
  const rootPc = getPitchClass(tonic);
  const modeNotes = spellMinorScaleNotes(tonic, mode.intervals);
  const parent = getGeometryParent(tonic, mode);
  const movingDegrees: readonly number[] = geometry ? MODAL_PRIMITIVES[primitive].degrees : getChangingDegrees(choices);
  const labels = Object.fromEntries(modeNotes.map((note, degree) => [
    getPitchClass(note), useDegrees ? getModalDegreeLabel(mode.intervals[degree], degree) : displayNote(note),
  ]));
  const triadPitches = [0, 2, 4].map(degree => getPitchClass(modeNotes[degree]));
  const variants = geometry ? GEOMETRY_VARIANTS : TRIAD_PRACTICE[hold].flat().map(option => option.intervals);
  const name = `${displayNote(tonic)} ${mode.name}`;
  const mirrorSource = geometry
    ? (['major', 'minor'] as const).find(quality => TRIAD_PRACTICE[quality].flat().some(option => option.id === mode.id))
    : hold;

  useEffect(() => {
    if (!syncUrl || window.location.pathname !== '/projects/guitar/boxes/major') return;
    const params = new URLSearchParams(window.location.search);
    params.delete('view');
    const update = (field: string, value: string | number, fallback: string | number) => {
      if (value === fallback) params.delete(field);
      else params.set(field, String(value));
    };
    update('key', majorKey, 'G');
    update('hold', hold, 'geometry');
    update('box', view.position, DEFAULT_MODAL_POSITION);
    update('primitive', primitive, position.primitive);
    update('alter', Number(alterations[0]) + 2 * Number(alterations[1]), 0);
    update('tonic', tonicDegree, position.tonicDegree);
    update('group', group, 0);
    update('variant', variant, 0);
    const search = params.toString();
    const url = `${window.location.pathname}${search ? `?${search}` : ''}${window.location.hash}`;
    if (url !== `${window.location.pathname}${window.location.search}${window.location.hash}`) {
      window.history.replaceState(window.history.state, '', url);
    }
  }, [syncUrl, majorKey, hold, view.position, primitive, position.primitive, alterations, tonicDegree,
    position.tonicDegree, group, variant, routeUrl]);

  function selectPosition(index: number) {
    const next = MODAL_POSITIONS[index];
    setView(current => {
      const keepPrimitive = next.primitives.includes(current.primitive);
      return {
        ...current,
        position: index,
        primitive: keepPrimitive ? current.primitive : next.primitive,
        alterations: keepPrimitive ? current.alterations : [false, false],
        tonicDegree: next.tonicDegree,
      };
    });
  }

  function mirror() {
    if (!mirrorSource) return;
    const source = TRIAD_PRACTICE[mirrorSource];
    const group = source.findIndex(row => row.some(option => option.id === mode.id));
    const variant = source[group].findIndex(option => option.id === mode.id);
    setView(current => ({ ...current, hold: mirrorSource === 'major' ? 'minor' : 'major', group, variant }));
  }

  const renderBoard = (index: number) => {
    const box = MODAL_POSITIONS[index];
    const { pattern, degrees, fretRange } = buildModalPosition(box, majorKey, intervals, variants, hold);
    const skeleton = pattern.map((row, string) => row.filter((_, note) => !movingDegrees.includes(degrees[string][note])));
    const boardPattern = skeletonOnly ? skeleton : pattern;
    const markers = skeletonOnly ? [] : movingDegrees.map((degree, index) => ({
      positions: positionsWhere(pattern, (string, dot) => degrees[string][dot] === degree),
      stroke: TARGET_COLORS[index],
      strokeWidth: 2.5,
      ringOffset: 3,
    }));

    return (
      <article key={box.number} className="min-w-0 rounded-xl border border-slate-700 bg-slate-950/60 p-2 sm:px-4">
        <h3 className="px-2 pt-1 text-sm font-medium text-slate-300">
          Box {box.number}{geometry && ` · ${box.name} position`}
        </h3>
        <ScalePatternFretboard
          title={`Box ${box.number} · ${name}`}
          showTitle={false}
          selectedKey={majorKey}
          pattern={boardPattern}
          fretRange={fretRange}
          rootPositions={[]}
          rootPitchClassOverride={rootPc}
          pitchClassLabels={labels}
          markers={markers}
          shapeOverlays={geometry && box.primitives.includes(primitive) ? outlinePrimitive(skeleton) : undefined}
          activeChordPitchClasses={showTriad ? triadPitches : undefined}
        />
      </article>
    );
  };

  return (
    <div className="min-h-screen bg-slate-900 px-3 py-4 text-slate-100 sm:px-6">
      <div className="mx-auto max-w-[1080px] space-y-4">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-bold">Modal Boxes</h1>
          <div className="flex flex-wrap items-center gap-3">
            <label className="flex shrink-0 items-center gap-2 text-sm text-slate-300">
              Key
              <select value={majorKey} className={buttonClass(false)} onChange={event => onSelectKey(event.target.value)}>
                {getMajorKeyOptions().map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
              </select>
            </label>
            <div role="group" aria-label="Box family" className="flex flex-wrap gap-1.5">
              <button type="button" className={buttonClass(true)} aria-pressed="true">Modal (7)</button>
              <button type="button" className={buttonClass(false)} onClick={onSelectPentatonic}>Pentatonic (5)</button>
            </div>
          </div>
        </header>

        <div role="group" aria-label="What stays fixed" className="flex flex-wrap gap-2">
          {([
            ['geometry', 'Hold two notes per string'],
            ['major', `Hold ${displayNote(majorKey)} major triad`],
            ['minor', `Hold ${displayNote(minorKey)} minor triad`],
          ] as const).map(([option, label]) => (
            <button key={option} type="button" className={buttonClass(hold === option)} aria-pressed={hold === option}
              onClick={() => setView(current => ({ ...current, hold: option }))}>
              {label}
            </button>
          ))}
        </div>

        <section className="space-y-3 rounded-xl border border-slate-700 bg-slate-800/55 p-3 sm:p-4" aria-label="Modal practice controls">
          <div role="group" aria-label="Box position" className="flex gap-1.5 overflow-x-auto pb-1 lg:grid lg:grid-cols-7">
            {MODAL_POSITIONS.map((box, index) => (
              <button key={box.number} type="button" className={`${buttonClass(view.position === index)} shrink-0 text-left`}
                aria-pressed={view.position === index} onClick={() => selectPosition(index)}>
                <span className="block">Box {box.number}</span>
                <span className="block text-xs text-slate-400">{box.name}{geometry && ` · ${box.primitive}`}</span>
              </button>
            ))}
          </div>

          {geometry ? (
            <div className="flex flex-wrap items-end gap-3">
              <div role="group" aria-label="Primitive" className="flex flex-wrap items-center gap-1.5">
                <span className="mr-1 text-sm text-slate-300">Primitive</span>
                {position.primitives.map(option => (
                  <button key={option} type="button" className={buttonClass(primitive === option)}
                    aria-pressed={primitive === option}
                    onClick={() => setView(current => ({ ...current, primitive: option, alterations: [false, false] }))}>
                    {option}
                  </button>
                ))}
              </div>
              <div role="group" aria-label="Move either note by one fret" className="flex flex-wrap gap-1.5">
                {MODAL_PRIMITIVES[primitive].degrees.map((degree, index) => {
                  const [from, to] = [false, true].map(enabled => {
                    const settings = index === 0 ? [enabled, false] : [false, enabled];
                    return displayNote(spellMinorScaleNotes(majorKey, getGeometryIntervals(primitive, settings))[degree]);
                  });
                  return (
                    <button key={degree} type="button" className={buttonClass(alterations[index])} aria-pressed={alterations[index]}
                      onClick={() => setView(current => ({
                        ...current,
                        alterations: index === 0 ? [!current.alterations[0], current.alterations[1]] : [current.alterations[0], !current.alterations[1]],
                      }))}>
                      <span style={{ color: TARGET_COLORS[index] }} className="mr-1" aria-hidden="true">●</span>
                      {from} → {to}
                    </button>
                  );
                })}
              </div>
              <label className="flex flex-wrap items-center gap-2 text-sm text-slate-300">
                Tonic
                <select className={buttonClass(false)} value={tonicDegree}
                  onChange={event => setView(current => ({ ...current, tonicDegree: Number(event.target.value) }))}>
                  {notes.map((note, degree) => (
                    <option key={degree} value={degree}>{displayNote(note)} {getGeometryMode(intervals, degree).name}</option>
                  ))}
                </select>
              </label>
            </div>
          ) : (
            <div className="grid gap-2 sm:grid-cols-[auto_1fr]">
              <div role="group" aria-label="Diatonic starting point" className="flex flex-wrap gap-1.5">
                {TRIAD_PRACTICE[hold].map((row, index) => (
                  <button key={row[0].id} type="button" className={buttonClass(group === index)} aria-pressed={group === index}
                    onClick={() => setView(current => ({ ...current, group: index, variant: 0 }))}>
                    {row[0].name}
                  </button>
                ))}
              </div>
              <div role="group" aria-label="Modes sharing this skeleton" className="flex flex-wrap gap-1.5 sm:border-l sm:border-slate-600 sm:pl-3">
                {choices.map((option, index) => (
                  <button key={option.id} type="button" className={buttonClass(variant === index)} aria-pressed={variant === index}
                    onClick={() => setView(current => ({ ...current, variant: index }))}>
                    {index === 0 ? `Original ${option.name}` : option.name}
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>

        <section className="space-y-2" aria-label="Practice fretboards">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div aria-live="polite">
              <h2 className="text-xl font-semibold">{name}</h2>
              <p className="text-sm text-slate-400">{geometry && `Primitive ${primitive} · `}{parent} parent scale</p>
            </div>
            <button type="button" disabled={!mirrorSource} className={`${buttonClass(false)} disabled:hidden`} onClick={mirror}>
              Mirror mode
            </button>
          </div>
          {showAll ? MODAL_POSITIONS.map((_, index) => renderBoard(index)) : renderBoard(view.position)}
          <div role="group" aria-label="Fretboard display" className="flex flex-wrap gap-1.5">
            <button type="button" className={buttonClass(skeletonOnly)} aria-pressed={skeletonOnly} onClick={() => setSkeletonOnly(!skeletonOnly)}>
              Skeleton only
            </button>
            <button type="button" className={buttonClass(showTriad)} aria-pressed={showTriad} onClick={() => setShowTriad(!showTriad)}>
              Highlight arpeggio
            </button>
            <button type="button" className={buttonClass(!useDegrees)} aria-pressed={!useDegrees} onClick={() => setUseDegrees(!useDegrees)}>
              Note names
            </button>
            <button type="button" className={buttonClass(showAll)} aria-pressed={showAll} onClick={() => setShowAll(!showAll)}>
              Show all 7 boxes
            </button>
          </div>
          <p className="text-sm text-slate-400">
            {!skeletonOnly && movingDegrees.map((degree, index) => (
              <React.Fragment key={degree}>
                <span className="mr-1" style={{ color: TARGET_COLORS[index] }}>●</span>
                <span className="mr-3">{displayNote(notes[degree])}</span>
              </React.Fragment>
            ))}
            {skeletonOnly ? 'Five fixed notes. Add the two movable notes when the fingering feels familiar.'
              : geometry ? 'Move either marked note one fret and keep the other fingers in place.'
                : 'The marked degrees can change. The tonic arpeggio stays in place.'}
          </p>
        </section>
        <button type="button" onClick={onOpenClassic} className="min-h-11 text-sm text-slate-400 underline underline-offset-4 hover:text-white">
          Classic Major tools
        </button>
      </div>
    </div>
  );
}
