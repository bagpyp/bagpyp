import React, { useEffect } from 'react';
import styles from './XmasSongbook.module.css';

interface SongPagePickerProps {
  label: 'Verse' | 'Page';
  page: number;
  count: number;
  onChange: (page: number) => void;
}

export default function SongPagePicker({ label, page, count, onChange }: SongPagePickerProps) {
  const previous = page === 1 ? count : page - 1;
  const next = page === count ? 1 : page + 1;

  useEffect(() => {
    function turnPage(event: KeyboardEvent) {
      if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
      if (event.target instanceof Element && event.target.closest('input, select, textarea, [contenteditable]')) return;
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      event.preventDefault();
      if (!event.repeat) onChange(event.key === 'ArrowLeft' ? previous : next);
    }
    window.addEventListener('keydown', turnPage);
    return () => window.removeEventListener('keydown', turnPage);
  }, [onChange, previous, next]);

  return (
    <div className={styles.versePicker}>
      <button aria-label={`Previous ${label.toLowerCase()}`} aria-keyshortcuts="ArrowLeft"
        title={`Previous ${label.toLowerCase()} (←)`} onClick={() => onChange(previous)}>‹</button>
      <span aria-live="polite">{label} {page} of {count}</span>
      <button aria-label={`Next ${label.toLowerCase()}`} aria-keyshortcuts="ArrowRight"
        title={`Next ${label.toLowerCase()} (→)`} onClick={() => onChange(next)}>›</button>
    </div>
  );
}
