'use client';

import { useState, type CSSProperties } from 'react';
import { displayNote } from '../lib/modal-boxes';
import { getPitchClassColor } from '../lib/note-colors';
import type { ChordVoicing } from '../lib/progression-voicings';
import { getBoxVoicings, harmonizeBoxes, type ScaleBox, type ScaleChord } from '../lib/scale-chords';
import CompactHorizontalFretboard from './CompactHorizontalFretboard';
import HarmonyPanel from './HarmonyPanel';
import styles from './ScaleChordsPanel.module.css';

const INVERSIONS = ['Root position', '1st inversion', '2nd inversion', '3rd inversion'];

function ChordDiagram({ chord, box, voicings, fallback }: {
  chord: ScaleChord;
  box: ScaleBox;
  voicings: ChordVoicing[];
  fallback: boolean;
}) {
  const [position, setPosition] = useState(0);
  const [large, setLarge] = useState(false);
  const index = voicings.length ? position % voicings.length : 0;
  const voicing = voicings[index];
  const frets = box.pattern.flat();
  const start = Math.max(0, Math.min(...frets) - 1);
  const end = Math.max(start + 4, ...frets);
  const inversion = voicing ? chord.pitches.indexOf(voicing.notes[0]) : 0;
  const bass = inversion ? '/' + voicing.noteNames[0] : '';
  const symbol = displayNote(chord.symbol);
  const notes = chord.names.map(displayNote).join(' · ');

  return (
    <article className={styles.card} data-large={large} aria-label={symbol}
      style={{ '--root': getPitchClassColor(chord.pitches[0]).bg } as CSSProperties}>
      <button type="button" className={styles.diagram} aria-expanded={large}
        aria-label={`${large ? 'Shrink' : 'Enlarge'} ${symbol} diagram`}
        title={`${chord.quality} · ${notes} · Box ${box.number}`}
        onClick={event => {
          const card = event.currentTarget.closest('article');
          setLarge(!large);
          requestAnimationFrame(() => card?.scrollIntoView?.({ block: 'nearest' }));
        }}>
        <span className={styles.heading}>
          <span className={styles.numeral}>{chord.numeral}<sup>{chord.extension}</sup></span>
          <span><strong>{symbol}</strong>{bass && <span className="text-slate-400">{displayNote(bass)}</span>}</span>
          <span className={styles.quality}>{chord.quality}</span>
        </span>
        {voicing ? (
          <CompactHorizontalFretboard chordName={chord.symbol + bass} rootPc={chord.pitches[0]}
            voicing={voicing} boardWidth={large ? 208 : 156} fretRange={{ start, end }}
            scalePattern={box.pattern} showIntervalLabels={false} />
        ) : <span className="block p-2 text-xs text-slate-300">No compact voicing fits a visible box.</span>}
        <span className={styles.description}>
          <span>{notes}</span>
          {voicing && <span>{INVERSIONS[inversion]}</span>}
        </span>
      </button>
      {fallback && <p className="text-center text-xs text-sky-200">Fits box {box.number}</p>}
      {voicing && (
        <div className={styles.controls}>
          <button type="button" aria-label={`Previous voicing for ${symbol}`} className={styles.arrow}
            disabled={voicings.length === 1} onClick={() => setPosition((index + voicings.length - 1) % voicings.length)}>‹</button>
          <span className={styles.tab} title="Frets from low E to high E">
            {box.pattern.map((_, string) => voicing.frets[voicing.strings.indexOf(string)] ?? '×').join(' ')}
          </span>
          <span aria-live="polite" aria-label={`Voicing ${index + 1} of ${voicings.length}`}>{index + 1} / {voicings.length}</span>
          <button type="button" aria-label={`Next voicing for ${symbol}`} className={styles.arrow}
            disabled={voicings.length === 1} onClick={() => setPosition((index + 1) % voicings.length)}>›</button>
        </div>
      )}
    </article>
  );
}

function DiagramKey() {
  return (
    <div className={styles.legend}>
      <span><span className="border-amber-400" />Chord root</span>
      <span><span className="border-sky-200" />Scale box</span>
      <p>Tap to resize.</p>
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
  const [kind, setKind] = useState('Triads');
  const groups = harmonizeBoxes(tonic, boxes, scale);
  const group = groups.find(item => item.label === kind) ?? groups[0];
  const positions = boxes.map(box => ({
    box,
    shapes: group?.chords.map(chord => getBoxVoicings(chord, box)) ?? [],
  }));
  const current = positions.find(({ box }) => box.number === boxNumber) ?? positions[0];

  return (
    <HarmonyPanel title="Chords" side="left" selectionLabel={selectionLabel} onClose={onClose}>
      {group && current ? (
        <div className={styles.viewport}>
          <div className={styles.toolbar}>
            {groups.length > 1 && (
              <div role="group" aria-label="Chord type">
                {groups.map(item => (
                  <button type="button" key={item.label} className={styles.choice} aria-pressed={item === group}
                    onClick={() => setKind(item.label)}>{item.label}</button>
                ))}
              </div>
            )}
            <div role="group" aria-label="Scale box">
              <span className="mr-1 text-xs text-slate-400">Box</span>
              {positions.map(({ box, shapes }) => (
                <button type="button" key={box.number} className={styles.choice}
                  aria-label={`Box ${box.number}`} aria-pressed={current.box === box}
                  disabled={!shapes.some(options => options.length)}
                  onClick={() => setBoxNumber(box.number)}>{box.number}</button>
              ))}
            </div>
          </div>
          <div role="group" aria-label="Scale chords" className={styles.grid}>
            {group.chords.map((chord, i) => {
              // Keep the degree visible even if only a different box has a playable grip.
              const position = current.shapes[i].length ? current
                : positions.find(item => item.shapes[i].length) ?? current;
              return (
                <ChordDiagram key={`${chord.symbol}-${position.box.number}`} chord={chord}
                  box={position.box} voicings={position.shapes[i]} fallback={position !== current} />
              );
            })}
            {group.chords.length === 7 && <DiagramKey />}
          </div>
          {group.chords.length !== 7 && <DiagramKey />}
        </div>
      ) : <p className="p-4 text-sm text-slate-300">Add more notes to form a chord.</p>}
    </HarmonyPanel>
  );
}
