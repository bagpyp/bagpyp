'use client';

import React, { useMemo, useState } from 'react';
import SongPagePicker from './SongPagePicker';
import SongLyricsGrid, { LyricsGridToggle, type useLyricsLayout } from './SongLyricsGrid';
import styles from './XmasSongbook.module.css';

// The photographed chart has no words. Keep readers’ copies out of chart URLs and requests.
const storageKey = 'guitar:xmas:rockin-around:lyrics';
const lyricsPage = 'https://music.apple.com/us/song/1442732095';

// Keep the chord sheet in view while turning through long copies of the words.
function lyricPages(text: string) {
  const pages: string[] = [];
  // Treat a pasted paragraph like sung lines without changing the saved copy.
  const lines = text.split(/\r?\n/).flatMap(line =>
    line.trim().match(/\S.{0,55}(?=\s|$)|\S+/g) ?? ['']);
  for (let i = 0; i < lines.length; i += 12) {
    const page = lines.slice(i, i + 12).join('\n').trim();
    if (page) pages.push(page);
  }
  return pages;
}

function readLyrics() {
  try {
    return window.localStorage.getItem(storageKey) ?? '';
  } catch {
    return '';
  }
}

export default function PersonalLyrics({ layout }: { layout: ReturnType<typeof useLyricsLayout> }) {
  const [saved, setSaved] = useState(readLyrics);
  const [editing, setEditing] = useState(!saved);
  const [draft, setDraft] = useState(saved);
  const [message, setMessage] = useState('');
  const [page, setPage] = useState(1);
  const pages = useMemo(() => lyricPages(saved), [saved]);
  const words = pages[page - 1] ?? '';

  function save(event: React.FormEvent) {
    event.preventDefault();
    const text = draft.trim();
    try {
      if (text) window.localStorage.setItem(storageKey, text);
      else window.localStorage.removeItem(storageKey);
      setMessage('');
    } catch {
      setMessage(text ? 'Visible for this view only. Browser storage is unavailable.'
        : 'Could not clear browser storage.');
    }
    setSaved(text);
    setPage(1);
    setEditing(!text);
    setDraft(text);
  }

  return (
    <section className={styles.personal} aria-label="Song lyrics">
      <div className={styles.personalHeader}>
        {editing && <>
          <strong>{saved ? 'Edit lyrics' : 'Lyrics aren’t included for this song'}</strong>
          <a href={lyricsPage} rel="noopener noreferrer" target="_blank">
            Lyrics on Apple Music <span aria-hidden="true">↗</span>
          </a>
        </>}
        {!editing && pages.length > 1 && (
          <>
            <SongPagePicker label="Page" page={page} count={pages.length} onChange={setPage} />
            <LyricsGridToggle layout={layout} label="All pages" />
          </>
        )}
        {!editing && <button onClick={() => setEditing(true)}>Edit lyrics</button>}
      </div>
      {editing ? (
        <form onSubmit={save}>
          <label htmlFor="personal-lyrics">For a shared screen, paste your copy here to show the words beside the chords.</label>
          <textarea id="personal-lyrics" value={draft} onChange={event => setDraft(event.target.value)}
            placeholder="Paste lyrics…" spellCheck={false} />
          <div className={styles.personalActions}>
            <button disabled={!draft.trim() && !saved} type="submit">{draft.trim() || !saved ? 'Save lyrics' : 'Remove lyrics'}</button>
            {saved && <button type="button" onClick={() => { setDraft(saved); setEditing(false); }}>Cancel</button>}
            <span>Only in this browser</span>
          </div>
        </form>
      ) : layout.all && pages.length > 1 ? (
        <SongLyricsGrid label="Page" parts={pages} current={page} />
      ) : (
        <p className={styles.personalWords} tabIndex={0} aria-live="polite" key={page}
          style={{ '--letters': Math.max(...words.split('\n').map(line => line.length)) } as React.CSSProperties}>
          {words}
        </p>
      )}
      {message && <p role="status">{message}</p>}
    </section>
  );
}
