'use client';

import React, { useState } from 'react';
import styles from './XmasSongbook.module.css';

// The photographed chart has no words. Keep readers’ copies out of chart URLs and requests.
const storageKey = 'guitar:xmas:rockin-around:lyrics';
const lyricsPage = 'https://music.apple.com/us/song/1442732095';

function readLyrics() {
  try {
    return window.localStorage.getItem(storageKey) ?? '';
  } catch {
    return '';
  }
}

export default function PersonalLyrics() {
  const [saved, setSaved] = useState(readLyrics);
  const [editing, setEditing] = useState(!saved);
  const [draft, setDraft] = useState(saved);
  const [message, setMessage] = useState('');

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
    setEditing(!text);
    setDraft(text);
  }

  return (
    <section className={styles.personal} aria-label="Song lyrics">
      <div className={styles.personalHeader}>
        <a href={lyricsPage} rel="noopener noreferrer" target="_blank">
          Lyrics on Apple Music <span aria-hidden="true">↗</span>
        </a>
        {!editing && <button onClick={() => setEditing(true)}>Edit lyrics</button>}
      </div>
      {editing ? (
        <form onSubmit={save}>
          <label htmlFor="personal-lyrics">Or paste your copy to sing along here.</label>
          <textarea id="personal-lyrics" value={draft} onChange={event => setDraft(event.target.value)}
            placeholder="Paste lyrics…" spellCheck={false} />
          <div className={styles.personalActions}>
            <button disabled={!draft.trim() && !saved} type="submit">{draft.trim() || !saved ? 'Save lyrics' : 'Remove lyrics'}</button>
            {saved && <button type="button" onClick={() => { setDraft(saved); setEditing(false); }}>Cancel</button>}
            <span>Only in this browser</span>
          </div>
        </form>
      ) : (
        <p className={styles.personalWords} tabIndex={0}>{saved}</p>
      )}
      {message && <p role="status">{message}</p>}
    </section>
  );
}
