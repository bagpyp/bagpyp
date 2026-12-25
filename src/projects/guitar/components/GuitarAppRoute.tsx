'use client';

import React, { useCallback } from 'react';
import { useRouter } from 'next/router';
import dynamic from 'next/dynamic';
import FullscreenWrapper from '../../../components/FullscreenWrapper';
import type { GuitarWorkbenchSection, GuitarWorkbenchLocation } from './GuitarWorkbench';
import type { TriadsViewMode } from './MajorTriads';
import type { BoxScaleFamily } from '../lib/box-shapes';
import styles from './XmasSongbook.module.css';

// The workbench uses browser-only APIs (audio, wake lock), so load it client-side.
const GuitarWorkbench = dynamic(() => import('./GuitarWorkbench'), { ssr: false });

interface GuitarAppRouteProps {
  section: GuitarWorkbenchSection;
  triadsView?: TriadsViewMode;
  boxFamily: BoxScaleFamily;
}

const BASE_PATH = '/projects/guitar';

/**
 * Map a workbench location to its canonical URL.
 *   triads -> /projects/guitar/triads/bykey | .../byvoicing | .../all
 *   boxes  -> /projects/guitar/boxes/{family}
 */
export function hrefForLocation(loc: GuitarWorkbenchLocation): string {
  if (loc.section === 'xmas') {
    const query = loc.chart ? '?' + new URLSearchParams({ ...loc.chart }) : '';
    return `${BASE_PATH}/xmas${query}`;
  }
  if (loc.section === 'notes' || loc.section === 'shell-chords') {
    return `${BASE_PATH}/${loc.section}`;
  }
  if (loc.section === 'triads') {
    const slug = loc.triadsView === 'by-key' ? 'bykey' : loc.triadsView === 'all' ? 'all' : 'byvoicing';
    return `${BASE_PATH}/triads/${slug}`;
  }
  return `${BASE_PATH}/boxes/${loc.boxFamily === 'blues' ? 'pentatonic' : loc.boxFamily}`;
}

/**
 * Renders the guitar workbench for a given route and keeps the URL in sync with
 * in-app navigation (tab + sub-view changes). Sub-view changes within a section
 * use a shallow replace; switching sections navigates to the other route.
 */
export default function GuitarAppRoute({ section, triadsView, boxFamily }: GuitarAppRouteProps) {
  const router = useRouter();

  const handleNavigate = useCallback(
    (loc: GuitarWorkbenchLocation) => {
      const href = hrefForLocation(loc);
      const nextHref = loc.section === 'boxes' && typeof window !== 'undefined'
        && window.location.pathname.startsWith(`${BASE_PATH}/boxes/`)
        ? `${href}${window.location.search}` : href;
      if (nextHref === router.asPath || (section === 'xmas' && loc.section === section && !loc.chart)) {
        return;
      }
      // Keep the workbench mounted during changes within the current page.
      const onSamePageFile =
        (loc.section === 'xmas' && router.pathname === `${BASE_PATH}/xmas`) ||
        (loc.section === 'triads' && router.pathname === `${BASE_PATH}/triads/[view]`) ||
        (loc.section === 'boxes' && router.pathname === `${BASE_PATH}/boxes/[family]`);
      if (onSamePageFile) {
        void router.replace(nextHref, undefined, { shallow: true });
      } else {
        void router.push(nextHref);
      }
    },
    [router, section]
  );

  // Match the original /projects/guitar layout: contained section + fullscreen wrapper.
  return (
    <div className={section === 'xmas' ? 'w-full' : 'container-custom section'}>
      <FullscreenWrapper className={`bg-slate-950 min-h-screen ${section === 'xmas' ? styles.frame : ''}`}>
        <GuitarWorkbench
          initialSection={section}
          triadsView={triadsView}
          boxFamily={boxFamily}
          onNavigate={handleNavigate}
          syncBoxUrl={section === 'boxes'}
          routeUrl={router.asPath}
        />
      </FullscreenWrapper>
    </div>
  );
}
