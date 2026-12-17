'use client';

import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  deformParallelMinorBoxes,
  getBoxPositionLabel,
  getDisplayOrderedBoxPatterns,
  getPitchClass,
  generateBoxShapePatterns,
  getBoxScaleFamilyOptions,
  getRelativeMajorKeyFromMinor,
  getRelativeMinorKeyFromMajor,
  type BoxShapePattern,
  type BoxScaleFamily,
} from '../lib/box-shapes';
import ScalePatternFretboard, {
  type FretboardMarker,
  type FretboardOtherPositionNote,
} from './ScalePatternFretboard';
import CircleOfFifthsSelector from './CircleOfFifthsSelector';
import ChordCheatSheetPanel from './ChordCheatSheetPanel';
import PracticeProgressionsPanel from './PracticeProgressionsPanel';
import ModalBoxes from './ModalBoxes';
import { buildPentatonicShapeOverlays } from '../lib/pentatonic-shape-overlays';
import { getPracticeBoxSequence } from '../lib/practice-ordering';
import { getMinorScaleDefinition, isMinorScaleFamily, spellMinorScaleNotes } from '../lib/minor-scales';
import { getMinorMode, MINOR_MODE_NAMES } from '../lib/minor-modes';
import { getMinorModeIndex, minorModeSlug, readBoxViewUrl, writeBoxViewUrl, type BoxParent } from '../lib/box-view-url';
import {
  getChordCheatSheetData,
  getPracticeProgressions,
} from '../lib/progression-recommendations';
import {
  DEFAULT_SINGLE_TARGET_TONE_STATE,
  HEXATONIC_MODE_OPTIONS,
  getHexatonicModeDisplayLabel,
  getHexatonicModeTonalCenter,
  getIntervalEffectDescriptionFromSemitones,
  getIntervalLabelFromSemitones,
  getModeLockedSingleTargetToneIds,
  getPentatonicArpeggio,
  getRelativeHeptatonicMode,
  getTargetTonePitchClass,
  getVisibleTargetTones,
  SINGLE_TARGET_TONE_CONFIGS,
  TARGET_TONE_BY_ID,
  type HexatonicModeId,
  type SingleTargetToneId,
  type TonalCenterMode,
  type VisibleTargetTone,
} from '../lib/target-tones';

interface BoxShapesProps {
  selectedMajorKey: string;
  onSelectedMajorKeyChange: (key: string) => void;
  scaleFamily?: BoxScaleFamily;
  onScaleFamilyChange?: (scaleFamily: BoxScaleFamily) => void;
  syncUrl?: boolean;
  routeUrl?: string;
}

const STANDARD_TUNING_PCS = [4, 9, 2, 7, 11, 4]; // E A D G B E
const BOX_FRET_COUNT = 24;
const CHROMATIC_DEGREE_LABELS = ['1', 'b2', '2', 'b3', '3', '4', 'b5', '5', 'b6', '6', 'b7', '7'] as const;

const SEGMENT_WRAPPER_CLASS = 'inline-flex flex-wrap justify-center rounded-lg bg-slate-800/85 p-1.5 shadow-inner shadow-black/40 ring-1 ring-white/10';
const SEGMENT_BUTTON_BASE_CLASS = 'min-h-[44px] rounded-md px-4 py-2 text-sm font-medium transition-colors focus:outline-none';
type BoxPanel = 'progressions' | 'chordNotes';
type BoxPanelVisibility = Record<BoxPanel, boolean>;
const DEFAULT_PANEL_VISIBILITY: BoxPanelVisibility = { progressions: false, chordNotes: false };
type HeptatonicSelection = HexatonicModeId | 'harmonic-minor' | 'melodic-minor';
const SKELETON_MODE_OPTIONS = [
  { id: 'harmonic-minor' as const, label: 'Harmonic Minor' },
  { id: 'melodic-minor' as const, label: 'Melodic Minor' },
];
const getPitchClassAtPosition = (stringIndex: number, fret: number) =>
  (STANDARD_TUNING_PCS[stringIndex] + fret) % 12;

function getSegmentButtonClass(isActive: boolean): string {
  return `${SEGMENT_BUTTON_BASE_CLASS} ${isActive
    ? 'bg-primary-600 text-white'
    : 'bg-slate-900/60 text-slate-300 hover:bg-slate-700/70 hover:text-slate-100'}`;
}

function buildBoxOverlays(shape: BoxShapePattern, majorCenterKey: string) {
  return buildPentatonicShapeOverlays(
    shape.skeleton?.sourcePattern ?? shape.pattern,
    shape.skeleton?.majorCenterKey ?? majorCenterKey,
    shape.skeleton?.deformation
  );
}

function getChordRootPitchClassFromSymbol(symbol: string | null): number | null {
  if (!symbol) {
    return null;
  }
  const normalized = symbol
    .trim()
    .replace(/♭/g, 'b')
    .replace(/♯/g, '#');
  const match = normalized.match(/^([A-G](?:#|b)?)/);
  if (!match) {
    return null;
  }
  return getPitchClass(match[1]);
}

function DisplaySwitch({ label, checked, onChange }: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="mt-2 flex w-full items-center gap-3 py-1"
    >
      <span
        aria-hidden="true"
        className={`relative h-5 w-9 shrink-0 rounded-full transition-colors ${checked ? 'bg-[#34C759]' : 'bg-[#E5E7EB]'}`}
      >
        <span className={`absolute left-0.5 top-0.5 h-4 w-4 rounded-full bg-white shadow-sm transition-transform ${checked ? 'translate-x-4' : ''}`} />
      </span>
      <span className="text-xs text-slate-700 dark:text-slate-300">{label}</span>
    </button>
  );
}

export default function BoxShapes(props: BoxShapesProps) {
  const [internalFamily, setInternalFamily] = useState<BoxScaleFamily>(props.scaleFamily ?? 'pentatonic');
  const [classic, setClassic] = useState(false);
  const scaleFamily = props.scaleFamily ?? internalFamily;
  const selectFamily = (family: BoxScaleFamily) => {
    setClassic(false);
    setInternalFamily(family);
    props.onScaleFamilyChange?.(family);
  };

  if (scaleFamily === 'major' && !classic) {
    return <ModalBoxes
      majorKey={props.selectedMajorKey}
      onSelectKey={props.onSelectedMajorKeyChange}
      onSelectPentatonic={() => selectFamily('pentatonic')}
      onOpenClassic={() => setClassic(true)}
      syncUrl={props.syncUrl ?? false}
      routeUrl={props.routeUrl}
    />;
  }

  return (
    <>
      {classic && scaleFamily === 'major' && (
        <div className="flex justify-center bg-slate-900 pt-3">
          <button type="button" className={getSegmentButtonClass(false)} onClick={() => setClassic(false)}>
            Return to Modal (7)
          </button>
        </div>
      )}
      <ClassicBoxShapes {...props} scaleFamily={scaleFamily} onScaleFamilyChange={selectFamily}
        syncUrl={scaleFamily !== 'major' && props.syncUrl} />
    </>
  );
}

function ClassicBoxShapes({
  selectedMajorKey,
  onSelectedMajorKeyChange,
  scaleFamily: controlledScaleFamily,
  onScaleFamilyChange,
  syncUrl = false,
  routeUrl,
}: BoxShapesProps) {
  const initialUrl = useRef(syncUrl && typeof window !== 'undefined'
    ? readBoxViewUrl(window.location.search) : {}).current;
  const [internalScaleFamily, setInternalScaleFamily] = useState<BoxScaleFamily>(controlledScaleFamily ?? 'pentatonic');
  const scaleFamily = controlledScaleFamily ?? internalScaleFamily;
  const setScaleFamily = (next: BoxScaleFamily) => {
    setInternalScaleFamily(next);
    onScaleFamilyChange?.(next);
  };
  const [hexatonicMode, setHexatonicMode] = useState<HeptatonicSelection>(() =>
    initialUrl.parent === 'harmonic-minor' || initialUrl.parent === 'melodic-minor'
      ? initialUrl.parent : (initialUrl.mode as HexatonicModeId | undefined) ?? 'off');
  const selectedSkeletonMode = hexatonicMode === 'harmonic-minor' || hexatonicMode === 'melodic-minor'
    ? hexatonicMode : null;
  const isMinorFamily = isMinorScaleFamily(scaleFamily) || (scaleFamily === 'pentatonic' && selectedSkeletonMode !== null);
  const [selectedTonalCenterMode, setTonalCenterMode] = useState<TonalCenterMode>(isMinorFamily ? 'minor' : initialUrl.center ?? 'major');
  const tonalCenterMode = isMinorFamily ? 'minor' : selectedTonalCenterMode;
  const [minorModeIndex, setMinorModeIndex] = useState(() =>
    initialUrl.parent === 'harmonic-minor' || initialUrl.parent === 'melodic-minor'
      ? getMinorModeIndex(initialUrl.parent, initialUrl.mode ?? 'off') : 0);
  const [showStandaloneMinorTargets, setShowStandaloneMinorTargets] = useState(
    scaleFamily === 'pentatonic' || !initialUrl.skeletonOnly
  );
  const showMinorTargets = scaleFamily === 'pentatonic' && selectedSkeletonMode
    ? minorModeIndex >= 0 : showStandaloneMinorTargets;
  const minorDefinition = useMemo(
    () => isMinorScaleFamily(scaleFamily) ? getMinorScaleDefinition(scaleFamily)
      : scaleFamily === 'pentatonic' && selectedSkeletonMode
        ? getMinorScaleDefinition(selectedSkeletonMode) : null,
    [scaleFamily, selectedSkeletonMode]
  );
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [showBoxControls, setShowBoxControls] = useState(true);
  const boxControlsId = useId();
  const [showRectangleAndStack, setShowRectangleAndStack] = useState(initialUrl.shapes ?? true);
  const [showIntervalLabels, setShowIntervalLabels] = useState(initialUrl.labels ?? true);
  const [showPositionLabels, setShowPositionLabels] = useState(initialUrl.positionLabels ?? true);
  const [showRootHalos, setShowRootHalos] = useState(initialUrl.halos ?? true);
  const [rootFollowsMode, setRootFollowsMode] = useState(initialUrl.rootFollowsMode ?? true);
  const [arpeggioColorsOnly, setArpeggioColorsOnly] = useState(initialUrl.arpeggioColors ?? false);
  const [practiceOrdering, setPracticeOrdering] = useState(initialUrl.practiceOrdering ?? false);
  const [twoColumns, setTwoColumns] = useState(initialUrl.twoColumns ?? false);
  const [panelVisibility, setPanelVisibility] = useState<Partial<Record<BoxScaleFamily, BoxPanelVisibility>>>(() => ({
    [scaleFamily]: { progressions: initialUrl.progressions ?? false, chordNotes: initialUrl.chordNotes ?? false },
  }));
  const { progressions: showPracticePanel, chordNotes: showCheatSheetPanel } =
    panelVisibility[scaleFamily] ?? DEFAULT_PANEL_VISIBILITY;
  const setPanelVisible = (panel: BoxPanel, visible: boolean) => {
    setPanelVisibility((current) => ({
      ...current,
      [scaleFamily]: { ...(current[scaleFamily] ?? DEFAULT_PANEL_VISIBILITY), [panel]: visible },
    }));
  };
  const [activeChordPitchClasses, setActiveChordPitchClasses] = useState<number[] | null>(null);
  const [activeChordSymbol, setActiveChordSymbol] = useState<string | null>(null);
  const [hideNonScaleChordTones, setHideNonScaleChordTones] = useState(false);
  const [showNotesFromOtherPositions, setShowNotesFromOtherPositions] = useState(initialUrl.otherPositions ?? false);
  const [singleTargetToneState, setSingleTargetToneState] = useState(() => ({
    ...DEFAULT_SINGLE_TARGET_TONE_STATE,
    ...Object.fromEntries((initialUrl.targets ?? []).map((id) => [id, true])),
  }));
  useEffect(() => {
    if (!syncUrl || typeof window === 'undefined' || !window.location.pathname.startsWith('/projects/guitar/boxes')) return;
    const parent: BoxParent = selectedSkeletonMode ?? 'diatonic';
    const mode = selectedSkeletonMode
      ? minorModeIndex < 0 ? 'off' : minorModeSlug(MINOR_MODE_NAMES[selectedSkeletonMode][minorModeIndex])
      : hexatonicMode;
    const search = writeBoxViewUrl({
      key: selectedMajorKey,
      center: tonalCenterMode,
      parent,
      mode,
      skeletonOnly: isMinorScaleFamily(scaleFamily) && !showStandaloneMinorTargets,
      progressions: showPracticePanel,
      chordNotes: showCheatSheetPanel,
      arpeggioColors: arpeggioColorsOnly,
      practiceOrdering,
      twoColumns,
      targets: SINGLE_TARGET_TONE_CONFIGS.filter(({ id }) => singleTargetToneState[id]).map(({ id }) => id),
      shapes: showRectangleAndStack,
      labels: showIntervalLabels,
      positionLabels: showPositionLabels,
      halos: showRootHalos,
      rootFollowsMode,
      otherPositions: showNotesFromOtherPositions,
    });
    const nextUrl = `${window.location.pathname}${search ? `?${search}` : ''}${window.location.hash}`;
    if (`${window.location.pathname}${window.location.search}${window.location.hash}` !== nextUrl) {
      window.history.replaceState(window.history.state, '', nextUrl);
    }
  }, [syncUrl, routeUrl, selectedMajorKey, tonalCenterMode, selectedSkeletonMode, minorModeIndex,
    showMinorTargets, showStandaloneMinorTargets, scaleFamily,
    showPracticePanel, showCheatSheetPanel, arpeggioColorsOnly, practiceOrdering, twoColumns,
    singleTargetToneState, showRectangleAndStack, showIntervalLabels, showPositionLabels, showRootHalos,
    rootFollowsMode, showNotesFromOtherPositions, hexatonicMode]);
  const controlsPanelRef = useRef<HTMLElement | null>(null);
  const fretboardsContainerRef = useRef<HTMLDivElement | null>(null);
  const circleSelectorRef = useRef<HTMLDivElement | null>(null);
  const [floatingPanelPositions, setFloatingPanelPositions] = useState<{
    leftPanelTop: number;
    rightPanelTop: number;
    leftPanelLeft: number | null;
    rightPanelLeft: number | null;
    viewportHeight: number;
  } | null>(null);

  const scaleFamilyOptions = useMemo(
    () => getBoxScaleFamilyOptions().filter((option) => option.value === 'major' || option.value === 'pentatonic'),
    []
  );

  const majorCenterKey = useMemo(
    () => (
      tonalCenterMode === 'major'
        ? selectedMajorKey
        : getRelativeMajorKeyFromMinor(selectedMajorKey)
    ),
    [selectedMajorKey, tonalCenterMode]
  );
  const minorCenterKey = useMemo(
    () => (
      tonalCenterMode === 'minor'
        ? selectedMajorKey
        : getRelativeMinorKeyFromMajor(selectedMajorKey)
    ),
    [selectedMajorKey, tonalCenterMode]
  );
  const useRelativeMode = scaleFamily === 'pentatonic' && rootFollowsMode;
  const legacyMode: HexatonicModeId = selectedSkeletonMode ? 'off' : hexatonicMode as HexatonicModeId;
  const minorMode = useMemo(
    () => scaleFamily === 'pentatonic' && selectedSkeletonMode && minorModeIndex >= 0
      ? getMinorMode(selectedSkeletonMode, minorCenterKey, minorModeIndex, { rootFollowsMode })
      : null,
    [scaleFamily, selectedSkeletonMode, minorCenterKey, minorModeIndex, rootFollowsMode]
  );
  // Keep the selected minor/major pair stable when switching modes. Only the
  // derived parent moves to supply the pitches for a parallel mode.
  const parallelMode = rootFollowsMode ? null : minorMode;
  const selectKey = useCallback((key: string) => {
    onSelectedMajorKeyChange(parallelMode?.hasMajorTriad ? getRelativeMinorKeyFromMajor(key) : key);
  }, [onSelectedMajorKeyChange, parallelMode]);
  const effectiveScaleKey = (parallelMode ? minorCenterKey : minorMode?.parentKey)
    ?? (scaleFamily === 'major' ? majorCenterKey : minorCenterKey);
  const activeScaleFamily = useMemo<BoxScaleFamily>(
    () => selectedSkeletonMode && scaleFamily === 'pentatonic' ? selectedSkeletonMode
      : scaleFamily === 'major' || isMinorScaleFamily(scaleFamily) ? scaleFamily : 'pentatonic',
    [scaleFamily, selectedSkeletonMode]
  );

  const shapePatterns = useMemo(() => {
    return generateBoxShapePatterns(effectiveScaleKey, activeScaleFamily);
  }, [effectiveScaleKey, activeScaleFamily]);

  const orderedPatterns = useMemo(
    () => getDisplayOrderedBoxPatterns(
      shapePatterns,
      activeScaleFamily,
      activeScaleFamily === 'pentatonic' && tonalCenterMode === 'major' && majorCenterKey === 'F'
        ? 2
        : undefined
    ),
    [shapePatterns, activeScaleFamily, tonalCenterMode, majorCenterKey]
  );
  const parallelShapes = useMemo(
    () => parallelMode && minorDefinition
      ? deformParallelMinorBoxes(orderedPatterns, effectiveScaleKey, minorDefinition.intervals, parallelMode.pitchClasses)
      : null,
    [parallelMode, minorDefinition, orderedPatterns, effectiveScaleKey]
  );
  const displayPatterns = parallelShapes?.boxes ?? orderedPatterns;

  const fretboardMode = minorMode ?? (useRelativeMode ? getRelativeHeptatonicMode(legacyMode, majorCenterKey) : null);
  const tonalCenterKey = tonalCenterMode === 'major' ? majorCenterKey : minorCenterKey;
  const displayRootPitchClass = fretboardMode?.pitchClasses[0] ?? getPitchClass(tonalCenterKey);
  const arpeggioPitchClasses = useMemo(() => {
    if (!minorMode) {
      return getPentatonicArpeggio(legacyMode, tonalCenterMode, majorCenterKey, minorCenterKey).pitchClasses;
    }
    const third = minorMode.family === 'major' ? 4 : 3;
    const fifth = [7, 6, 8].find((interval) => minorMode.intervals.includes(interval)) ?? 7;
    return [minorMode.rootPitchClass, (minorMode.rootPitchClass + third) % 12,
      (minorMode.rootPitchClass + fifth) % 12];
  }, [minorMode, legacyMode, tonalCenterMode, majorCenterKey, minorCenterKey]);

  const visibleTargetTones = useMemo<VisibleTargetTone[]>(
    () => minorDefinition ? (showMinorTargets ? minorDefinition.targetIntervals.map((interval) => {
      const toneId = interval === 2 ? 'majorSecond' : interval === 8 ? 'flatSix'
        : interval === 9 ? 'majorSixth' : interval === 11 ? 'majorSeventh' : 'majorThird';
      const pitchClass = (getPitchClass(effectiveScaleKey) + (parallelShapes?.moveInterval(interval) ?? interval) + 12) % 12;
      return {
        pitchClass,
        intervalFromTonalCenter: (pitchClass - displayRootPitchClass + 12) % 12,
        toneIds: [],
        fromMode: true,
        fromSingle: false,
        palette: TARGET_TONE_BY_ID[toneId].palette,
        preferFlatName: interval === 3 || interval === 8,
      };
    }) : []) : getVisibleTargetTones(
      singleTargetToneState,
      legacyMode,
      tonalCenterMode,
      majorCenterKey,
      minorCenterKey,
      { relativeMode: useRelativeMode, intervalRootPitchClass: displayRootPitchClass }
    ),
    [minorDefinition, showMinorTargets, singleTargetToneState, legacyMode, tonalCenterMode, majorCenterKey, minorCenterKey, effectiveScaleKey, useRelativeMode, displayRootPitchClass, parallelShapes]
  );

  const visibleTargetToneByPitchClass = useMemo(
    () => new Map(visibleTargetTones.map((tone) => [tone.pitchClass, tone])),
    [visibleTargetTones]
  );

  const practiceSteps = useMemo(() => practiceOrdering && scaleFamily === 'pentatonic'
    ? getPracticeBoxSequence(displayPatterns, displayRootPitchClass, {
      rootIsTarget: visibleTargetToneByPitchClass.has(displayRootPitchClass),
      skeletonOnly: !showMinorTargets,
    }) : [],
  [practiceOrdering, scaleFamily, displayPatterns, displayRootPitchClass, visibleTargetToneByPitchClass, showMinorTargets]);
  const isPracticeOrdering = practiceOrdering && scaleFamily === 'pentatonic';
  const practiceRootCount = new Set(practiceSteps.map(step => `${step.stringIndex}-${step.rootFret}`)).size;
  const fretboardEntries = isPracticeOrdering
    ? practiceSteps.map(step => ({ shape: step.shape, step }))
    : displayPatterns.map(shape => ({ shape, step: null }));

  const modeLockedSingleTargetToneIds = useMemo(
    () => getModeLockedSingleTargetToneIds(legacyMode, majorCenterKey, minorCenterKey, useRelativeMode),
    [legacyMode, majorCenterKey, minorCenterKey, useRelativeMode]
  );

  const activeChordRootPitchClass = useMemo(
    () => getChordRootPitchClassFromSymbol(activeChordSymbol),
    [activeChordSymbol]
  );
  const rootHaloPitchClass = fretboardMode
    ? displayRootPitchClass
    : activeChordRootPitchClass ?? displayRootPitchClass;

  const pitchClassLabels = useMemo(() => {
    if (!showIntervalLabels) {
      if (minorDefinition) {
        const parentKey = minorMode?.parentKey ?? effectiveScaleKey;
        const names = spellMinorScaleNotes(parentKey, minorDefinition.intervals);
        return Object.fromEntries(minorDefinition.intervals.map((interval, index) => [
          (getPitchClass(parentKey) + interval) % 12, names[index],
        ]));
      }
      return undefined;
    }

    const labels: Partial<Record<number, string>> = {};
    for (let pitchClass = 0; pitchClass < 12; pitchClass++) {
      const interval = (pitchClass - displayRootPitchClass + 12) % 12;
      const degree = CHROMATIC_DEGREE_LABELS[interval];
      labels[pitchClass] = minorDefinition ? degree.replace('b', '♭') : degree;
    }
    fretboardMode?.pitchClasses.forEach((pitchClass, index) => {
      labels[pitchClass] = fretboardMode.degreeLabels[index];
    });
    return labels;
  }, [showIntervalLabels, displayRootPitchClass, fretboardMode, minorDefinition, effectiveScaleKey, minorMode]);

  const singleTargetToneOptions = useMemo(
    () => SINGLE_TARGET_TONE_CONFIGS.map((config) => {
      const pitchClass = getTargetTonePitchClass(config, majorCenterKey, minorCenterKey);
      const interval = (pitchClass - displayRootPitchClass + 12) % 12;
      return { config, pitchClass, interval };
    }).sort((a, b) => a.interval - b.interval || a.config.id.localeCompare(b.config.id)),
    [majorCenterKey, minorCenterKey, displayRootPitchClass]
  );

  const scaleFamilyLabel = minorMode ? `${minorMode.name} (5 boxes)`
    : minorDefinition ? `${minorDefinition.label} (5 boxes)` : activeScaleFamily === 'major'
    ? 'Major (7 modes)'
    : tonalCenterMode === 'major'
      ? 'Major Pentatonic (5 boxes)'
      : 'Minor Pentatonic (5 boxes)';

  // Progression recipes describe parallel modes, so transpose the recipe to the modal tonic.
  const progressionRootKey = fretboardMode?.rootName ?? tonalCenterKey;
  const majorCenterForMode = parallelMode?.hasMajorTriad ?? (minorMode?.family === 'major');
  const progressionTonalCenter = minorMode
    ? majorCenterForMode ? 'major' : 'minor'
    : useRelativeMode && legacyMode !== 'off'
    ? getHexatonicModeTonalCenter(legacyMode)
    : tonalCenterMode;
  const progressionMajorKey = fretboardMode
    ? progressionTonalCenter === 'major' ? progressionRootKey : getRelativeMajorKeyFromMinor(progressionRootKey)
    : majorCenterKey;
  const progressionMinorKey = fretboardMode
    ? progressionTonalCenter === 'minor' ? progressionRootKey : getRelativeMinorKeyFromMajor(progressionRootKey)
    : minorCenterKey;

  const practiceProgressions = useMemo(
    () => getPracticeProgressions({
      tonalCenterMode: progressionTonalCenter,
      scaleFamily: activeScaleFamily,
      majorCenterKey: progressionMajorKey,
      minorCenterKey: progressionMinorKey,
      hexatonicMode: isMinorFamily ? 'off' : legacyMode,
      scaleIntervals: minorMode?.intervals ?? minorDefinition?.intervals ?? fretboardMode?.pitchClasses.map(
        (pitchClass) => (pitchClass - displayRootPitchClass + 12) % 12
      ),
      visibleTargetIntervals: activeScaleFamily === 'pentatonic'
        ? visibleTargetTones.map((tone) => tone.intervalFromTonalCenter)
        : [],
      minorModeIndex: selectedSkeletonMode && minorModeIndex >= 0 ? minorModeIndex : undefined,
      parentMinorKey: minorMode?.parentKey,
    }),
    [
      progressionTonalCenter,
      activeScaleFamily,
      progressionMajorKey,
      progressionMinorKey,
      legacyMode,
      visibleTargetTones,
      fretboardMode,
      displayRootPitchClass,
      isMinorFamily,
      minorDefinition,
      minorModeIndex,
      selectedSkeletonMode,
      minorMode,
    ]
  );

  const chordCheatSheetData = useMemo(
    () => getChordCheatSheetData(practiceProgressions),
    [practiceProgressions]
  );

  const cheatSheetRootPitchClasses = useMemo(
    () => [displayRootPitchClass],
    [displayRootPitchClass]
  );

  const cheatSheetAuraPitchClasses = useMemo(() => {
    const unique = new Set<number>();
    visibleTargetTones.forEach((tone) => unique.add(tone.pitchClass));
    return [...unique];
  }, [visibleTargetTones]);

  const otherPositionNotesByPatternId = useMemo(() => {
    const byPatternId = new Map<string, FretboardOtherPositionNote[]>();
    if (!showNotesFromOtherPositions) {
      return byPatternId;
    }

    const positionsByPattern = displayPatterns.map((shape) => {
      const keys = new Set<string>();
      const pattern = shape.skeleton && !showMinorTargets ? shape.skeleton.pattern : shape.pattern;
      pattern.forEach((stringFrets, stringIdx) => {
        stringFrets.forEach((fret) => {
          keys.add(`${stringIdx}:${fret}`);
        });
      });
      return { id: shape.id, keys };
    });

    positionsByPattern.forEach((current) => {
      const keys = new Set<string>();
      positionsByPattern.forEach((other) => {
        if (other.id === current.id) {
          return;
        }
        other.keys.forEach((key) => {
          if (!current.keys.has(key)) {
            keys.add(key);
          }
        });
      });

      const notePositions = [...keys].map((key) => {
        const [stringIdx, fret] = key.split(':').map((value) => Number(value));
        return { stringIdx, fret };
      });

      byPatternId.set(current.id, notePositions);
    });

    return byPatternId;
  }, [displayPatterns, showNotesFromOtherPositions, showMinorTargets]);

  const shouldShowPracticePanels = showPracticePanel || showCheatSheetPanel;
  const shouldFloatCheatSheet =
    showCheatSheetPanel && floatingPanelPositions !== null && floatingPanelPositions.leftPanelLeft !== null;
  const shouldFloatProgressions =
    showPracticePanel && floatingPanelPositions !== null && floatingPanelPositions.rightPanelLeft !== null;
  const shouldStackCheatSheet = showCheatSheetPanel && !shouldFloatCheatSheet;
  const shouldStackProgressions = showPracticePanel && !shouldFloatProgressions;

  const handleTonalCenterChange = useCallback((nextMode: TonalCenterMode) => {
    if (nextMode === tonalCenterMode) {
      return;
    }

    if (nextMode === 'minor') {
      onSelectedMajorKeyChange(getRelativeMinorKeyFromMajor(selectedMajorKey));
    } else {
      onSelectedMajorKeyChange(getRelativeMajorKeyFromMinor(selectedMajorKey));
    }
    setTonalCenterMode(nextMode);
  }, [tonalCenterMode, selectedMajorKey, onSelectedMajorKeyChange]);

  const handleScaleFamilyChange = (nextFamily: BoxScaleFamily) => {
    if (nextFamily === 'blues') {
      return;
    }
    if (nextFamily === scaleFamily) {
      return;
    }

    if (nextFamily === 'major' && tonalCenterMode !== 'major') {
      handleTonalCenterChange('major');
    }
    if (isMinorScaleFamily(nextFamily) && tonalCenterMode !== 'minor') {
      handleTonalCenterChange('minor');
    }

    setScaleFamily(nextFamily);
    if (nextFamily === 'major') {
      setSingleTargetToneState(DEFAULT_SINGLE_TARGET_TONE_STATE);
      setHexatonicMode('off');
    }
  };

  const handleHeptatonicModeSelection = useCallback((modeId: Exclude<HeptatonicSelection, 'off'>) => {
    const isMinorParent = isMinorScaleFamily(modeId);
    if (isMinorParent) setMinorModeIndex(0);

    if (hexatonicMode === modeId) {
      if (!isMinorParent) setHexatonicMode('off');
      return;
    }

    const targetTonalCenter = isMinorParent ? 'minor' : getHexatonicModeTonalCenter(modeId);
    if (targetTonalCenter !== tonalCenterMode) {
      handleTonalCenterChange(targetTonalCenter);
    }
    setHexatonicMode(modeId);
  }, [hexatonicMode, tonalCenterMode, handleTonalCenterChange]);

  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      const target = event.target as Node;
      if (circleSelectorRef.current?.contains(target)) {
        return;
      }
      setIsSettingsOpen(false);
    };

    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement
        || e.target instanceof HTMLTextAreaElement || (e.target instanceof HTMLElement && e.target.isContentEditable)
        || e.metaKey || e.altKey) {
        return;
      }

      const key = e.key;
      if (e.ctrlKey) {
        if ((key === 'm' || key === 'M') && scaleFamily === 'pentatonic' && !isMinorFamily) {
          handleTonalCenterChange(e.shiftKey ? 'major' : 'minor');
          e.preventDefault();
        }
        return;
      }
      if (/^[0-7]$/.test(key) && scaleFamily === 'pentatonic') {
        if (key === '0') {
          setHexatonicMode('off');
        } else {
          const modeId = HEXATONIC_MODE_OPTIONS[Number(key) - 1].id;
          if (hexatonicMode !== modeId) handleHeptatonicModeSelection(modeId);
        }
        e.preventDefault();
        return;
      }
      if ((key === 'm' || key === 'M') && scaleFamily === 'pentatonic') {
        // Select a parallel mode directly; the center control follows without
        // converting the tonic to its relative major or minor.
        onSelectedMajorKeyChange(progressionRootKey);
        setTonalCenterMode(key === 'm' ? 'minor' : 'major');
        setHexatonicMode(key === 'm' ? 'aeolian' : 'ionian');
        e.preventDefault();
        return;
      }
      if (key === "'" && scaleFamily === 'pentatonic') {
        if (!e.repeat) setArpeggioColorsOnly((current) => !current);
        e.preventDefault();
        return;
      }

      const naturalMap: Record<string, string> = {
        c: 'C',
        d: 'D',
        e: 'E',
        f: 'F',
        g: 'G',
        a: 'A',
        b: 'B',
      };

      const sharpMap: Record<string, string> = {
        C: 'C#',
        D: 'D#',
        F: 'F#',
        G: 'G#',
        A: 'A#',
        E: 'F',
        B: 'C',
      };

      if (naturalMap[key]) {
        selectKey(naturalMap[key]);
      } else if (sharpMap[key]) {
        selectKey(sharpMap[key]);
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [selectKey, scaleFamily, isMinorFamily, onSelectedMajorKeyChange, progressionRootKey, hexatonicMode, handleHeptatonicModeSelection, handleTonalCenterChange]);

  useEffect(() => {
    if (!shouldShowPracticePanels) {
      setFloatingPanelPositions(null);
      return;
    }

    const updateFloatingPositions = () => {
      const container = fretboardsContainerRef.current;
      if (!container || window.innerWidth < 1200) {
        setFloatingPanelPositions(null);
        return;
      }

      const controlsRect = controlsPanelRef.current?.getBoundingClientRect() ?? null;
      const rect = container.getBoundingClientRect();
      const leftPanelWidth = 260;
      const rightPanelWidth = 300;
      const gap = 12;
      const margin = 12;
      const headerClearanceOffset = 50;
      const leftCandidate = rect.left - leftPanelWidth - gap;
      const rightCandidate = rect.right + gap;
      const leftFits = leftCandidate >= margin;
      const rightFits = rightCandidate + rightPanelWidth <= window.innerWidth - margin;

      if (!leftFits && !rightFits) {
        setFloatingPanelPositions(null);
        return;
      }

      const alignedPanelTop = Math.max(margin, controlsRect?.top ?? rect.top) + headerClearanceOffset;

      setFloatingPanelPositions({
        leftPanelTop: alignedPanelTop,
        rightPanelTop: alignedPanelTop,
        leftPanelLeft: leftFits ? leftCandidate : null,
        rightPanelLeft: rightFits ? rightCandidate : null,
        viewportHeight: window.innerHeight,
      });
    };

    updateFloatingPositions();
    window.addEventListener('resize', updateFloatingPositions);
    window.addEventListener('scroll', updateFloatingPositions, true);
    return () => {
      window.removeEventListener('resize', updateFloatingPositions);
      window.removeEventListener('scroll', updateFloatingPositions, true);
    };
  }, [
    shouldShowPracticePanels,
    showPracticePanel,
    showCheatSheetPanel,
    scaleFamily,
    tonalCenterMode,
    hexatonicMode,
    displayPatterns.length,
    showBoxControls,
  ]);

  const title = selectedSkeletonMode && minorModeIndex < 0
    ? `${minorCenterKey} ${minorDefinition?.label} Skeleton - 5 Box Shapes`
    : minorMode
    ? `${minorMode.rootName} ${minorMode.name} - 5 Box Shapes`
    : minorDefinition ? `${minorCenterKey} ${minorDefinition.label} - 5 Box Shapes` : scaleFamily === 'major'
    ? `${majorCenterKey} Major System - 7 Modal Box Shapes`
    : `${tonalCenterMode === 'major' ? majorCenterKey : minorCenterKey} ${tonalCenterMode === 'major' ? 'Major' : 'Minor'} Pentatonic - 5 Box Shapes`;

  return (
    <div className="w-full bg-slate-900 min-h-screen">
      <div className="mx-auto max-w-[1860px] px-4 py-4 xl:px-6">
        <div className="space-y-4">
          <div className="text-center">
            <h1 className="px-2 text-2xl font-bold leading-tight text-white sm:text-3xl">{title}</h1>
          </div>

          <div ref={circleSelectorRef} className="relative z-40 mx-auto w-full max-w-[970px]">
            <div className="overflow-x-auto">
              <CircleOfFifthsSelector
                selectedKey={parallelMode?.rootName ?? selectedMajorKey}
                rootPitchClass={fretboardMode ? displayRootPitchClass : undefined}
                onSelectKey={selectKey}
                showSettingsButton
                isSettingsOpen={isSettingsOpen}
                onSettingsToggle={() => setIsSettingsOpen((current) => !current)}
              />
            </div>
            <p className="mt-1 text-center text-[11px] text-slate-500 sm:hidden">
              Swipe sideways to choose from all twelve keys.
            </p>

            {isSettingsOpen && (
              <div className="absolute top-24 right-0 z-50 w-64 bg-white dark:bg-slate-800 rounded-lg shadow-xl border border-slate-200 dark:border-slate-700">
                <div className="px-3 py-2">
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-500">
                    Display
                  </p>
                </div>

                <div className="border-t border-slate-200 dark:border-slate-700 px-3 py-2">
                  <div
                    onClick={() => setShowRectangleAndStack((current) => !current)}
                    className="flex items-center gap-3 cursor-pointer py-1"
                  >
                    <div className="relative flex-shrink-0" style={{ width: '36px', height: '20px' }}>
                      <div
                        className="absolute inset-0 rounded-full transition-colors"
                        style={{ backgroundColor: showRectangleAndStack ? '#34C759' : '#E5E7EB' }}
                      />
                      <div
                        className="absolute bg-white rounded-full shadow-sm pointer-events-none"
                        style={{
                          width: '16px',
                          height: '16px',
                          left: '2px',
                          top: '2px',
                          transform: showRectangleAndStack ? 'translateX(16px)' : 'translateX(0)',
                          transition: 'transform 0.2s ease',
                        }}
                      />
                    </div>
                    <span className="text-xs text-slate-700 dark:text-slate-300 select-none">
                      Show rectangle + stack
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                    Learn the shapes with{' '}
                    <a
                      href="https://fretscience.com/start"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-primary-600 underline underline-offset-2 hover:text-primary-700 dark:text-primary-400 dark:hover:text-primary-300"
                    >
                      Fret Science&apos;s free ebook
                    </a>
                  </p>

                  <div
                    onClick={() => setShowRootHalos((current) => !current)}
                    className="mt-2 flex items-center gap-3 cursor-pointer py-1"
                  >
                    <div className="relative flex-shrink-0" style={{ width: '36px', height: '20px' }}>
                      <div
                        className="absolute inset-0 rounded-full transition-colors"
                        style={{ backgroundColor: showRootHalos ? '#34C759' : '#E5E7EB' }}
                      />
                      <div
                        className="absolute bg-white rounded-full shadow-sm pointer-events-none"
                        style={{
                          width: '16px',
                          height: '16px',
                          left: '2px',
                          top: '2px',
                          transform: showRootHalos ? 'translateX(16px)' : 'translateX(0)',
                          transition: 'transform 0.2s ease',
                        }}
                      />
                    </div>
                    <span className="text-xs text-slate-700 dark:text-slate-300 select-none">
                      Show root halos
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                    Root ring highlights
                  </p>

                  <div
                    onClick={() => setShowIntervalLabels((current) => !current)}
                    className="mt-2 flex items-center gap-3 cursor-pointer py-1"
                  >
                    <div className="relative flex-shrink-0" style={{ width: '36px', height: '20px' }}>
                      <div
                        className="absolute inset-0 rounded-full transition-colors"
                        style={{ backgroundColor: showIntervalLabels ? '#34C759' : '#E5E7EB' }}
                      />
                      <div
                        className="absolute bg-white rounded-full shadow-sm pointer-events-none"
                        style={{
                          width: '16px',
                          height: '16px',
                          left: '2px',
                          top: '2px',
                          transform: showIntervalLabels ? 'translateX(16px)' : 'translateX(0)',
                          transition: 'transform 0.2s ease',
                        }}
                      />
                    </div>
                    <span className="text-xs text-slate-700 dark:text-slate-300 select-none">
                      Show interval labels
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                    Relative to the fretboard tonic
                  </p>

                  {scaleFamily !== 'major' && (
                    <DisplaySwitch label="Show position labels" checked={showPositionLabels} onChange={setShowPositionLabels} />
                  )}
                  {scaleFamily === 'pentatonic' && (
                    <>
                      <DisplaySwitch label="Root follows mode" checked={rootFollowsMode} onChange={setRootFollowsMode} />
                      <DisplaySwitch label="Arpeggio colors only (')" checked={arpeggioColorsOnly} onChange={setArpeggioColorsOnly} />
                      <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                        Keep arpeggio notes in color; show other notes and shape overlays in black and white.
                      </p>
                    </>
                  )}

                  <div
                    onClick={() => setShowNotesFromOtherPositions((current) => !current)}
                    className="mt-2 flex items-center gap-3 cursor-pointer py-1"
                  >
                    <div className="relative flex-shrink-0" style={{ width: '36px', height: '20px' }}>
                      <div
                        className="absolute inset-0 rounded-full transition-colors"
                        style={{ backgroundColor: showNotesFromOtherPositions ? '#34C759' : '#E5E7EB' }}
                      />
                      <div
                        className="absolute bg-white rounded-full shadow-sm pointer-events-none"
                        style={{
                          width: '16px',
                          height: '16px',
                          left: '2px',
                          top: '2px',
                          transform: showNotesFromOtherPositions ? 'translateX(16px)' : 'translateX(0)',
                          transition: 'transform 0.2s ease',
                        }}
                      />
                    </div>
                    <span className="text-xs text-slate-700 dark:text-slate-300 select-none">
                      Show notes from other positions
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                    Faint scale notes from the other displayed boxes
                  </p>
                </div>
              </div>
            )}
          </div>

          <section
            ref={controlsPanelRef}
            className={`relative mx-auto w-full max-w-[1320px] rounded-xl bg-slate-900/45 shadow-lg ring-1 ring-white/10 backdrop-blur-sm ${showBoxControls ? 'p-4 pt-10' : 'h-10'}`}
          >
            <button
              type="button"
              aria-expanded={showBoxControls}
              aria-controls={boxControlsId}
              aria-label={showBoxControls ? 'Hide box controls' : 'Show box controls'}
              title={showBoxControls ? 'Hide box controls' : 'Show box controls'}
              onClick={() => setShowBoxControls(current => !current)}
              className="absolute right-1 top-0 flex h-10 items-center gap-2 rounded-md px-3 text-xs text-slate-300 hover:bg-slate-700/60 focus-visible:outline focus-visible:outline-sky-400"
            >
              {!showBoxControls && <span>Show box controls</span>}
              <svg aria-hidden="true" viewBox="0 0 16 16" className={`h-4 w-4 ${showBoxControls ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" strokeWidth="1.5">
                <path d="m4 6 4 4 4-4" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
            <div id={boxControlsId} hidden={!showBoxControls}>
            <div className="grid gap-4 lg:grid-cols-3 lg:items-start">
              <div className="flex flex-col items-center text-center">
                <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                  Tonal Center
                </p>
                {parallelMode ? (
                  <p className="text-lg font-semibold text-white">{parallelMode.rootName} {progressionTonalCenter}</p>
                ) : isMinorFamily ? (
                  <p className="text-lg font-semibold text-white">{minorCenterKey} minor</p>
                ) : <div className={SEGMENT_WRAPPER_CLASS}>
                  <button
                    type="button"
                    onClick={() => handleTonalCenterChange('minor')}
                    aria-pressed={tonalCenterMode === 'minor'}
                    aria-keyshortcuts={scaleFamily === 'pentatonic' ? 'Control+m' : undefined}
                    className={getSegmentButtonClass(tonalCenterMode === 'minor')}
                  >
                    Minor
                  </button>
                  <button
                    type="button"
                    onClick={() => handleTonalCenterChange('major')}
                    aria-pressed={tonalCenterMode === 'major'}
                    aria-keyshortcuts={scaleFamily === 'pentatonic' ? 'Control+Shift+m' : undefined}
                    className={getSegmentButtonClass(tonalCenterMode === 'major')}
                  >
                    Major
                  </button>
                </div>}
                <p className="mt-1 text-xs text-slate-400">
                  {isMinorFamily && !parallelMode ? 'Circle selects the minor tonic' : `Relative pair: ${minorCenterKey} minor / ${majorCenterKey} major`}
                </p>
                {scaleFamily === 'pentatonic' && <p className="mt-1 text-xs text-slate-400">
                  Same tonic: m for minor (Aeolian), Shift+M for major (Ionian).
                </p>}
                {scaleFamily === 'pentatonic' && !isMinorFamily && <p className="mt-1 text-xs text-slate-400">
                  Relative pair: Ctrl+M for minor, Ctrl+Shift+M for major. Keeps the heptatonic selection.
                </p>}
              </div>

              <div className="flex flex-col items-center text-center">
                <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                  Box Family
                </p>
                <div className={SEGMENT_WRAPPER_CLASS}>
                  {scaleFamilyOptions.map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => handleScaleFamilyChange(option.value)}
                      aria-pressed={option.value === scaleFamily}
                      className={getSegmentButtonClass(option.value === scaleFamily)}
                    >
                      {option.value === 'major' ? 'Modal (7)' : option.value === 'pentatonic' ? 'Pentatonic (5)' : option.label}
                    </button>
                  ))}
                </div>
                <p className="mt-1 text-xs text-slate-400">{scaleFamilyLabel}</p>
              </div>

              <div className="flex flex-col items-center text-center">
                <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                  Panels
                </p>
                <div className={SEGMENT_WRAPPER_CLASS}>
                  <button
                    type="button"
                    aria-pressed={showPracticePanel}
                    onClick={() => setPanelVisible('progressions', !showPracticePanel)}
                    className={getSegmentButtonClass(showPracticePanel)}
                  >
                    Progressions
                  </button>
                  <button
                    type="button"
                    aria-pressed={showCheatSheetPanel}
                    onClick={() => setPanelVisible('chordNotes', !showCheatSheetPanel)}
                    className={getSegmentButtonClass(showCheatSheetPanel)}
                  >
                    Chord Notes
                  </button>
                </div>
                <p className="mt-1 text-xs text-slate-400">Always available without opening a menu.</p>
              </div>
            </div>

            {minorDefinition && scaleFamily !== 'pentatonic' && (
              <div className="mt-4 space-y-3 text-center text-sm text-slate-300">
                <p>
                  Skeleton: {minorDefinition.skeletonIntervals.map((interval) => CHROMATIC_DEGREE_LABELS[interval].replace('b', '♭')).join(' · ')}
                  {' + targets: '}{minorDefinition.targetIntervals.map((interval) => CHROMATIC_DEGREE_LABELS[interval].replace('b', '♭')).join(' · ')}
                </p>
                <p className="mx-auto max-w-3xl text-xs text-slate-400">
                  {scaleFamily === 'natural-minor'
                    ? 'Original minor pentatonic skeleton. Add 2 and ♭6 to hear natural minor.'
                    : 'Raise every ♭7 by one fret. Red rectangles become trapezoids and blue stacks pinch inward. Amber rings mark the raised seventh.'}
                </p>
                <button type="button" aria-pressed={showMinorTargets}
                  onClick={() => setShowStandaloneMinorTargets((current) => !current)}
                  className={getSegmentButtonClass(showMinorTargets)}>
                  Target tones
                </button>
                <p className="text-xs text-slate-400">{showMinorTargets ? 'All seven scale tones' : 'Five-note skeleton only'}</p>
              </div>
            )}

            {scaleFamily === 'pentatonic' && (
              <div className="mt-4 space-y-3 text-center">
                <div className="flex flex-col items-center">
                  <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                    Parent Scale Family
                  </p>
                  <div className={SEGMENT_WRAPPER_CLASS}>
                    <button type="button" aria-pressed={!selectedSkeletonMode}
                      onClick={() => setHexatonicMode('off')}
                      className={getSegmentButtonClass(!selectedSkeletonMode)}>Diatonic</button>
                    {SKELETON_MODE_OPTIONS.map((option) => (
                      <button key={option.id} type="button" aria-pressed={selectedSkeletonMode === option.id}
                        onClick={() => handleHeptatonicModeSelection(option.id)}
                        className={getSegmentButtonClass(selectedSkeletonMode === option.id)}>
                        <span className="block">{option.label}</span>
                        <span className="block text-[10px] text-amber-300">Raised-seventh skeleton</span>
                      </button>
                    ))}
                  </div>
                  <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                    Heptatonic Modes
                  </p>
                  <div className="inline-flex flex-wrap items-center justify-center gap-1 rounded-lg bg-slate-800/85 p-1.5 shadow-inner shadow-black/40 ring-1 ring-white/10">
                    {selectedSkeletonMode ? <>
                      <button type="button" aria-pressed={minorModeIndex < 0}
                        onClick={() => setMinorModeIndex(-1)}
                        className={getSegmentButtonClass(minorModeIndex < 0)}>Off</button>
                      {MINOR_MODE_NAMES[selectedSkeletonMode].map((name, index) => (
                        <button key={name} type="button" aria-pressed={minorModeIndex === index}
                          onClick={() => setMinorModeIndex(index)}
                          className={getSegmentButtonClass(minorModeIndex === index)}>{name}</button>
                      ))}
                    </> : <>
                    <button
                      type="button"
                      onClick={() => setHexatonicMode('off')}
                      aria-pressed={hexatonicMode === 'off'}
                      aria-keyshortcuts="0"
                      className={getSegmentButtonClass(hexatonicMode === 'off')}
                    >
                      Off
                    </button>
                    {HEXATONIC_MODE_OPTIONS.map((modeOption, index) => {
                      const isActive = hexatonicMode === modeOption.id;
                      return (
                        <button
                          key={modeOption.id}
                          type="button"
                          onClick={() => handleHeptatonicModeSelection(modeOption.id)}
                          aria-pressed={isActive}
                          aria-keyshortcuts={String(index + 1)}
                          className={getSegmentButtonClass(isActive)}
                          title={useRelativeMode ? `${modeOption.label} from ${majorCenterKey} major` : modeOption.description}
                        >
                          {modeOption.label}
                        </button>
                      );
                    })}
                    </>}
                  </div>
                  {!selectedSkeletonMode && (
                    <p className="mt-1 text-xs text-slate-400">
                      Keys: 0 Off · 1 Ionian · 2 Dorian · 3 Phrygian · 4 Lydian · 5 Mixolydian · 6 Aeolian · 7 Locrian
                    </p>
                  )}
                  {fretboardMode && hexatonicMode !== 'off' && (
                    <p className="mt-1 text-xs text-slate-400">
                      {minorMode?.parentKey ?? fretboardMode.rootName} {selectedSkeletonMode
                        ? minorDefinition?.label
                        : getHexatonicModeDisplayLabel(legacyMode === 'off' ? 'aeolian' : legacyMode)}
                      {minorMode && minorModeIndex !== 0 && ` → ${minorMode.rootName} ${minorMode.name}`}
                    </p>
                  )}
                  {selectedSkeletonMode && minorDefinition && (
                    <div className="mt-3 space-y-2 text-sm text-slate-300">
                      {parallelMode && minorModeIndex !== 0 ? (
                        <p>{parallelMode.degreeLabels.join(' · ')}</p>
                      ) : (
                        <p>Parent skeleton {minorDefinition.skeletonIntervals.map((interval) => CHROMATIC_DEGREE_LABELS[interval].replace('b', '♭')).join(' · ')}
                          {' · Targets '}{minorDefinition.targetIntervals.map((interval) => CHROMATIC_DEGREE_LABELS[interval].replace('b', '♭')).join(' · ')}</p>
                      )}
                      {minorModeIndex < 0 && <p className="text-xs text-slate-400">Five-note skeleton only. Choose a mode to add its two target tones.</p>}
                    </div>
                  )}
                </div>

                {!selectedSkeletonMode && <div className="flex flex-col items-center">
                  <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                    Single-Note Targets
                  </p>
                  <div className="grid w-full grid-cols-2 gap-1 rounded-lg bg-slate-800/85 p-1.5 shadow-inner shadow-black/40 ring-1 ring-white/10 sm:grid-cols-3 lg:flex lg:items-stretch lg:justify-center">
                    {singleTargetToneOptions.map(({ config, pitchClass, interval }) => {
                      const isVisible = visibleTargetToneByPitchClass.has(pitchClass);
                      const isLockedByMode = modeLockedSingleTargetToneIds.has(config.id);
                      const modeDegreeIndex = fretboardMode?.pitchClasses.indexOf(pitchClass) ?? -1;
                      const intervalLabel = fretboardMode?.degreeLabels[modeDegreeIndex] ?? getIntervalLabelFromSemitones(interval);
                      const intervalEffectDescription = getIntervalEffectDescriptionFromSemitones(interval);
                      return (
                        <button
                          key={config.id}
                          type="button"
                          disabled={isLockedByMode}
                          onClick={() => {
                            if (isLockedByMode) {
                              return;
                            }
                            setSingleTargetToneState((current) => ({
                              ...current,
                              [config.id]: !current[config.id],
                            }));
                          }}
                          className={[
                            'inline-flex min-h-[44px] min-w-0 flex-col items-center gap-1 rounded-md px-2 py-2 text-center text-sm font-medium transition-colors lg:flex-1',
                            isVisible
                              ? 'bg-primary-600 text-white'
                              : 'bg-slate-900/60 text-slate-300 hover:bg-slate-700/70 hover:text-slate-100',
                            isLockedByMode ? 'cursor-not-allowed opacity-80' : '',
                          ].join(' ')}
                          title={isLockedByMode ? 'Already included by the selected heptatonic mode' : undefined}
                        >
                          <span className="inline-flex items-center gap-2">
                            <span
                              className="inline-block h-2.5 w-2.5 rounded-full"
                              style={{ backgroundColor: config.palette.mid }}
                            />
                            <span>{`Add ${intervalLabel} targets`}</span>
                          </span>
                          <span className={`text-xs ${isVisible ? 'text-slate-100' : 'text-slate-400'}`}>
                            {isLockedByMode ? `${intervalEffectDescription} (mode)` : intervalEffectDescription}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>}
              </div>
            )}
            </div>
          </section>

          <div>
                {scaleFamily === 'pentatonic' && <div className="mb-5 flex flex-col items-center gap-2 text-center">
                  <div className="flex flex-wrap items-center justify-center gap-3">
                  <button type="button" aria-pressed={practiceOrdering}
                    onClick={() => setPracticeOrdering(current => !current)}
                    className={`min-h-[52px] rounded-xl border px-7 py-3 text-base font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-sky-300 ${practiceOrdering
                      ? 'border-sky-300 bg-sky-500 text-slate-950 shadow-lg shadow-sky-950/40'
                      : 'border-sky-700 bg-slate-800 text-sky-100 hover:bg-sky-900'}`}>
                    Practice ordering
                    <span aria-hidden="true" className="ml-3 text-sm">{practiceOrdering ? 'On' : 'Off'}</span>
                  </button>
                  {isPracticeOrdering && <button type="button" aria-pressed={twoColumns}
                    onClick={() => setTwoColumns(current => !current)}
                    className={`min-h-[52px] rounded-xl border px-7 py-3 text-base font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-sky-300 ${twoColumns
                      ? 'border-sky-300 bg-sky-500 text-slate-950 shadow-lg shadow-sky-950/40'
                      : 'border-sky-700 bg-slate-800 text-sky-100 hover:bg-sky-900'}`}>
                    Two columns
                    <span aria-hidden="true" className="ml-3 text-sm">{twoColumns ? 'On' : 'Off'}</span>
                  </button>}
                  </div>
                  <p className="text-sm text-slate-300">
                    {isPracticeOrdering
                      ? `String 6 → 1 · Behind the root, then toward the bridge · ${practiceRootCount} roots · ${practiceSteps.length} fretboards`
                      : 'Practice the existing shapes around each root, from string 6 to string 1.'}
                  </p>
                  {isPracticeOrdering && <p className="text-xs text-slate-400">
                    Each position stays fixed. Roots at the edge may have just one shape.
                  </p>}
                </div>}
                <div ref={fretboardsContainerRef} className={isPracticeOrdering
                  ? `relative gap-5 ${twoColumns ? 'columns-2' : 'columns-1'}`
                  : 'relative flex flex-col gap-1'}>
                {fretboardEntries.map(({ shape: shapeData, step }, stepIndex) => {
                let patternForRender = shapeData.skeleton && !showMinorTargets
                  ? shapeData.skeleton.pattern : shapeData.pattern;
                const markers: FretboardMarker[] = [];
                if (step) markers.push({ positions: [[step.stringIndex, step.rootFret]],
                  stroke: '#7dd3fc', strokeWidth: 3, ringOffset: 9 });
                const ghostNotes: {
                  stringIdx: number;
                  fret: number;
                  preferFlatName?: boolean;
                  vibePalette?: {
                    outer: string;
                    mid: string;
                    inner: string;
                  };
                }[] = [];
                const focusedShapeOverlays = (activeScaleFamily === 'pentatonic' || isMinorFamily) && showRectangleAndStack
                  ? buildBoxOverlays(shapeData, majorCenterKey)
                  : [];
                const faintOtherShapeOverlays = (activeScaleFamily === 'pentatonic' || isMinorFamily)
                  && showRectangleAndStack
                  && showNotesFromOtherPositions
                  ? displayPatterns
                    .filter((otherShape) => otherShape.id !== shapeData.id)
                    .flatMap((otherShape) => (
                      buildBoxOverlays(otherShape, majorCenterKey).map((overlay, overlayIndex) => ({
                        ...overlay,
                        id: `other-${otherShape.id}-${overlay.id}-${overlayIndex}`,
                        strokeWidth: Math.max(1.4, (overlay.strokeWidth ?? 2.5) - 0.9),
                        opacity: Math.min(overlay.opacity ?? 0.9, 0.32),
                        fillOpacity: Math.min(overlay.fillOpacity ?? 0.5, 0.22),
                      }))
                    ))
                  : [];
                const shapeOverlaysForRender = [
                  ...faintOtherShapeOverlays,
                  ...focusedShapeOverlays,
                ];
                const temporaryNonScaleToneStyleByPitchClass = new Map<
                  number,
                  {
                    preferFlatName: boolean;
                    vibePalette: { outer: string; mid: string; inner: string };
                  }
                >();

                if (shapeData.skeleton) {
                  visibleTargetTones.forEach((tone) => {
                    const positions: [number, number][] = [];
                    patternForRender.forEach((frets, stringIndex) => frets.forEach((fret) => {
                      if (getPitchClassAtPosition(stringIndex, fret) === tone.pitchClass) {
                        positions.push([stringIndex, fret]);
                      }
                    }));
                    markers.push({ positions, stroke: tone.palette.inner, variant: 'vibe',
                      vibePalette: tone.palette, preferFlatName: tone.preferFlatName });
                  });
                  if (shapeData.skeleton.deformation.degreeShifts[10] === 1) {
                    const positions: [number, number][] = [];
                    shapeData.skeleton.pattern.forEach((frets, stringIndex) => frets.forEach((fret) => {
                      if ((getPitchClassAtPosition(stringIndex, fret) - getPitchClass(effectiveScaleKey) + 12) % 12 === 11) {
                        positions.push([stringIndex, fret]);
                      }
                    }));
                    markers.push({ positions, stroke: '#fbbf24', strokeWidth: 3, ringOffset: 4 });
                  }
                }

                if (activeScaleFamily === 'pentatonic' && !shapeData.skeleton && visibleTargetTones.length > 0) {
                  const mergedPattern = shapeData.pattern.map((stringFrets) => new Set(stringFrets));
                  const minFret = Math.max(0, shapeData.windowStart);
                  const maxFret = Math.min(BOX_FRET_COUNT, shapeData.windowEnd);
                  const minimumTargetsPerPitchClass = 2;
                  const focusFret = maxFret + 1;

                  visibleTargetTones.forEach((tone) => {
                    const targetPitchClass = tone.pitchClass;
                    const targetPositions: [number, number][] = [];
                    const targetPositionKeys = new Set<string>();

                    const addTargetPosition = (stringIndex: number, fret: number) => {
                      const key = `${stringIndex}:${fret}`;
                      if (targetPositionKeys.has(key)) {
                        return;
                      }
                      targetPositionKeys.add(key);
                      mergedPattern[stringIndex].add(fret);
                      targetPositions.push([stringIndex, fret]);
                    };

                    const matchesTargetPitchClass = (stringIndex: number, fret: number) =>
                      getPitchClassAtPosition(stringIndex, fret) === targetPitchClass;

                    // Primary pass: flood this target note inside the current box window.
                    for (let stringIndex = 0; stringIndex < 6; stringIndex++) {
                      // Include a target a semitone before this string's first
                      // pentatonic note, even just outside the window or at the nut.
                      const leadingFret = shapeData.pattern[stringIndex][0] - 1;
                      if (leadingFret >= 0 && matchesTargetPitchClass(stringIndex, leadingFret)) {
                        addTargetPosition(stringIndex, leadingFret);
                      }

                      for (let fret = minFret; fret <= maxFret; fret++) {
                        if (matchesTargetPitchClass(stringIndex, fret)) {
                          addTargetPosition(stringIndex, fret);
                        }
                      }
                    }

                    // Completion pass: guarantee at least two targets for each active tone.
                    let count = targetPositions.length;
                    while (count < minimumTargetsPerPitchClass) {
                      let bestCandidate: { stringIndex: number; fret: number; score: number } | null = null;

                      for (let stringIndex = 0; stringIndex < 6; stringIndex++) {
                        for (let fret = 0; fret <= BOX_FRET_COUNT; fret++) {
                          if (!matchesTargetPitchClass(stringIndex, fret)) {
                            continue;
                          }

                          const key = `${stringIndex}:${fret}`;
                          if (targetPositionKeys.has(key)) {
                            continue;
                          }

                          const score = Math.abs(fret - focusFret) + (fret < minFret ? 0.5 : 0);
                          if (
                            !bestCandidate
                            || score < bestCandidate.score
                            || (score === bestCandidate.score && fret < bestCandidate.fret)
                          ) {
                            bestCandidate = { stringIndex, fret, score };
                          }
                        }
                      }

                      if (!bestCandidate) {
                        break;
                      }

                      addTargetPosition(bestCandidate.stringIndex, bestCandidate.fret);
                      count += 1;
                    }

                    // In the open G major / E minor box, reach for F# at fret 4 on the D string.
                    if (minorCenterKey === 'E' && shapeData.shapeNumber === 1 && matchesTargetPitchClass(2, 4)) {
                      addTargetPosition(2, 4);
                    }

                    // The E strings always mirror in these box shapes, so a target
                    // borrowed onto one E string must appear on the other as well.
                    [...targetPositions].forEach(([stringIndex, fret]) => {
                      if (stringIndex === 0) {
                        addTargetPosition(5, fret);
                      } else if (stringIndex === 5) {
                        addTargetPosition(0, fret);
                      }
                    });

                    if (targetPositions.length > 0) {
                      markers.push({
                        positions: targetPositions,
                        stroke: tone.palette.inner,
                        strokeWidth: 2,
                        ringOffset: 3,
                        variant: 'vibe',
                        vibePalette: tone.palette,
                        preferFlatName: tone.preferFlatName,
                      });
                    }
                  });

                  patternForRender = mergedPattern.map(
                    (stringFrets) => [...stringFrets].sort((a, b) => a - b)
                  );
                }

                const rootPositionsForRender: [number, number][] = [];
                patternForRender.forEach((stringFrets, stringIndex) => {
                  stringFrets.forEach((fret) => {
                    if (getPitchClassAtPosition(stringIndex, fret) === rootHaloPitchClass) {
                      rootPositionsForRender.push([stringIndex, fret]);
                    }
                  });
                });
                if (
                  activeChordPitchClasses
                  && activeChordPitchClasses.length > 0
                  && !hideNonScaleChordTones
                ) {
                  const visiblePitchClasses = new Set<number>();
                  patternForRender.forEach((stringFrets, stringIndex) => {
                    stringFrets.forEach((fret) => {
                      visiblePitchClasses.add(getPitchClassAtPosition(stringIndex, fret));
                    });
                  });

                  const missingPitchClasses = [...new Set(activeChordPitchClasses)]
                    .map((pitchClass) => ((pitchClass % 12) + 12) % 12)
                    .filter((pitchClass) => !visiblePitchClasses.has(pitchClass));

                  missingPitchClasses.forEach((pitchClass) => {
                    const fromVisibleTarget = visibleTargetToneByPitchClass.get(pitchClass);
                    if (fromVisibleTarget) {
                      temporaryNonScaleToneStyleByPitchClass.set(pitchClass, {
                        preferFlatName: fromVisibleTarget.preferFlatName,
                        vibePalette: fromVisibleTarget.palette,
                      });
                      return;
                    }

                    const configForInterval = singleTargetToneOptions.find(
                      (option) => option.pitchClass === pitchClass
                    )?.config;

                    if (configForInterval) {
                      temporaryNonScaleToneStyleByPitchClass.set(pitchClass, {
                        preferFlatName: configForInterval.preferFlatName,
                        vibePalette: configForInterval.palette,
                      });
                    }
                  });

                  if (missingPitchClasses.length > 0) {
                    const minFret = Math.max(0, shapeData.windowStart);
                    const maxFret = Math.min(BOX_FRET_COUNT, shapeData.windowEnd);
                    const centerFret = (minFret + maxFret) / 2;

                    const getCandidates = (pitchClass: number, fretStart: number, fretEnd: number) => {
                      const candidates: { stringIdx: number; fret: number; score: number }[] = [];
                      for (let stringIdx = 0; stringIdx < 6; stringIdx++) {
                        for (let fret = fretStart; fret <= fretEnd; fret++) {
                          if (getPitchClassAtPosition(stringIdx, fret) !== pitchClass) {
                            continue;
                          }
                          const score = Math.abs(fret - centerFret) + Math.abs(stringIdx - 2.5) * 0.35;
                          candidates.push({ stringIdx, fret, score });
                        }
                      }

                      return candidates.sort((a, b) => {
                        if (a.score !== b.score) {
                          return a.score - b.score;
                        }
                        if (a.fret !== b.fret) {
                          return a.fret - b.fret;
                        }
                        return a.stringIdx - b.stringIdx;
                      });
                    };

                    missingPitchClasses.forEach((pitchClass) => {
                      const temporaryToneStyle = temporaryNonScaleToneStyleByPitchClass.get(pitchClass);
                      const inWindowCandidates = getCandidates(pitchClass, minFret, maxFret);
                      const pickedCandidates = inWindowCandidates.length > 0
                        ? inWindowCandidates.slice(0, 2)
                        : getCandidates(pitchClass, 0, BOX_FRET_COUNT).slice(0, 2);

                      pickedCandidates.forEach(({ stringIdx, fret }) => {
                        const key = `${stringIdx}:${fret}`;
                        if (!ghostNotes.some((note) => `${note.stringIdx}:${note.fret}` === key)) {
                          ghostNotes.push({
                            stringIdx,
                            fret,
                            preferFlatName: temporaryToneStyle?.preferFlatName,
                            vibePalette: temporaryToneStyle?.vibePalette,
                          });
                        }
                      });
                    });
                  }
                }

                const otherPositionNotesForRender = (otherPositionNotesByPatternId.get(shapeData.id) ?? [])
                  .map((note) => ({ ...note }));
                let ghostNotesForRender = ghostNotes;

                if (showNotesFromOtherPositions && temporaryNonScaleToneStyleByPitchClass.size > 0) {
                  const otherPositionKeys = new Set(
                    otherPositionNotesForRender.map((note) => `${note.stringIdx}:${note.fret}`)
                  );

                  // Promote matching "other-position" notes to temporary non-scale markers.
                  otherPositionNotesForRender.forEach((note) => {
                    const pitchClass = getPitchClassAtPosition(note.stringIdx, note.fret);
                    const temporaryToneStyle = temporaryNonScaleToneStyleByPitchClass.get(pitchClass);
                    if (!temporaryToneStyle) {
                      return;
                    }
                    note.isTemporaryNonScale = true;
                    note.preferFlatName = note.preferFlatName || temporaryToneStyle.preferFlatName;
                    note.vibePalette = temporaryToneStyle.vibePalette;
                  });

                  // Also project those temporary tones across the *other* box windows so they appear
                  // across the neck with the non-focused-position layer.
                  displayPatterns
                    .filter((otherShape) => otherShape.id !== shapeData.id)
                    .forEach((otherShape) => {
                      const minFret = Math.max(0, otherShape.windowStart);
                      const maxFret = Math.min(BOX_FRET_COUNT, otherShape.windowEnd);
                      temporaryNonScaleToneStyleByPitchClass.forEach((temporaryToneStyle, pitchClass) => {
                        for (let stringIdx = 0; stringIdx < 6; stringIdx++) {
                          for (let fret = minFret; fret <= maxFret; fret++) {
                            if (getPitchClassAtPosition(stringIdx, fret) !== pitchClass) {
                              continue;
                            }
                            const key = `${stringIdx}:${fret}`;
                            if (otherPositionKeys.has(key)) {
                              continue;
                            }
                            otherPositionKeys.add(key);
                            otherPositionNotesForRender.push({
                              stringIdx,
                              fret,
                              preferFlatName: temporaryToneStyle.preferFlatName,
                              isTemporaryNonScale: true,
                              vibePalette: temporaryToneStyle.vibePalette,
                            });
                          }
                        }
                      });
                    });
                }

                if (showNotesFromOtherPositions && ghostNotes.length > 0) {
                  const otherPositionKeys = new Set(
                    otherPositionNotesForRender.map((note) => `${note.stringIdx}:${note.fret}`)
                  );
                  ghostNotes.forEach((note) => {
                    const key = `${note.stringIdx}:${note.fret}`;
                    if (otherPositionKeys.has(key)) {
                      return;
                    }
                    otherPositionKeys.add(key);
                    otherPositionNotesForRender.push({
                      stringIdx: note.stringIdx,
                      fret: note.fret,
                      preferFlatName: note.preferFlatName,
                      isTemporaryNonScale: true,
                      vibePalette: note.vibePalette,
                    });
                  });
                  ghostNotesForRender = [];
                }

                return (
                  <div key={step?.id ?? shapeData.id} className={step ? 'mb-4 break-inside-avoid rounded-xl border border-sky-900/60 bg-slate-900/30 p-2 sm:p-3' : undefined}>
                  {step && <p className="mb-2 flex flex-wrap items-center gap-x-3 gap-y-1 px-1 text-sm text-slate-300">
                    <span className="font-semibold text-sky-200">{stepIndex + 1}. String {6 - step.stringIndex} · {progressionRootKey} at {step.rootFret === 0 ? 'open string' : `fret ${step.rootFret}`}</span>
                    <span>{step.direction === 'behind' ? 'Behind the root' : 'Toward the bridge'}{step.rootFret === 0 && ' · Open-string start'}</span>
                  </p>}
                  <ScalePatternFretboard
                    key={`${scaleFamily}-${selectedMajorKey}-${effectiveScaleKey}-${shapeData.id}`}
                    title={shapeData.label}
                    positionLabel={showPositionLabels ? getBoxPositionLabel(shapeData, displayRootPitchClass) : undefined}
                    selectedKey={effectiveScaleKey}
                    pattern={patternForRender}
                    rootPositions={rootPositionsForRender}
                    rootPitchClassOverride={rootHaloPitchClass}
                    otherPositionNotes={otherPositionNotesForRender}
                    ghostNotes={ghostNotesForRender}
                    markers={markers}
                    shapeOverlays={shapeOverlaysForRender}
                    pitchClassLabels={pitchClassLabels}
                    showRootHalos={showRootHalos}
                    activeChordPitchClasses={activeChordPitchClasses ?? undefined}
                    colorPitchClassesOnly={scaleFamily === 'pentatonic' && arpeggioColorsOnly ? arpeggioPitchClasses : undefined}
                    numFrets={BOX_FRET_COUNT}
                    titlePlacement="left"
                    showTitle={scaleFamily === 'major'}
                  />
                  </div>
                );
                })}
              </div>

            {shouldShowPracticePanels && shouldFloatCheatSheet && floatingPanelPositions && (
              <div
                className="fixed z-40"
                style={{
                  top: `${floatingPanelPositions.leftPanelTop}px`,
                  left: `${floatingPanelPositions.leftPanelLeft}px`,
                  width: '260px',
                }}
              >
                <ChordCheatSheetPanel
                  data={chordCheatSheetData}
                  rootPitchClasses={cheatSheetRootPitchClasses}
                  auraPitchClasses={cheatSheetAuraPitchClasses}
                  activeChordPitchClasses={activeChordPitchClasses ?? undefined}
                  activeChordSymbol={activeChordSymbol ?? undefined}
                  onClose={() => setPanelVisible('chordNotes', false)}
                />
              </div>
            )}

            {shouldShowPracticePanels && shouldFloatProgressions && floatingPanelPositions && (
              <div
                className="fixed z-40"
                style={{
                  top: `${floatingPanelPositions.rightPanelTop}px`,
                  left: `${floatingPanelPositions.rightPanelLeft}px`,
                  width: '300px',
                }}
              >
                <PracticeProgressionsPanel
                  tonalCenterMode={progressionTonalCenter}
                  tonalKey={progressionRootKey}
                  majorCenterKey={progressionMajorKey}
                  minorCenterKey={progressionMinorKey}
                  scaleFamilyLabel={scaleFamilyLabel}
                  progressions={practiceProgressions}
                  panelHeightPx={floatingPanelPositions.viewportHeight - floatingPanelPositions.rightPanelTop - 12}
                  onActiveChordPitchClassesChange={setActiveChordPitchClasses}
                  onActiveChordSymbolChange={setActiveChordSymbol}
                  onHideNonScaleChordTonesChange={setHideNonScaleChordTones}
                  onClose={() => setPanelVisible('progressions', false)}
                />
              </div>
            )}

            {shouldShowPracticePanels && (shouldStackCheatSheet || shouldStackProgressions) && (
              <div className="mt-4 space-y-3">
                {shouldStackCheatSheet && (
                  <ChordCheatSheetPanel
                    data={chordCheatSheetData}
                    rootPitchClasses={cheatSheetRootPitchClasses}
                    auraPitchClasses={cheatSheetAuraPitchClasses}
                    activeChordPitchClasses={activeChordPitchClasses ?? undefined}
                    activeChordSymbol={activeChordSymbol ?? undefined}
                    onClose={() => setPanelVisible('chordNotes', false)}
                  />
                )}
                {shouldStackProgressions && (
                  <PracticeProgressionsPanel
                    tonalCenterMode={progressionTonalCenter}
                    tonalKey={progressionRootKey}
                    majorCenterKey={progressionMajorKey}
                    minorCenterKey={progressionMinorKey}
                    scaleFamilyLabel={scaleFamilyLabel}
                    progressions={practiceProgressions}
                    onActiveChordPitchClassesChange={setActiveChordPitchClasses}
                    onActiveChordSymbolChange={setActiveChordSymbol}
                    onHideNonScaleChordTonesChange={setHideNonScaleChordTones}
                    onClose={() => setPanelVisible('progressions', false)}
                  />
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
