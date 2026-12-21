'use client';

import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { getMajorKeyOptions, getPitchClass } from '../lib/box-shapes';
import { STRING_NAMES } from '../lib/constants';
import { getStringThickness } from '../lib/fretboard-physics';
import { displayNote } from '../lib/modal-boxes';
import { getPitchClassColor } from '../lib/note-colors';
import { shellShapes, shellTwoFiveOne, type ShellBass, type ShellChord } from '../lib/shell-chords';
import { playChord, resumeAudioContext, stopAllSounds } from '../lib/sound';
import styles from './ShellChords.module.css';

const KEYS = getMajorKeyOptions();
const BASSES = [6, 5] as const;

function accent(pitch: number) {
  return { '--pitch': getPitchClassColor(pitch).bg } as CSSProperties;
}

function PlayIcon({ playing }: { playing: boolean }) {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
      {playing ? <rect x="3" y="3" width="10" height="10" rx="1.5" /> : <path d="M4 2 14 8 4 14Z" />}
    </svg>
  );
}

function ChordChart({ shape, firstFret, intervals }: {
  shape: ShellChord;
  firstFret: number;
  intervals: boolean;
}) {
  const { tones } = shape;
  const tab = STRING_NAMES.map((_, i) => tones.find(tone => tone.stringIndex === i)?.fret ?? '×');
  const description = displayNote(shape.chord) + ', low to high: ' + tab.join(' ') + '. ' +
    tones.map(tone => displayNote(tone.name) + ' (' + tone.interval + ')').join(', ');

  return (
    <svg className={styles.chart} viewBox="0 0 210 178" role="img" aria-label={description}
      textAnchor="middle" fontSize="15" fontWeight="600">
      <rect x="40" y="30" width="150" height="140" fill="#0a1222" />
      {[0, 1, 2, 3, 4].map(i => (
        <g key={i} transform={`translate(0 ${30 + i * 35})`}>
          <path d="M40 0H190" stroke={i === 0 && firstFret === 1 ? '#e2e8f0' : '#516179'}
            strokeWidth={i === 0 && firstFret === 1 ? 4 : 1.5} />
          {i < 4 && <text x="15" y="23" fill="#95a7c0" fontWeight="500">{firstFret + i}</text>}
        </g>
      ))}
      {tab.map((fret, i) => (
        <g key={i} transform={`translate(${40 + i * 30} 0)`}>
          <text y="18" fill={fret === '×' ? '#8a9bb4' : '#f1f5f9'} fontSize="17">{fret}</text>
          <path d="M0 30V170" stroke="#a4b3c7" strokeWidth={getStringThickness(i, 0.58)} />
        </g>
      ))}
      {tones.map(({ stringIndex, fret, pitch, name, interval }, i) => {
        const label = intervals ? interval : displayNote(name);
        const color = getPitchClassColor(pitch);
        return (
          <g key={stringIndex} transform={`translate(${40 + 30 * stringIndex} ${47.5 + 35 * (fret - firstFret)})`}>
            {i === 0 && <circle r="16" fill="#0a1222" stroke="#f1f5f9" strokeWidth="1.5" />}
            <circle r="13.5" fill={color.bg} stroke="#0a1222" />
            <text y="5" fill={color.text} fontSize={label.length > 1 ? 14 : 16} fontWeight="750">{label}</text>
          </g>
        );
      })}
    </svg>
  );
}

type Playback = { bass: ShellBass; step: number; sequence: boolean };

function useShellPlayback() {
  const [playing, setPlaying] = useState<Playback | null>(null);
  const [failed, setFailed] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  const request = useRef(0);

  const cancel = useCallback(() => {
    request.current++;
    window.clearTimeout(timer.current);
    stopAllSounds();
  }, []);

  useEffect(() => cancel, [cancel]);

  function stop() {
    cancel();
    setPlaying(null);
  }

  function play(bass: ShellBass, shapes: ShellChord[], index?: number) {
    stop();
    setFailed(false);
    if (playing?.bass === bass && (index === undefined ? playing.sequence : playing.step === index)) return;

    const id = request.current;
    const duration = 1.6;
    const sequence = index === undefined;
    function fail() {
      if (id !== request.current) return;
      stop();
      setFailed(true);
    }
    function step(i: number) {
      if (id !== request.current) return;
      try {
        playChord(shapes[i].tones, duration);
        setPlaying({ bass, step: i, sequence });
        timer.current = window.setTimeout(() => {
          if (sequence && i + 1 < shapes.length) step(i + 1);
          else setPlaying(null);
        }, duration * 1000);
      } catch {
        fail();
      }
    }

    void resumeAudioContext().then(() => step(index ?? 0), fail);
  }
  return { playing, failed, play, stop };
}

export default function ShellChords() {
  const [tonic, setTonic] = useState('C');
  const [practice, setPractice] = useState(false);
  const [intervals, setIntervals] = useState(false);
  const { playing, failed, play, stop } = useShellPlayback();

  return (
    <div className={styles.shells}>
      <div className={styles.content}>
        <header className={styles.header}>
          <div>
            <h1>Shell Chords</h1>
            <p>{practice
              ? 'Follow the D and G strings. One note holds while the other drops a fret.'
              : 'Play the circled root, third and seventh. Mute strings marked ×.'}</p>
          </div>
          <div className={styles.controls}>
            <div role="group" aria-label="Shell chord view">
              <button aria-pressed={!practice} onClick={() => { stop(); setPractice(false); }}>Shapes</button>
              <button aria-pressed={practice} onClick={() => { stop(); setPractice(true); }}>ii–V–I</button>
            </div>
            <div role="group" aria-label="Diagram labels">
              <button aria-pressed={!intervals} onClick={() => setIntervals(false)}>Note names</button>
              <button aria-pressed={intervals} onClick={() => setIntervals(true)}>Intervals</button>
            </div>
          </div>
        </header>
        <div className={styles.keys} role="group" aria-label={practice ? 'Major key' : 'Chord root'}>
          {KEYS.map(({ value, label }) => (
            <button key={value} style={accent(getPitchClass(value))} aria-pressed={value === tonic}
              onClick={() => { stop(); setTonic(value); }}>{label}</button>
          ))}
        </div>
        {failed && <p role="alert">Audio is unavailable. Check your browser’s audio settings and try again.</p>}
        <div className={styles.groups}>
          {BASSES.map(bass => {
            const shapes = practice ? shellTwoFiveOne(tonic, bass) : shellShapes(tonic, bass);
            const title = practice ? 'Strings ' + shapes.map(shape => shape.bass).join(' → ') : bass + 'th-string root';
            // Use a shared fret window so that a semitone shift is visible across cards.
            const frets = shapes.flatMap(shape => shape.tones.map(tone => tone.fret));
            const lowest = Math.min(...frets);
            const firstFret = Math.max(1, Math.max(...frets) - lowest < 2 ? lowest - 1 : lowest);
            const running = playing?.bass === bass && playing.sequence;
            const playLabel = running ? 'Stop' : practice ? 'Play ii–V–I' : 'Play all';
            return (
              <section key={bass} aria-label={title}>
                <div className={styles.groupHeader}>
                  <h2>{title}</h2>
                  <span className={styles.rule} />
                  <button onClick={() => play(bass, shapes)} aria-label={playLabel + ', ' + title}>
                    <PlayIcon playing={running} />
                    <span>{playLabel}</span>
                  </button>
                </div>
                <div className={styles.cards}>
                  {shapes.map((shape, index) => {
                    const active = playing?.bass === bass && playing.step === index;
                    const symbol = displayNote(shape.chord);
                    return (
                      <button key={index} className={styles.card} style={accent(shape.tones[0].pitch)}
                        data-playing={active} aria-label={`${active ? 'Stop' : 'Play'} ${symbol}, ${shape.bass}th-string root`}
                        onClick={() => play(bass, shapes, index)}>
                        <span className={styles.details}>
                          <span className={styles.name}>
                            {shape.numeral && <span className={styles.numeral}>{shape.numeral}</span>}
                            {symbol}
                          </span>
                          <span className={styles.quality}>{shape.quality}</span>
                          <span className={styles.tones}>
                            {shape.tones.map(tone => (
                              <span key={tone.stringIndex} style={accent(tone.pitch)}>
                                {intervals ? displayNote(tone.name) : tone.interval}
                              </span>
                            ))}
                          </span>
                          <span className={styles.listen}><PlayIcon playing={active} /></span>
                        </span>
                        <ChordChart shape={shape} firstFret={firstFret} intervals={intervals} />
                      </button>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      </div>
    </div>
  );
}
