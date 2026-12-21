import { HEXATONIC_MODE_OPTIONS, SINGLE_TARGET_TONE_IDS, type SingleTargetToneId } from './target-tones';
import { getRelativeMajorKeyFromMinor, getRelativeMinorKeyFromMajor } from './box-shapes';
import { getMinorMode, MINOR_MODE_NAMES } from './minor-modes';

export type BoxParent = 'diatonic' | 'harmonic-minor' | 'melodic-minor';

export interface BoxViewUrlState {
  key: string;
  center: 'major' | 'minor';
  parent: BoxParent;
  mode: string;
  skeletonOnly: boolean;
  progressions: boolean;
  chords?: boolean;
  arpeggioColors: boolean;
  practiceOrdering?: boolean;
  twoColumns?: boolean;
  targets: SingleTargetToneId[];
  pinchTargets?: number[];
  shapes: boolean;
  labels: boolean;
  positionLabels: boolean;
  halos: boolean;
  rootFollowsMode: boolean;
  otherPositions: boolean;
}

const DIATONIC_MODES = new Set(['off', ...HEXATONIC_MODE_OPTIONS.map(({ id }) => id)]);

export function minorModeSlug(name: string): string {
  return name.toLowerCase().replace(/♯/g, 'sharp-').replace(/♮/g, 'natural-')
    .replace(/♭/g, 'flat-').replace(/[^a-z0-9]+/g, '-').replace(/-$/g, '');
}

export function getMinorModeIndex(parent: Exclude<BoxParent, 'diatonic'>, slug: string): number {
  return MINOR_MODE_NAMES[parent].findIndex((name) => minorModeSlug(name) === slug);
}

// Shared links encode parallel minor variants using the minor side of a key pair.
function usesRelativeMinorUrlKey(view: Partial<BoxViewUrlState>) {
  if (view.rootFollowsMode !== false || !view.mode || !view.parent || view.parent === 'diatonic') return false;
  const index = getMinorModeIndex(view.parent, view.mode);
  return index >= 0 && getMinorMode(view.parent, 'C', index).hasMajorTriad;
}

export function readBoxViewUrl(search: string): Partial<BoxViewUrlState> {
  const query = new URLSearchParams(search);
  const view: Partial<BoxViewUrlState> = {};
  const key = query.get('key');
  if (key && /^[A-G](?:#|b)?$/.test(key)) view.key = key;
  const center = query.get('center');
  if (center === 'major' || center === 'minor') view.center = center;
  const parent = query.get('parent');
  if (parent === 'diatonic' || parent === 'harmonic-minor' || parent === 'melodic-minor') view.parent = parent;
  const mode = query.get('mode');
  if (mode) {
    const selectedParent = view.parent ?? 'diatonic';
    if (selectedParent === 'diatonic' ? DIATONIC_MODES.has(mode)
      : mode === 'off' || getMinorModeIndex(selectedParent, mode) >= 0) view.mode = mode;
  }
  if (query.get('tones') === 'skeleton') view.skeletonOnly = true;
  const panels = query.get('panels')?.split(',') ?? [];
  view.progressions = panels.includes('progressions');
  view.chords = panels.includes('chords');
  view.arpeggioColors = query.get('arpeggio-colors') === '1' || query.get('arpeggios') === '1';
  view.practiceOrdering = query.get('practice-ordering') === '1';
  view.twoColumns = query.get('practice-columns') === '2';
  view.targets = (query.get('targets')?.split(',') ?? []).filter(
    (id): id is SingleTargetToneId => (SINGLE_TARGET_TONE_IDS as readonly string[]).includes(id)
  );
  if (view.parent && view.parent !== 'diatonic' && query.has('pinch-targets')) {
    view.pinchTargets = [...new Set(query.get('pinch-targets')!.split(',')
      .filter(value => /^(?:[1-9]|1[01])$/.test(value)).map(Number))];
  }
  view.shapes = query.get('shapes') !== '0';
  view.labels = query.get('labels') !== '0';
  view.positionLabels = query.get('position-labels') !== '0';
  view.halos = query.get('halos') !== '0';
  view.rootFollowsMode = query.get('root-follows-mode') === '1';
  view.otherPositions = query.get('other-positions') === '1';
  if (usesRelativeMinorUrlKey(view)) view.key = getRelativeMajorKeyFromMinor(view.key ?? 'G');
  return view;
}

export function writeHarmonyPanels(query: URLSearchParams, { chords, progressions }: Pick<BoxViewUrlState, 'chords' | 'progressions'>) {
  const panels = [chords && 'chords', progressions && 'progressions'].filter(Boolean);
  if (panels.length) query.set('panels', panels.join(','));
}

export function writeBoxViewUrl(state: BoxViewUrlState): string {
  const query = new URLSearchParams();
  const key = usesRelativeMinorUrlKey(state) ? getRelativeMinorKeyFromMajor(state.key) : state.key;
  if (key !== 'G') query.set('key', key);
  if (state.center === 'minor') query.set('center', 'minor');
  if (state.parent !== 'diatonic') query.set('parent', state.parent);
  if (state.mode !== 'off' || state.parent !== 'diatonic') query.set('mode', state.mode);
  if (state.skeletonOnly) query.set('tones', 'skeleton');
  writeHarmonyPanels(query, state);
  if (state.arpeggioColors) query.set('arpeggio-colors', '1');
  if (state.practiceOrdering) query.set('practice-ordering', '1');
  if (state.twoColumns) query.set('practice-columns', '2');
  if (state.parent === 'diatonic' && state.targets.length) query.set('targets', state.targets.join(','));
  if (state.parent !== 'diatonic' && state.pinchTargets?.length) {
    query.set('pinch-targets', state.pinchTargets.join(','));
  }
  if (!state.shapes) query.set('shapes', '0');
  if (!state.labels) query.set('labels', '0');
  if (!state.positionLabels) query.set('position-labels', '0');
  if (!state.halos) query.set('halos', '0');
  if (state.rootFollowsMode) query.set('root-follows-mode', '1');
  if (state.otherPositions) query.set('other-positions', '1');
  return query.toString();
}
