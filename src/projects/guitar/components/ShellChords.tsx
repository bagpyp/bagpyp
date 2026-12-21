'use client';

import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { getNoteName } from '../lib/box-shapes';
import { CHORD_FORMULAS } from '../lib/chord-types';
import { STRING_NAMES } from '../lib/constants';
import { getStringThickness } from '../lib/fretboard-physics';
import { displayNote } from '../lib/modal-boxes';
import { getPitchClassColor } from '../lib/note-colors';
import {
  SHELL_OPTIONS, STANDARDS, addedNote, alteredFifths, shellExtensions, shellShapes, shellTwoFiveOne, standardPhrases,
  type Cadence, type ShellAddition, type ShellBass, type ShellChord, type Standard,
} from '../lib/shell-chords';
import CircleOfFifthsSelector from './CircleOfFifthsSelector';
import styles from './ShellChords.module.css';

const VIEWS = ['Shapes', 'Dim & Aug', 'Extensions', 'ii–V–I', 'Standards'] as const;
type View = typeof VIEWS[number];
const BASSES = [6, 5] as const;
type Choices = (ShellAddition | undefined)[];

function accent(pitch: number) {
  return { '--pitch': getPitchClassColor(pitch).bg } as CSSProperties;
}

function ChordChart({ shape, row, intervals }: {
  shape: ShellChord;
  row: ShellChord[];
  intervals: boolean;
}) {
  const { tones } = shape;
  const { firstFret, rows } = fretWindow(shape, row);
  const bottom = 30 + rows * 35;
  const tab = STRING_NAMES.map((_, i) => tones.find(tone => tone.stringIndex === i)?.fret ?? '×');
  const description = displayNote(shape.chord) + ', low to high: ' + tab.join(' ') + '. ' +
    tones.map(tone => displayNote(tone.name) + ' (' + tone.interval + ')').join(', ');

  return (
    <svg className={styles.chart} viewBox={`0 0 210 ${bottom + 8}`} role="img" aria-label={description}
      textAnchor="middle" fontSize="15" fontWeight="600">
      <rect x="40" y="30" width="150" height={rows * 35} fill="#0a1222" />
      {Array.from({ length: rows + 1 }, (_, i) => (
        <g key={i} transform={`translate(0 ${30 + i * 35})`}>
          <path d="M40 0H190" stroke={i === 0 && firstFret === 1 ? '#e2e8f0' : '#516179'}
            strokeWidth={i === 0 && firstFret === 1 ? 4 : 1.5} />
          {i < rows && <text x="15" y="23" fill="#95a7c0" fontWeight="500">{firstFret + i}</text>}
        </g>
      ))}
      {tab.map((fret, i) => (
        <g key={i} transform={`translate(${40 + i * 30} 0)`}>
          <text y="18" fill={fret === '×' ? '#8a9bb4' : '#f1f5f9'} fontSize="17">{fret}</text>
          <path d={`M0 30V${bottom}`} stroke="#a4b3c7" strokeWidth={getStringThickness(i, 0.58)} />
        </g>
      ))}
      {tones.map(({ stringIndex, fret, pitch, name, interval }, i) => {
        const label = intervals ? interval : displayNote(name);
        const color = getPitchClassColor(pitch);
        return (
          <g key={stringIndex} transform={`translate(${40 + 30 * stringIndex} ${47.5 + 35 * (fret - firstFret)})`}>
            {i === 0 && <circle r="16" fill="#0a1222" stroke="#f1f5f9" strokeWidth="1.5" />}
            {(i === 3 || interval === '♭5' || interval === '♯5') && <circle r="16" fill="#0a1222" stroke="#7dd3fc" strokeWidth="1.75" strokeDasharray="4 2" />}
            <circle r="13.5" fill={color.bg} stroke="#0a1222" />
            <text y="5" fill={color.text} fontSize={label.length > 2 ? 11 : label.length > 1 ? 14 : 16} fontWeight="750">{label}</text>
          </g>
        );
      })}
    </svg>
  );
}

function KeySelector({ tonic, onChange }: { tonic: string; onChange: (key: string) => void }) {
  const keys = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const strip = keys.current;
    const selected = strip?.querySelector('[aria-pressed=true]');
    if (!strip || !selected) return;
    const { left, width } = selected.getBoundingClientRect();
    strip.scrollLeft += left - strip.getBoundingClientRect().left + (width - strip.clientWidth) / 2;
  }, [tonic]);

  return (
    <div className={styles.keys} role="group" aria-label="Key" ref={keys}>
      <CircleOfFifthsSelector selectedKey={tonic} onSelectKey={onChange} />
    </div>
  );
}

function Tones({ shape, intervals }: { shape: ShellChord; intervals: boolean }) {
  return (
    <div className={styles.tones}>
      {shape.tones.map(tone => (
        <span key={tone.stringIndex} style={accent(tone.pitch)}>
          {intervals ? displayNote(tone.name) : tone.interval}
        </span>
      ))}
    </div>
  );
}

// Align the fret lines across nearby grips. Cap the chart at five frets
// when the whole phrase travels farther than a single hand position.
function fretWindow(shape: ShellChord, row: ShellChord[]) {
  let frets = row.flatMap(item => item.tones.map(tone => tone.fret));
  if (Math.max(...frets) - Math.min(...frets) > 4) frets = shape.tones.map(tone => tone.fret);
  const low = Math.min(...frets);
  const span = Math.max(...frets) - low;
  return { firstFret: Math.max(1, span < 2 ? low - 1 : low), rows: Math.max(4, span + 1) };
}

function ShapeGroup({ shapes, title, intervals, steps }: {
  shapes: ShellChord[];
  title: string;
  intervals: boolean;
  steps?: string[];
}) {
  return (
    <section aria-label={title} className={steps ? styles.path : undefined}>
      <h2 className={styles.groupHeader}>{title}</h2>
      <div className={styles.cards}>
        {shapes.map((shape, i) => (
          <article key={shape.chord} className={styles.card}>
            <div className={styles.details}>
              <h3 className={styles.name}>{displayNote(shape.chord)}</h3>
              <p className={styles.quality}>{shape.addition && !steps
                ? `Add ${shape.addition} · ${displayNote(shape.tones[3].name)}`
                : shape.quality}</p>
              <Tones shape={shape} intervals={intervals} />
            </div>
            <ChordChart shape={shape} row={shapes} intervals={intervals} />
            {steps && <p className={styles.move}>{steps[i]}</p>}
          </article>
        ))}
      </div>
    </section>
  );
}

function RootString({ bass, onChange }: { bass: ShellBass; onChange: (bass: ShellBass) => void }) {
  return (
    <div className={styles.segment} role="group" aria-label="Root string">
      {BASSES.map(value => (
        <button key={value} aria-pressed={value === bass} onClick={() => onChange(value)}>{value}th string</button>
      ))}
    </div>
  );
}

function AlteredFifths({ tonic, intervals }: { tonic: string; intervals: boolean }) {
  const [bass, setBass] = useState<ShellBass>(6);
  const { diminished, augmented } = alteredFifths(tonic, bass);
  const seventh = bass === 6 ? 1 : 2;
  const lower = diminished[2].tones[seventh];
  const alias = lower.name.endsWith('bb') ? ` (${displayNote(getNoteName(lower.pitch))})` : '';
  const from = displayNote(diminished[0].tones[seventh].name);
  const mute = `Mute the ${bass === 6 ? 'D' : 'G'} string to drop the seventh.`;

  return (
    <>
      <div className={styles.bar}>
        <p>A shell leaves out the fifth. Add the note in the dashed ring, then move just the seventh.</p>
        <RootString bass={bass} onChange={setBass} />
      </div>
      <ShapeGroup title="Diminished" shapes={diminished} intervals={intervals} steps={[
        'Start with a minor 7 shell.',
        `Add ${displayNote(diminished[1].tones[3].name)} for the ♭5.`,
        `Lower ${from} one fret to ${displayNote(lower.name)}${alias}.`,
        mute,
      ]} />
      <ShapeGroup title="Augmented" shapes={augmented} intervals={intervals} steps={[
        'Start with a dominant 7 shell.',
        `Add ${displayNote(augmented[1].tones[3].name)} for the ♯5.`,
        `Raise ${from} one fret to ${displayNote(augmented[2].tones[seventh].name)}.`,
        mute,
      ]} />
    </>
  );
}

function Extensions({ tonic, intervals }: { tonic: string; intervals: boolean }) {
  const [bass, setBass] = useState<ShellBass>(6);
  return (
    <>
      <div className={styles.bar}>
        <p>Think of 9, 11 and 13 as the 2nd, 4th and 6th above the octave. The dashed ring marks the added note.</p>
        <RootString bass={bass} onChange={setBass} />
      </div>
      {(['maj7', 'min7', '7'] as const).map(type => (
        <ShapeGroup key={type} title={CHORD_FORMULAS[type].name}
          shapes={shellExtensions(tonic, bass, type)} intervals={intervals} />
      ))}
    </>
  );
}

const SAME_FRET: Partial<Record<ShellAddition, ShellAddition>> = {
  '♭5': '♯11', '♯11': '♭5', '♯5': '♭13', '♭13': '♯5',
};

function ChordOptions({ shape, choose }: { shape: ShellChord; choose: (value?: ShellAddition) => void }) {
  const options = SHELL_OPTIONS[shape.type];
  const sameFret = shape.type === '7' && shape.addition
    ? SAME_FRET[shape.addition] : undefined;
  if (!options.length) return <p className={styles.fixed}>Keep the ♭5 for the half-diminished chord.</p>;
  return (
    <div className={styles.options} role="group" aria-label={`Extensions for ${displayNote(shape.root)} ${CHORD_FORMULAS[shape.type].name}`}>
      <button aria-pressed={!shape.addition} onClick={() => choose()}>Shell</button>
      {options.map(value => (
        <button key={value} aria-pressed={shape.addition === value}
          title={`Add ${displayNote(addedNote(shape.root, value))}`}
          onClick={() => choose(shape.addition === value ? undefined : value)}>{value}</button>
      ))}
      {sameFret && (
        <span className={styles.sameFret} aria-live="polite">
          {displayNote(shape.tones[3].name)} shares a fret with {displayNote(addedNote(shape.root, sameFret))} ({sameFret}).
        </span>
      )}
    </div>
  );
}

function Progression({ tonic, cadence, intervals, choices, onChange }: {
  tonic: string; cadence: Cadence; intervals: boolean; choices: Choices; onChange: (choices: Choices) => void;
}) {
  const rows = BASSES.map(bass => shellTwoFiveOne(tonic, bass, choices, cadence));
  return (
    <div className={styles.progression} data-count={rows[0].length}>
      {rows[0].map((shape, i) => (
        <section key={i} className={styles.step} style={accent(shape.tones[0].pitch)}>
          <div className={styles.stepTitle}>
            <h3 className={styles.name}><span className={styles.numeral}>{shape.numeral}</span>{displayNote(shape.chord)}</h3>
            <span className={styles.quality}>{shape.addition
              ? `${shape.addition} · ${displayNote(shape.tones[3].name)}`
              : shape.quality}</span>
          </div>
          <ChordOptions shape={shape} choose={choice => {
            const next = [...choices];
            next[i] = choice;
            onChange(next);
          }} />
          <div className={styles.pair}>
            {rows.map(row => {
              const grip = row[i];
              return (
                <div key={grip.bass} className={styles.grip}>
                  <div>
                    <p>{grip.bass}th-string root</p>
                    <Tones shape={grip} intervals={intervals} />
                  </div>
                  <ChordChart shape={grip} row={row} intervals={intervals} />
                </div>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}

export default function ShellChords() {
  const [tonic, setTonic] = useState('C');
  const [view, setView] = useState<View>('Shapes');
  const [intervals, setIntervals] = useState(false);
  const [cadence, setCadence] = useState<'major' | 'minor'>('major');
  const [song, setSong] = useState<Standard>('Autumn Leaves');
  const [songKey, setSongKey] = useState<string>(STANDARDS[song].home);
  const [step, setStep] = useState(0);
  const [edits, setEdits] = useState<Record<string, Choices>>({});
  const phraseNav = useRef<HTMLDivElement>(null);
  const study = view === 'Standards';
  const phrases = standardPhrases(song, songKey);
  const phrase = study ? phrases[step] : { tonic, cadence };
  const id = study ? song + step : cadence;
  const choices = edits[id] ?? [];
  const example: Choices = phrase.cadence === 'minor' ? [undefined, '♭9', '9']
    : study && song === 'Tune Up' && step === 2 ? ['9', '♭9', '9'] : ['9', '13', '9'];
  const change = (next: Choices) => setEdits(current => ({ ...current, [id]: next }));

  function moveToPhrase(index: number) {
    setStep(index);
    phraseNav.current?.scrollIntoView?.({ block: 'start' });
  }

  return (
    <div className={styles.shells}>
      <div className={styles.content}>
        <h1>Shell Chords</h1>
        <KeySelector tonic={study ? songKey : tonic} onChange={study ? setSongKey : setTonic} />
        <div className={styles.controls}>
          <div className={styles.segment} role="group" aria-label="Shell chord view">
            {VIEWS.map(label => <button key={label} aria-pressed={view === label} onClick={() => setView(label)}>{label}</button>)}
          </div>
          <div className={styles.segment} role="group" aria-label="Diagram labels">
            <button aria-pressed={!intervals} onClick={() => setIntervals(false)}>Note names</button>
            <button aria-pressed={intervals} onClick={() => setIntervals(true)}>Intervals</button>
          </div>
        </div>
        {view === 'Shapes' && (
          <>
            <p className={styles.hint}>Play the circled root, third and seventh. Mute strings marked ×.</p>
            <div className={styles.groups}>
              {BASSES.map(bass => (
                <ShapeGroup key={bass} title={bass + 'th-string root'} shapes={shellShapes(tonic, bass)} intervals={intervals} />
              ))}
            </div>
          </>
        )}
        {view === 'Dim & Aug' && <AlteredFifths tonic={tonic} intervals={intervals} />}
        {view === 'Extensions' && <Extensions tonic={tonic} intervals={intervals} />}
        {study && (
          <>
            <div className={styles.bar}>
              <div className={styles.segment} role="group" aria-label="Standard">
                {(Object.keys(STANDARDS) as Standard[]).map(title => (
                  <button key={title} aria-pressed={song === title} onClick={() => {
                    setSong(title);
                    setSongKey(STANDARDS[title].home);
                    setStep(0);
                  }}>{title}</button>
                ))}
              </div>
              <p>Opening changes in <strong>{displayNote(songKey)} {STANDARDS[song].mode}</strong></p>
            </div>
            <div ref={phraseNav} className={styles.phrases} role="group" aria-label="Practice phrases">
              {phrases.map((item, index) => {
                const chords = shellTwoFiveOne(item.tonic, 6, edits[song + index], item.cadence);
                return (
                  <button key={index} aria-pressed={index === step} onClick={() => setStep(index)}>
                    <span>Bars {4 * index + 1}–{4 * index + 4} · {displayNote(item.tonic)} {item.cadence === 'minor' ? 'minor' : 'major'}</span>
                    <strong>{chords.map(shape => displayNote(shape.chord)).join(' → ')}</strong>
                  </button>
                );
              })}
            </div>
          </>
        )}
        {(study || view === 'ii–V–I') && (
          <>
            <div className={styles.bar}>
              {!study && (
                <div className={styles.segment} role="group" aria-label="Resolution">
                  <button aria-pressed={cadence === 'major'} onClick={() => setCadence('major')}>Major</button>
                  <button aria-pressed={cadence === 'minor'} onClick={() => setCadence('minor')}>Minor</button>
                </div>
              )}
              <p aria-live="polite">{study ? phrases[step].tip
                : 'Try an extension or an altered fifth. Alternate strings 6 and 5 for the bass.'}</p>
              {choices.some(Boolean)
                ? <button className={styles.reset} onClick={() => change([])}>Reset shells</button>
                : <button className={styles.reset} onClick={() => change(example)}>Try {example.filter(Boolean).join(' · ')}</button>}
            </div>
            <Progression tonic={phrase.tonic} cadence={phrase.cadence} intervals={intervals}
              choices={choices} onChange={change} />
            {study && (
              <div className={styles.paging}>
                <button disabled={!step} onClick={() => moveToPhrase(step - 1)}>‹ Previous</button>
                <span>{step + 1} of {phrases.length}</span>
                <button onClick={() => moveToPhrase((step + 1) % phrases.length)}>
                  {step === phrases.length - 1 ? 'Start over' : 'Next phrase ›'}
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
