'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import MajorTriads from './MajorTriads';
import type { TriadsViewMode } from './MajorTriads';
import BoxShapes from './BoxShapes';
import ShellChords from './ShellChords';
import NotesExplorer from './NotesExplorer';
import XmasSongbook from './XmasSongbook';
import xmasStyles from './XmasSongbook.module.css';
import type { ChartSelection } from '../lib/xmas';
import { normalizeMajorKeyName } from '../lib/box-shapes';
import type { BoxScaleFamily } from '../lib/box-shapes';
import { readBoxViewUrl } from '../lib/box-view-url';
import { readModalSelection } from '../lib/modal-boxes';

const SECTIONS = [
  ['triads', 'Triads'],
  ['boxes', 'Box Shapes'],
  ['shell-chords', 'Shell Chords'],
  ['notes', 'Notes'],
  ['xmas', 'Xmas'],
] as const;

export type GuitarWorkbenchSection = typeof SECTIONS[number][0];

export interface GuitarWorkbenchLocation {
  section: GuitarWorkbenchSection;
  triadsView: TriadsViewMode;
  boxFamily: BoxScaleFamily;
  chart?: ChartSelection;
}

interface GuitarWorkbenchProps {
  initialSection?: GuitarWorkbenchSection;
  triadsView?: TriadsViewMode;
  boxFamily?: BoxScaleFamily;
  // Called whenever the section or a sub-view changes, so a host (e.g. a routed
  // page) can mirror the current location into the URL.
  onNavigate?: (location: GuitarWorkbenchLocation) => void;
  syncBoxUrl?: boolean;
  routeUrl?: string;
}

export default function GuitarWorkbench({
  initialSection = 'boxes',
  triadsView: triadsViewProp,
  boxFamily: boxFamilyProp,
  onNavigate,
  syncBoxUrl = false,
  routeUrl,
}: GuitarWorkbenchProps) {
  const [section, setSection] = useState<GuitarWorkbenchSection>(initialSection);
  const [triadsView, setTriadsView] = useState<TriadsViewMode>(triadsViewProp ?? 'by-key');
  const [boxFamily, setBoxFamily] = useState<BoxScaleFamily>(boxFamilyProp ?? 'pentatonic');
  const [boxKey, setBoxKey] = useState(() => {
    if (!syncBoxUrl || typeof window === 'undefined') return 'G';
    const search = window.location.search;
    const key = readBoxViewUrl(search).key ?? 'G';
    return boxFamilyProp === 'major' ? readModalSelection(search, key).key : key;
  });
  const [triadsKey, setTriadsKey] = useState('C');
  const wakeLockRef = useRef<WakeLockSentinel | null>(null);

  // Keep local state in sync when the host drives navigation (e.g. browser back).
  useEffect(() => {
    if (triadsViewProp) setTriadsView(triadsViewProp);
  }, [triadsViewProp]);
  useEffect(() => {
    if (boxFamilyProp) setBoxFamily(boxFamilyProp);
  }, [boxFamilyProp]);

  const navigate = useCallback(
    (next: Partial<GuitarWorkbenchLocation>) => {
      const target: GuitarWorkbenchLocation = {
        section: next.section ?? section,
        triadsView: next.triadsView ?? triadsView,
        boxFamily: next.boxFamily ?? boxFamily,
        chart: next.chart,
      };
      // Routed tabs switch with the page. An interrupted navigation (e.g. Back)
      // must not leave a different tool mounted under the current URL.
      if (next.section && !(routeUrl && onNavigate)) setSection(next.section);
      if (next.triadsView) setTriadsView(next.triadsView);
      if (next.boxFamily) setBoxFamily(next.boxFamily);
      onNavigate?.(target);
    },
    [section, triadsView, boxFamily, routeUrl, onNavigate]
  );

  const releaseWakeLock = useCallback(async () => {
    const wakeLock = wakeLockRef.current;
    wakeLockRef.current = null;
    if (!wakeLock) {
      return;
    }
    try {
      await wakeLock.release();
    } catch {
      // Ignore release failures; browser may have already released it.
    }
  }, []);

  const requestWakeLock = useCallback(async () => {
    if (wakeLockRef.current || typeof document === 'undefined') {
      return;
    }
    if (document.visibilityState !== 'visible') {
      return;
    }

    if (!('wakeLock' in navigator)) {
      return;
    }

    try {
      const wakeLock = await navigator.wakeLock.request('screen');
      wakeLockRef.current = wakeLock;
      wakeLock.addEventListener('release', () => {
        if (wakeLockRef.current === wakeLock) {
          wakeLockRef.current = null;
        }
      });
    } catch {
      // Ignore request failures (unsupported device/power saver/etc.).
    }
  }, []);

  const handleBoxKeyChange = useCallback((nextKey: string) => {
    setBoxKey(normalizeMajorKeyName(nextKey));
  }, []);

  const handleTriadsKeyChange = useCallback((nextKey: string) => {
    setTriadsKey(normalizeMajorKeyName(nextKey));
  }, []);

  useEffect(() => {
    setSection(initialSection);
  }, [initialSection]);

  useEffect(() => {
    void requestWakeLock();

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        void requestWakeLock();
      } else {
        void releaseWakeLock();
      }
    };

    const handlePageHide = () => {
      void releaseWakeLock();
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('pagehide', handlePageHide);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('pagehide', handlePageHide);
      void releaseWakeLock();
    };
  }, [requestWakeLock, releaseWakeLock]);

  return (
    <div className={`w-full min-h-screen bg-slate-950 ${section === 'boxes' ? '' : 'overflow-x-clip'}`}>
      <div className={`sticky top-16 [.fullscreen-active_&]:top-0 z-30 bg-slate-950/95 backdrop-blur border-b border-slate-800 ${section === 'xmas' ? xmasStyles.toolbar : ''}`}>
        <div className="max-w-[1760px] mx-auto px-1 py-3 sm:px-4 xl:px-6">
          <div className={`flex items-center justify-center gap-1 sm:gap-2 flex-wrap ${section === 'xmas' ? xmasStyles.tabs : ''}`}>
            {SECTIONS.map(([id, label]) => (
              <button
                key={id}
                aria-pressed={section === id}
                onClick={() => navigate({ section: id })}
                className={`px-1 min-[350px]:px-1.5 sm:px-4 py-2.5 min-h-[44px] rounded-lg text-[11px] min-[350px]:text-xs sm:text-sm font-semibold transition-colors border ${
                  id === 'xmas' && section === id
                    ? 'bg-rose-800 border-rose-600 text-white'
                    : section === id
                    ? 'bg-blue-600 text-white border-blue-500'
                    : 'bg-slate-800 text-slate-200 border-slate-700 hover:bg-slate-700'
                }`}
              >
                {id === 'xmas' && (
                  <svg aria-hidden="true" className="hidden sm:inline-block align-[-2px] mr-1.5" width="15" height="16" viewBox="0 0 15 16">
                    <path d="M7.5 1 12 7h-2l3.5 4H11l3 3H1l3-3H1.5L5 7H3Z" fill="#99e6bb" />
                    <path d="M7.5 0v5M5 2.5h5M7.5 14v2" stroke="#ffdc84" strokeWidth="1.6" />
                  </svg>
                )}
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {section === 'triads' && (
        <div className="bg-slate-900">
          <MajorTriads
            selectedKey={triadsKey}
            onSelectedKeyChange={handleTriadsKeyChange}
            viewMode={triadsView}
            onViewModeChange={(next) => navigate({ triadsView: next })}
          />
        </div>
      )}

      {section === 'boxes' && (
        <BoxShapes
          selectedMajorKey={boxKey}
          onSelectedMajorKeyChange={handleBoxKeyChange}
          scaleFamily={boxFamily}
          onScaleFamilyChange={(next) => navigate({ boxFamily: next })}
          syncUrl={syncBoxUrl}
          routeUrl={routeUrl}
        />
      )}

      {section === 'shell-chords' && <ShellChords />}
      {section === 'notes' && <NotesExplorer />}
      {section === 'xmas' && (
        <XmasSongbook routeUrl={routeUrl} onChange={chart => navigate({ chart })} />
      )}
    </div>
  );
}
