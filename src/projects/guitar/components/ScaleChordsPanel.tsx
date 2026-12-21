'use client';

import { useRef, useState, type CSSProperties } from 'react';
import { displayNote } from '../lib/modal-boxes';
import { getPitchClassColor } from '../lib/note-colors';
import { getBoxVoicings, harmonizeBoxes, type ScaleBox, type ScaleChord } from '../lib/scale-chords';
import CompactHorizontalFretboard from './CompactHorizontalFretboard';
import HarmonyPanel from './HarmonyPanel';
import styles from './ScaleChordsPanel.module.css';

const INVERSIONS = ['Root position', '1st inversion', '2nd inversion', '3rd inversion'];

function BoxVoicings({ chord, boxes, boxNumber, onSelectBox }: {
  chord: ScaleChord;
  boxes: ScaleBox[];
  boxNumber?: number;
  onSelectBox: (number: number) => void;
}) {
  const [position, setPosition] = useState(0);
  const positions = boxes.map(box => ({ box, voicings: getBoxVoicings(chord, box) }));
  const available = positions.filter(position => position.voicings.length);
  const current = available.find(position => position.box.number === boxNumber) ?? available[0];
  if (!current) return <p className="p-3 text-sm text-slate-300">No compact voicing fits in a single visible box.</p>;

  const { box, voicings } = current;
  const index = position % voicings.length;
  const voicing = voicings[index];
  const frets = box.pattern.flat();
  const start = Math.max(0, Math.min(...frets) - 1);
  const end = Math.max(start + 4, ...frets);
  const bass = voicing.notes[0];
  const inversion = chord.pitches.indexOf(bass);
  const name = chord.symbol + (inversion ? '/' + voicing.noteNames[0] : '');

  return (
    <div className="border-b border-slate-700 bg-slate-900/70 px-3 pb-2 pt-3">
      <div className="flex items-baseline justify-between gap-2" aria-live="polite">
        <strong className="text-lg text-white">{displayNote(name)}</strong>
        <span className="text-xs text-slate-300">{INVERSIONS[inversion]}</span>
      </div>
      <CompactHorizontalFretboard chordName={name} rootPc={chord.pitches[0]} voicing={voicing}
        boardWidth={240} fretRange={{ start, end }} scalePattern={box.pattern} showIntervalLabels={false} />
      <div className="flex items-center justify-between gap-1 text-xs">
        <span className="font-mono tracking-wide text-sky-100" title="Frets from low E to high E">
          {box.pattern.map((_, string) => voicing.frets[voicing.strings.indexOf(string)] ?? '×').join(' ')}
        </span>
        <div className="flex items-center gap-1.5 tabular-nums text-slate-300">
          <button type="button" aria-label="Previous voicing" className={styles.arrow} disabled={voicings.length === 1}
            onClick={() => setPosition((index + voicings.length - 1) % voicings.length)}>‹</button>
          <span aria-label={`Voicing ${index + 1} of ${voicings.length}`}>{index + 1} / {voicings.length}</span>
          <button type="button" aria-label="Next voicing" className={styles.arrow} disabled={voicings.length === 1}
            onClick={() => setPosition((index + 1) % voicings.length)}>›</button>
        </div>
      </div>
      <div role="group" aria-label="Scale box" className="mt-2 flex items-center gap-1 text-xs">
        <span className="mr-1 text-slate-400">Box</span>
        {positions.map(({ box: option, voicings: options }) => (
          <button type="button" key={option.number} className={styles.choice}
            aria-label={`Box ${option.number}`} aria-pressed={option === box} disabled={!options.length}
            title={`Box ${option.number} · ${options.length} voicings`}
            onClick={() => { onSelectBox(option.number); setPosition(0); }}>{option.number}</button>
        ))}
      </div>
      <p className="mt-2 flex items-center gap-1.5 text-[11px] text-slate-400">
        <span aria-hidden="true" className="h-2 w-2 rounded-full border border-sky-200/80" />
        Outlined notes show the scale box
      </p>
    </div>
  );
}

export default function ScaleChordsPanel({ tonic, selectionLabel, boxes, scale, onClose }: {
  tonic: string;
  selectionLabel: string;
  boxes: ScaleBox[];
  scale?: readonly number[];
  onClose: () => void;
}) {
  const [boxNumber, setBoxNumber] = useState<number>();
  const viewport = useRef<HTMLDivElement>(null);
  const groups = harmonizeBoxes(tonic, boxes, scale);
  const [kind, setKind] = useState('Triads');
  const [selected, setSelected] = useState<string>();
  const group = groups.find(item => item.label === kind) ?? groups[0];
  const active = group?.chords.find(chord => chord.symbol === selected) ?? group?.chords[0];

  return (
    <HarmonyPanel title="Chords" side="left" selectionLabel={selectionLabel} onClose={onClose}>
      <div ref={viewport} className="overflow-y-auto overscroll-contain">
        {groups.length > 1 && (
          <div role="group" aria-label="Chord type" className="flex gap-1 border-b border-slate-700 p-2">
            {groups.map(item => (
              <button type="button" key={item.label} className={styles.choice} aria-pressed={item === group}
                onClick={() => {
                  setKind(item.label);
                  setSelected(item.chords.find(chord => chord.pitches[0] === active.pitches[0])?.symbol);
                }}>{item.label}</button>
            ))}
          </div>
        )}
        {active ? <>
          <BoxVoicings key={active.symbol} chord={active} boxes={boxes} boxNumber={boxNumber} onSelectBox={setBoxNumber} />
          <div role="group" aria-label="Scale chords" className="space-y-1 p-2">
            {group.chords.map(chord => (
              <button key={chord.symbol} type="button" className={styles.chord}
                style={{ '--root': getPitchClassColor(chord.pitches[0]).bg } as CSSProperties}
                aria-pressed={active === chord} onClick={() => {
                  setSelected(chord.symbol);
                  if (viewport.current) viewport.current.scrollTop = 0;
                }}>
                <span className={styles.numeral}>{chord.numeral}<sup>{chord.extension}</sup></span>
                <span>
                  <strong className="block text-sm font-semibold text-slate-100">{displayNote(chord.symbol)}</strong>
                  <span className="block text-[11px] leading-4 text-slate-400">{chord.quality}</span>
                </span>
                <span className="text-right text-xs text-slate-300">{chord.names.map(displayNote).join(' · ')}</span>
              </button>
            ))}
          </div>
        </> : <p className="p-4 text-sm text-slate-300">Add more notes to form a chord.</p>}
      </div>
    </HarmonyPanel>
  );
}
