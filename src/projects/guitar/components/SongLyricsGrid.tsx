import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import styles from './XmasSongbook.module.css';

// Browser zoom changes the available CSS pixels, even when the TV is mirroring a laptop.
const wideScreen = '(min-width: 1680px) and (min-height: 900px)';
const smallScreen = '(max-width: 820px)';

export function useLyricsLayout() {
  const [layout, setLayout] = useState<'small' | 'single' | 'all'>('single');
  useEffect(() => {
    if (!window.matchMedia) return;
    const wide = window.matchMedia(wideScreen);
    const small = window.matchMedia(smallScreen);
    const update = () => setLayout(small.matches ? 'small' : wide.matches ? 'all' : 'single');
    update();
    wide.addEventListener('change', update);
    small.addEventListener('change', update);
    return () => {
      wide.removeEventListener('change', update);
      small.removeEventListener('change', update);
    };
  }, []);

  return {
    all: layout === 'all',
    toggle: layout === 'small' ? undefined : () => setLayout(layout === 'all' ? 'single' : 'all'),
  };
}

export function LyricsGridToggle({ layout, label }: {
  layout: ReturnType<typeof useLyricsLayout>;
  label: string;
}) {
  if (!layout.toggle) return null;
  return (
    <button className={styles.lyricsToggle} data-grid-toggle aria-pressed={layout.all}
      aria-label={label} title={label} onClick={layout.toggle}>
      <svg aria-hidden="true" width="17" height="17" viewBox="0 0 18 18" fill="currentColor">
        <rect x="1" y="1" width="7" height="7" rx="1.5" />
        <rect x="10" y="1" width="7" height="7" rx="1.5" />
        <rect x="1" y="10" width="7" height="7" rx="1.5" />
        <rect x="10" y="10" width="7" height="7" rx="1.5" />
      </svg>
      <span>{label}</span>
    </button>
  );
}

interface SongLyricsGridProps {
  label: 'Verse' | 'Page';
  parts: string[];
  current: number;
  refrain?: string;
}

export default function SongLyricsGrid({ label, parts, current, refrain }: SongLyricsGridProps) {
  const panel = useRef<HTMLDivElement>(null);

  // Fit the actual wrapped lines at one consistent size. The panel is sized by the sheet,
  // independently of its contents, so changing the font cannot resize the observed box.
  useLayoutEffect(() => {
    const element = panel.current;
    if (!element || typeof ResizeObserver === 'undefined') return;
    function fit() {
      if (!element || !element.clientHeight) return;
      let low = 12;
      let high = Math.ceil(element.clientWidth / 28);
      while (low < high) {
        const size = Math.ceil((low + high) / 2);
        element.style.fontSize = size + 'px';
        if (element.scrollHeight > element.clientHeight) high = size - 1;
        else low = size;
      }
      element.style.fontSize = low + 'px';
    }
    const observer = new ResizeObserver(fit);
    observer.observe(element);
    fit();
    return () => observer.disconnect();
  }, [parts, refrain]);

  const blocks = refrain ? [...parts, refrain] : parts;
  return (
    <div className={styles.overview} ref={panel} role="region" aria-label="Full lyrics" tabIndex={0}>
      <div className={styles.verseGrid}>
        {blocks.map((text, index) => {
          const chorus = index === parts.length;
          const wide = blocks.length === 3 || (blocks.length % 2 === 1 && index === blocks.length - 1);
          const lines = text.split('\n');
          const split = wide ? Math.ceil(lines.length / 2) : lines.length;
          return (
            <section key={index} data-chorus={chorus || undefined} data-wide={wide || undefined}
              aria-current={index + 1 === current || undefined}>
              <h3>{chorus ? 'Chorus · after each verse' : `${label} ${index + 1}`}</h3>
              <p>{lines.slice(0, split).join('\n')}</p>
              {wide && <p>{lines.slice(split).join('\n')}</p>}
            </section>
          );
        })}
      </div>
    </div>
  );
}
