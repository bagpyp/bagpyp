'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { displayNote } from '../lib/modal-boxes';
import { keysForSong, readChart, romanForChord, transposeChord, XMAS_SONGS, type ChartSelection, type XmasSong } from '../lib/xmas';
import { XMAS_LYRICS } from '../lib/xmas-lyrics';
import PersonalLyrics from './PersonalLyrics';
import SongPagePicker from './SongPagePicker';
import SongLyricsGrid, { LyricsGridToggle, useLyricsLayout } from './SongLyricsGrid';
import styles from './XmasSongbook.module.css';

const startingKeys = [...new Set(XMAS_SONGS.map(song => song.key))];
const markLabels = {
  box: 'Repeat from here',
  circle: 'Let ring until the next chord',
};

function ChartLegend({ song }: { song: XmasSong }) {
  const marks = [...new Set(Object.values(song.marks ?? {}))];
  if (!marks.length) return null;
  return (
    <ul className={styles.legend} aria-label="Chart legend">
      {marks.map(mark => (
        <li key={mark} id={`legend-${mark}`} data-mark={mark}>
          <span className="sr-only">{mark === 'box' ? 'Square' : 'Circle'}</span>
          {markLabels[mark]}
        </li>
      ))}
    </ul>
  );
}

function ChordGrid({ song, playKey, lines }: { song: XmasSong; playKey: string; lines?: string[] }) {
  let barNumber = 0;
  let lineNumber = 0;
  return (
    <table className={styles.grid} data-lyrics={lines ? true : undefined}
      style={lines ? { '--letters': Math.max(...lines.join('\n').split('\n').map(line => line.length)) } as React.CSSProperties : undefined}
      aria-label={song.title + ' in ' + displayNote(playKey)}>
      <colgroup>
        <col className={styles.sectionColumn} />
        <col span={4} />
        {lines && <col className={styles.lyricColumn} />}
      </colgroup>
      {song.sections.map(({ name, bars }) => {
        const rows = Math.ceil(bars.length / 4);
        return (
          <tbody key={name} style={lines ? { '--tracks': rows * 2 } as React.CSSProperties : undefined}>
            {Array.from({ length: rows }, (_, row) => (
              <tr key={row}>
                {row === 0 && <th scope="rowgroup" rowSpan={rows}>{name}</th>}
                {bars.slice(row * 4, row * 4 + 4).map(chords => {
                  const number = ++barNumber;
                  const mark = song.marks?.[number];
                  return (
                    <td key={number} aria-describedby={mark && `legend-${mark}`} title={mark && markLabels[mark]}>
                      <span className={styles.number}>{number}</span>
                      <div className={styles.chords} data-mark={mark}>
                        {chords.map(chord => (
                          <span key={chord}>
                            <b>{displayNote(transposeChord(chord, song.key, playKey))}</b>
                            <small>{displayNote(romanForChord(chord, song.key))}</small>
                          </span>
                        ))}
                      </div>
                    </td>
                  );
                })}
                {row === rows - 1 && bars.length % 4 !== 0 && (
                  <td aria-hidden="true" colSpan={4 - bars.length % 4} style={{ gridColumn: 'span ' + (4 - bars.length % 4) }} />
                )}
                {lines && <td className={styles.line}>{lines[lineNumber++] || <em>Hold</em>}</td>}
              </tr>
            ))}
          </tbody>
        );
      })}
    </table>
  );
}

function KeyPicker({ song, playKey, onKey }: {
  song: XmasSong;
  playKey: string;
  onKey: (key: string) => void;
}) {
  const keys = keysForSong(song);
  const step = (offset: number) => onKey(keys[(keys.indexOf(playKey) + offset + keys.length) % keys.length]);
  return (
    <div className={styles.transpose}>
      Key
      <div className={styles.stepper}>
        <button aria-label="Transpose down one semitone" onClick={() => step(-1)}>−</button>
        <select aria-label="Chart key" value={playKey} onChange={event => onKey(event.target.value)}>
          {keys.map(key => <option key={key} value={key}>{displayNote(key)}</option>)}
        </select>
        <button aria-label="Transpose up one semitone" onClick={() => step(1)}>+</button>
      </div>
    </div>
  );
}

function SongList({ song, matches, onSelect }: {
  song: XmasSong;
  matches: XmasSong[];
  onSelect: (song: XmasSong) => void;
}) {
  const list = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = list.current;
    const current = container?.querySelector('button[aria-current]');
    if (!container || !(current instanceof HTMLElement)) return;
    const top = current.offsetTop;
    if (top < container.scrollTop || top + current.offsetHeight > container.scrollTop + container.clientHeight) {
      container.scrollTop = top;
    }
  }, [song, matches.length]);

  return (
    <div ref={list} className={styles.list}>
      {matches.map(item => (
        <button key={item.id} aria-current={item === song || undefined} onClick={() => onSelect(item)}>
          <span>{displayNote(item.key)}</span>
          {item.title}
          {item === song && <svg aria-hidden="true" width="17" height="20" viewBox="0 0 17 20" fill="currentColor">
            <path d="M4 4 16 1v12a3.5 3 0 1 1-2-2.8V5L6 7v9a3.5 3 0 1 1-2-2.8Z" />
          </svg>}
        </button>
      ))}
    </div>
  );
}

const normalize = (text: string) => text.toLowerCase().replace(/[^a-z0-9]/g, '');

interface SongbookProps {
  routeUrl?: string;
  onChange?: (selection: ChartSelection) => void;
}

export default function XmasSongbook({ routeUrl, onChange }: SongbookProps) {
  const [selection, setSelection] = useState(() => readChart(routeUrl));
  useEffect(() => { setSelection(readChart(routeUrl)); }, [routeUrl]);

  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('');
  const matches = XMAS_SONGS.filter(item => (!filter || item.key === filter)
    && normalize(item.title).includes(normalize(query)));
  const song = XMAS_SONGS.find(item => item.id === selection.song)!;
  const verse = Number(selection.verse ?? 0);
  const showLyrics = verse > 0;
  const lyrics = XMAS_LYRICS[song.id];
  const layout = useLyricsLayout();
  const verses = useMemo(() => lyrics?.verses.map(part => part.join('\n').trim()), [lyrics]);
  const lines = showLyrics && lyrics && !layout.all ? [...lyrics.verses[verse - 1], ...(lyrics.refrain ?? [])] : undefined;
  const pages = showLyrics || !matches.length ? XMAS_SONGS : matches;
  const onlyMatch = pages.length === 1 && pages[0] === song;
  const bars = song.sections.flatMap(section => section.bars);
  const rows = song.sections.reduce((count, section) => count + Math.ceil(section.bars.length / 4), 0);

  function select(item: XmasSong, key = item.key, nextVerse = item === song ? verse : (showLyrics ? 1 : 0)) {
    const next: ChartSelection = { song: item.id, key };
    if (nextVerse) next.verse = String(nextVerse);
    setSelection(next);
    onChange?.(next);
  }

  function turnPage(direction: number) {
    const index = pages.indexOf(song);
    if (index === -1) select(direction > 0 ? pages[0] : pages[pages.length - 1]);
    else select(pages[(index + direction + pages.length) % pages.length]);
  }

  return (
    <section className={styles.songbook}>
      <header className={styles.banner}>
        <h1>Christmas <em>Songbook</em></h1>
      </header>
      <div className={styles.content} data-singing={showLyrics || undefined}>
        {!showLyrics && <aside className={styles.index} aria-label="Song index">
          <div className={styles.indexHeader}>
            <h2>Songs <span>{matches.length}</span></h2>
            <select aria-label="Filter by starting key" value={filter} onChange={event => setFilter(event.target.value)}>
              <option value="">All keys</option>
              {startingKeys.map(key => <option key={key} value={key}>{displayNote(key)}</option>)}
            </select>
          </div>
          <label className={styles.search}>
            <svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="10" cy="10" r="7" /><path d="m15 15 6 6" />
            </svg>
            <input type="search" aria-label="Search songs" placeholder="Search songs" value={query}
              onChange={event => setQuery(event.target.value)} />
          </label>
          {matches.length ? <SongList song={song} matches={matches} onSelect={select} /> : (
            <div className={styles.empty}>
              No songs found.
              <button onClick={() => { setFilter(''); setQuery(''); }}>Show all songs</button>
            </div>
          )}
        </aside>}
        <article className={styles.sheet} style={{ '--rows': rows } as React.CSSProperties}>
          <header className={styles.heading}>
            <div>
              <div className={styles.title}>
                <h2 aria-live="polite">{song.title}</h2>
                <select aria-label="Choose song by key" value={song.id}
                  onChange={event => select(XMAS_SONGS.find(item => item.id === event.target.value)!)}>
                  {startingKeys.map(key => (
                    <optgroup key={key} label={'Key of ' + displayNote(key)}>
                      {XMAS_SONGS.filter(item => item.key === key).map(item => (
                        <option key={item.id} value={item.id}>{item.title}</option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </div>
              <p className={styles.meta}>
                <strong>{song.meter}</strong> · {bars.length} bars · 1 bar per box
                {bars.some(bar => bar.length > 1) && ' · Split boxes change halfway'}
              </p>
            </div>
            <div className={styles.actions}>
              <button className={styles.lyricsToggle} aria-pressed={showLyrics}
                onClick={() => select(song, selection.key, showLyrics ? 0 : 1)}>
                <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none"
                  stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round">
                  <path d="M12 6Q8 3 2 4v15q6-1 10 2 4-3 10-2V4q-6-1-10 2v15" />
                  <path d="m5 9 4 1m-4 3 4 1m6-4 4-1m-4 5 4-1" />
                </svg>
                Lyrics
              </button>
              {showLyrics && lyrics && (
                <>
                  <SongPagePicker label="Verse" page={verse} count={lyrics.verses.length}
                    onChange={value => select(song, selection.key, value)} />
                  <LyricsGridToggle layout={layout} label="All verses" />
                </>
              )}
              <KeyPicker song={song} playKey={selection.key} onKey={key => select(song, key)} />
            </div>
          </header>
          <div className={showLyrics && !lines ? styles.sideBySide : styles.chartArea}>
            <div className={styles.chart}>
              <ChordGrid song={song} playKey={selection.key} lines={lines} />
              <ChartLegend song={song} />
            </div>
            {showLyrics && layout.all && verses && (
              <SongLyricsGrid label="Verse" parts={verses} current={verse} refrain={lyrics?.refrain?.join('\n')} />
            )}
            {showLyrics && !lyrics && <PersonalLyrics layout={layout} />}
          </div>
          <div className={styles.paging}>
            <button disabled={onlyMatch} onClick={() => turnPage(-1)} aria-label="Previous song">
              {showLyrics ? 'Previous song' : <><span aria-hidden="true">←</span> Previous</>}
            </button>
            {selection.key !== song.key
              ? <button onClick={() => select(song)}>Reset to {displayNote(song.key)}</button>
              : <span className={styles.holly} aria-hidden="true" />}
            <button disabled={onlyMatch} onClick={() => turnPage(1)} aria-label="Next song">
              {showLyrics ? 'Next song' : <>Next <span aria-hidden="true">→</span></>}
            </button>
          </div>
        </article>
      </div>
    </section>
  );
}
