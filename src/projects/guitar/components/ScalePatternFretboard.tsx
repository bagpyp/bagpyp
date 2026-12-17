'use client';

import React, { useEffect, useId, useMemo, useState } from 'react';
import type { CagedForm } from '../lib/box-shapes';
import {
  calculateFretYPositions,
  getNoteAtPosition,
  getNoteYPosition,
  getStringThickness,
  toFlatEnharmonic,
} from '../lib/fretboard-physics';
import { getAllNoteColorsInCircleOfFifths, getNoteColor } from '../lib/note-colors';
import { DIMENSIONS, calculateAllStringYPositions } from '../lib/fretboard-dimensions';
import { playNote, resumeAudioContext, stopAllSounds } from '../lib/sound';

export interface FretboardMarker {
  positions: [number, number][];
  stroke: string;
  strokeWidth?: number;
  opacity?: number;
  dashArray?: string;
  ringOffset?: number;
  variant?: 'ring' | 'vibe' | 'blue-vibe';
  preferFlatName?: boolean;
  vibePalette?: {
    outer: string;
    mid: string;
    inner: string;
  };
}

export interface FretboardShapeOverlay {
  id: string;
  points: [number, number][];
  stroke: string;
  strokeWidth?: number;
  opacity?: number;
  fill?: string;
  fillOpacity?: number;
  dashArray?: string;
}

export interface FretboardGhostNote {
  stringIdx: number;
  fret: number;
  preferFlatName?: boolean;
  vibePalette?: {
    outer: string;
    mid: string;
    inner: string;
  };
}

export interface FretboardOtherPositionNote {
  stringIdx: number;
  fret: number;
  preferFlatName?: boolean;
  isTemporaryNonScale?: boolean;
  vibePalette?: {
    outer: string;
    mid: string;
    inner: string;
  };
}

interface PositionLabel {
  number: number;
  form: CagedForm;
}

// Draw the five slanted numerals at a consistent weight at every zoom level.
const POSITION_NUMERALS: Record<number, string> = {
  1: 'M-6 -5 L1 -10 V10 M-5 10 H6',
  2: 'M-7 -5 C-5 -13 7 -12 7 -5 C7 1 -3 3 -7 10 H7',
  3: 'M-7 -10 H6 L-2 -1 C9 -4 10 10 0 10 Q-5 10 -7 6',
  4: 'M1 -10 L-8 4 H8 M4 -4 V10',
  5: 'M6 -10 H-5 L-6 -1 C11 -9 10 10 0 10 Q-5 10 -7 6',
};

function PositionBadge({ label, x, y }: { label: PositionLabel; x: number; y: number }) {
  return (
    <g
      role="img"
      aria-label={`Position ${label.number}, ${label.form} shape`}
      transform={`translate(${x} ${y})`}
      pointerEvents="none"
      className="select-none"
    >
      <circle r="23" fill="#0f172a" />
      <circle r="20" fill="none" stroke="#f8fafc" strokeWidth="2" />
      <path
        d={POSITION_NUMERALS[label.number]}
        transform="skewX(-10)"
        fill="none"
        stroke="#f8fafc"
        strokeWidth="4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <g transform="translate(20 16)">
        <circle r="13" fill="#bae6fd" stroke="#0f172a" strokeWidth="2" />
        <text
          textAnchor="middle"
          y="6.5"
          fill="#0f172a"
          fontFamily="Georgia, 'Times New Roman', serif"
          fontStyle="italic"
          fontWeight="bold"
          fontSize="19"
        >
          {label.form}
        </text>
      </g>
    </g>
  );
}

interface ScalePatternFretboardProps {
  title: string;
  positionLabel?: PositionLabel;
  selectedKey: string;
  pattern: number[][];
  rootPositions: [number, number][];
  rootPitchClassOverride?: number | null;
  otherPositionNotes?: FretboardOtherPositionNote[];
  ghostNotes?: FretboardGhostNote[];
  activeChordPitchClasses?: number[];
  colorPitchClassesOnly?: readonly number[];
  markers?: FretboardMarker[];
  shapeOverlays?: FretboardShapeOverlay[];
  pitchClassLabels?: Partial<Record<number, string>>;
  showRootHalos?: boolean;
  showChromaticNotes?: boolean;
  numFrets?: number;
  fretRange?: { start: number; end: number };
  titlePlacement?: 'top' | 'left';
  showTitle?: boolean;
}

function hasPosition(
  positions: [number, number][],
  stringIdx: number,
  fret: number
): boolean {
  return positions.some(([s, f]) => s === stringIdx && f === fret);
}

function getFretMarkerXPosition(
  fretNum: number,
  fretYPositions: number[],
  startFret: number
): number {
  const fretIndex = fretNum - startFret;
  if (fretIndex <= 0 || fretIndex >= fretYPositions.length) {
    return getNoteYPosition(fretNum, fretYPositions, startFret);
  }
  const left = fretYPositions[fretIndex - 1];
  const right = fretYPositions[fretIndex];
  return left + ((right - left) * 0.5);
}

export default function ScalePatternFretboard({
  title,
  positionLabel,
  selectedKey,
  pattern,
  rootPositions,
  rootPitchClassOverride,
  otherPositionNotes = [],
  ghostNotes = [],
  activeChordPitchClasses,
  colorPitchClassesOnly,
  markers = [],
  shapeOverlays = [],
  pitchClassLabels,
  showRootHalos = true,
  showChromaticNotes = false,
  numFrets = 24,
  fretRange,
  titlePlacement = 'top',
  showTitle = true,
}: ScalePatternFretboardProps) {
  const [hoveredNote, setHoveredNote] = useState<{ string: number; fret: number } | null>(null);
  const overlayClipPathId = useId();
  const inactiveToneFilterId = useId();
  const monochromeFilterId = useId();

  const startFret = fretRange?.start ?? DIMENSIONS.startFret;
  const endFret = fretRange?.end ?? startFret + numFrets;
  const fretCount = endFret - startFret;
  const boardWidth = fretRange ? fretCount * 76 : DIMENSIONS.svgWidth;
  const viewBoxWidth = boardWidth + DIMENSIONS.openStringOffset;
  const fretYPositions = calculateFretYPositions(startFret, fretCount, boardWidth);
  const stringYPositions = calculateAllStringYPositions();
  const allNoteColors = getAllNoteColorsInCircleOfFifths();
  const defaultVibePalette = {
    outer: '#0ea5e9',
    mid: '#38bdf8',
    inner: '#7dd3fc',
  };
  const fretboardTop = stringYPositions[5] - DIMENSIONS.fretLineExtensionTop;
  const fretboardBottom = stringYPositions[0] + DIMENSIONS.fretLineExtensionBottom;
  const fretboardHeight = fretboardBottom - fretboardTop;
  const stringGap = stringYPositions[1] - stringYPositions[0];
  const getRenderedXForFret = (fret: number) => {
    if (fret === 0) {
      // Open strings should sit left of the nut, similar to fretted notes
      // sitting slightly left of their fret wire.
      return DIMENSIONS.openStringOffset * 0.45;
    }
    return getNoteYPosition(fret, fretYPositions, startFret) + DIMENSIONS.openStringOffset;
  };
  const getOverlayY = (stringPosition: number) => {
    if (Number.isInteger(stringPosition) && stringPosition >= 0 && stringPosition <= 5) {
      return stringYPositions[stringPosition];
    }

    if (stringPosition <= 0) {
      return stringYPositions[0] + (stringPosition * stringGap);
    }

    if (stringPosition >= 5) {
      return stringYPositions[5] + ((stringPosition - 5) * stringGap);
    }

    const lowerString = Math.floor(stringPosition);
    const upperString = Math.ceil(stringPosition);
    const lowerY = stringYPositions[lowerString];
    const upperY = stringYPositions[upperString];
    const t = stringPosition - lowerString;
    return lowerY + ((upperY - lowerY) * t);
  };

  const patternNotes = useMemo(() => {
    const notes: { stringIdx: number; fret: number }[] = [];
    pattern.forEach((frets, stringIdx) => {
      frets.forEach((fret) => notes.push({ stringIdx, fret }));
    });
    return notes;
  }, [pattern]);
  // With adjacent boxes visible, keep the badge above the crowded high strings.
  const labelHeadroom = positionLabel && otherPositionNotes.length ? 54 : 0;
  const labelFrets = positionLabel ? [...patternNotes, ...ghostNotes].map(({ fret }) => fret) : [];
  const rightOfShape = getRenderedXForFret(Math.max(0, ...labelFrets)) + 68;
  const labelX = rightOfShape + 35 <= viewBoxWidth
    ? rightOfShape
    : getRenderedXForFret(Math.min(...labelFrets)) - 78;
  const rootPitchClass = useMemo(() => {
    if (rootPitchClassOverride !== undefined && rootPitchClassOverride !== null) {
      return ((rootPitchClassOverride % 12) + 12) % 12;
    }
    if (rootPositions.length === 0) {
      return null;
    }
    const [stringIdx, fret] = rootPositions[0];
    return getNoteAtPosition(stringIdx, fret, selectedKey).pitchClass;
  }, [rootPitchClassOverride, rootPositions, selectedKey]);
  const activeChordPitchClassSet = useMemo(
    () => new Set(activeChordPitchClasses ?? []),
    [activeChordPitchClasses]
  );
  const shouldHighlightActiveChord = activeChordPitchClassSet.size > 0;
  const colorPitchClassSet = new Set(colorPitchClassesOnly ?? []);
  const noteFilter = (pitchClass: number, shouldDesaturate = false) =>
    colorPitchClassesOnly !== undefined
      ? colorPitchClassSet.has(pitchClass) ? undefined : `url(#${monochromeFilterId})`
      : shouldDesaturate ? `url(#${inactiveToneFilterId})` : undefined;

  useEffect(() => {
    const handleFirstInteraction = () => {
      resumeAudioContext();
      document.removeEventListener('click', handleFirstInteraction);
      document.removeEventListener('keydown', handleFirstInteraction);
    };

    document.addEventListener('click', handleFirstInteraction);
    document.addEventListener('keydown', handleFirstInteraction);

    return () => {
      document.removeEventListener('click', handleFirstInteraction);
      document.removeEventListener('keydown', handleFirstInteraction);
      stopAllSounds();
    };
  }, []);

  useEffect(() => {
    if (hoveredNote) {
      playNote(hoveredNote.string, hoveredNote.fret, 2.0);
    } else {
      stopAllSounds();
    }
  }, [hoveredNote]);

  return (
    <div className={`w-full ${titlePlacement === 'left' ? 'md:flex md:items-center md:gap-2' : ''}`}>
      {showTitle && (
        <div
          className={
            titlePlacement === 'left'
              ? 'text-center md:text-left mb-1 md:mb-0 md:w-56 md:pr-2 flex-shrink-0'
              : 'text-center mb-1'
          }
        >
          <span className="text-lg font-semibold text-gray-200">{title}</span>
        </div>
      )}

      <div className={`${titlePlacement === 'left' ? 'md:flex-1 md:min-w-0 ' : ''}overflow-x-auto`}>
        <svg
          className={`mx-auto block h-auto w-full ${fretRange ? 'max-w-[680px]' : 'min-w-[720px] lg:min-w-0'}`}
          viewBox={`0 ${-labelHeadroom} ${viewBoxWidth} ${DIMENSIONS.svgHeight + labelHeadroom + (fretRange ? 14 : 0)}`}
        >
        <defs>
          <filter id="note-vibe-glow" x="-60%" y="-60%" width="220%" height="220%">
            <feGaussianBlur stdDeviation="2.8" result="blueBlur" />
            <feMerge>
              <feMergeNode in="blueBlur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
          <filter id="note-root-glow" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="3" result="rootBlur" />
            <feMerge>
              <feMergeNode in="rootBlur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
          <clipPath id={overlayClipPathId}>
            <rect
              x={DIMENSIONS.openStringOffset}
              y={fretboardTop}
              width={boardWidth}
              height={fretboardHeight}
              rx={DIMENSIONS.fretboardBorderRadius}
            />
          </clipPath>
          <filter id={inactiveToneFilterId}>
            <feColorMatrix type="saturate" values="0.18" />
            <feComponentTransfer>
              <feFuncR type="linear" slope="0.86" />
              <feFuncG type="linear" slope="0.86" />
              <feFuncB type="linear" slope="0.86" />
              <feFuncA type="linear" slope="1" />
            </feComponentTransfer>
          </filter>
          <filter id={monochromeFilterId} x="-60%" y="-60%" width="220%" height="220%">
            <feColorMatrix type="saturate" values="0" />
          </filter>
        </defs>

        <rect
          x={DIMENSIONS.openStringOffset}
          y={fretboardTop}
          width={boardWidth}
          height={fretboardHeight}
          fill="#3d2817"
          rx={DIMENSIONS.fretboardBorderRadius}
        />

        {fretYPositions.map((yPos, fretIdx) => {
          const fretNum = startFret + fretIdx;
          const isNut = fretNum === 0;

          return (
            <line
              key={fretIdx}
              x1={yPos + DIMENSIONS.openStringOffset}
              y1={stringYPositions[0] + DIMENSIONS.fretLineExtensionBottom}
              x2={yPos + DIMENSIONS.openStringOffset}
              y2={stringYPositions[5] - DIMENSIONS.fretLineExtensionTop}
              stroke={isNut ? '#e8dcc8' : '#b8b8b8'}
              strokeWidth={isNut ? DIMENSIONS.nutWidth : DIMENSIONS.fretLineWidth}
            />
          );
        })}

        {fretRange && fretYPositions.slice(1).map((_, index) => {
          const fret = startFret + index + 1;
          return (
            <text key={fret} x={getRenderedXForFret(fret)} y={DIMENSIONS.svgHeight + 8}
              textAnchor="middle" fontSize="15" fill="#cbd5e1">
              {fret}
            </text>
          );
        })}

        {stringYPositions.map((yPos, stringIdx) => {
          const isBrassWound = stringIdx <= 3;
          const stringColor = isBrassWound ? '#cd7f32' : '#c0c0c0';

          return (
            <line
              key={stringIdx}
              x1={0}
              y1={yPos}
              x2={viewBoxWidth}
              y2={yPos}
              stroke={stringColor}
              strokeWidth={getStringThickness(stringIdx, 1.8)}
            />
          );
        })}

        {[3, 5, 7, 9, 15, 17, 19, 21].filter((fretNum) => fretNum > startFret && fretNum <= endFret).map((fretNum) => {
          const xPos = getFretMarkerXPosition(fretNum, fretYPositions, startFret);
          const yCenter = (stringYPositions[0] + stringYPositions[5]) / 2;

          return (
            <circle
              key={fretNum}
              cx={xPos + DIMENSIONS.openStringOffset}
              cy={yCenter}
              r={DIMENSIONS.fretMarkerRadius}
              fill="#f5f5dc"
              opacity={0.95}
              stroke="#ffffff"
              strokeWidth={DIMENSIONS.fretMarkerStrokeWidth}
            />
          );
        })}

        {[12, 24].filter((fretNum) => fretNum > startFret && fretNum <= endFret).map((fretNum) => {
          const xPos = getFretMarkerXPosition(fretNum, fretYPositions, startFret) + DIMENSIONS.openStringOffset;
          return (
            <g key={`double-inlay-${fretNum}`}>
              <circle
                cx={xPos}
                cy={(stringYPositions[1] + stringYPositions[2]) / 2}
                r={DIMENSIONS.fretMarkerRadius}
                fill="#f5f5dc"
                opacity={0.95}
                stroke="#ffffff"
                strokeWidth={DIMENSIONS.fretMarkerStrokeWidth}
              />
              <circle
                cx={xPos}
                cy={(stringYPositions[3] + stringYPositions[4]) / 2}
                r={DIMENSIONS.fretMarkerRadius}
                fill="#f5f5dc"
                opacity={0.95}
                stroke="#ffffff"
                strokeWidth={DIMENSIONS.fretMarkerStrokeWidth}
              />
            </g>
          );
        })}

        {showChromaticNotes && allNoteColors.map((noteColor, pc) => {
          const notes: { stringIdx: number; fret: number }[] = [];
          for (let stringIdx = 0; stringIdx < 6; stringIdx++) {
            for (let fret = startFret === 0 ? 0 : startFret + 1; fret <= endFret; fret++) {
              const noteAtPos = getNoteAtPosition(stringIdx, fret, selectedKey);
              if (noteAtPos.pitchClass === pc) {
                notes.push({ stringIdx, fret });
              }
            }
          }

          return notes.map(({ stringIdx, fret }) => {
            const xPos = getRenderedXForFret(fret);
            const yPos = stringYPositions[stringIdx];

            return (
              <circle
                key={`chromatic-${pc}-${stringIdx}-${fret}`}
                cx={xPos}
                cy={yPos}
                r={DIMENSIONS.chromaticNoteRadius}
                fill={noteColor.bg}
                opacity={0.3}
                filter={noteFilter(pc)}
              />
            );
          });
        })}

        {shapeOverlays.map((overlay) => {
          const points = overlay.points
            .map(([stringPosition, fret]) => {
              // Extend out-of-range vertices past the wood so the clip path
              // trims the polygon without drawing a playable note there.
              const xPos = fret < startFret
                ? (startFret === 0 ? getRenderedXForFret(0) : DIMENSIONS.openStringOffset) + (fret - startFret) * fretYPositions[1]
                : fret > endFret
                  ? viewBoxWidth + (fret - endFret) * (fretYPositions[fretCount] - fretYPositions[fretCount - 1])
                  : getRenderedXForFret(fret);
              const yPos = getOverlayY(stringPosition);
              return `${xPos},${yPos}`;
            })
            .join(' ');

          return (
            <g
              key={`shape-overlay-${overlay.id}`}
              pointerEvents="none"
              clipPath={`url(#${overlayClipPathId})`}
              filter={colorPitchClassesOnly !== undefined ? `url(#${monochromeFilterId})` : undefined}
            >
              {overlay.fill && (
                <polygon
                  points={points}
                  fill={overlay.fill}
                  fillOpacity={overlay.fillOpacity ?? 0.5}
                />
              )}
              <polyline
                points={points}
                fill="none"
                stroke="#3d2817"
                strokeWidth={(overlay.strokeWidth ?? 2.5) + 2}
                strokeLinecap="round"
                strokeLinejoin="round"
                opacity={0.95}
              />
              <polyline
                points={points}
                fill="none"
                stroke={overlay.stroke}
                strokeWidth={overlay.strokeWidth ?? 2.5}
                strokeLinecap="round"
                strokeLinejoin="round"
                opacity={overlay.opacity ?? 0.9}
                strokeDasharray={overlay.dashArray}
              />
            </g>
          );
        })}

        {otherPositionNotes.map((otherNote, idx) => {
          const { stringIdx, fret } = otherNote;
          const noteAtPos = getNoteAtPosition(stringIdx, fret, selectedKey);
          const prefersFlatName = markers.some((marker) => {
            const shouldUseFlat = marker.preferFlatName ?? marker.variant === 'blue-vibe';
            return shouldUseFlat && hasPosition(marker.positions, stringIdx, fret);
          }) || Boolean(otherNote.preferFlatName);
          const displayNoteName = prefersFlatName ? toFlatEnharmonic(noteAtPos.noteName) : noteAtPos.noteName;
          const isRoot = rootPitchClass !== null && noteAtPos.pitchClass === rootPitchClass;
          const radius = DIMENSIONS.noteRadius * DIMENSIONS.defaultTriadNoteMultiplier;
          const rootRingOffset = DIMENSIONS.rootNoteRingOffset;
          const markerRingOffset = Math.max(2, DIMENSIONS.rootNoteRingOffset - 3);
          const isActiveChordTone = shouldHighlightActiveChord
            && activeChordPitchClassSet.has(noteAtPos.pitchClass);
          const shouldDesaturateOtherNote = shouldHighlightActiveChord && !isActiveChordTone;
          const otherNoteOpacity = 0.3;
          const temporaryPalette = otherNote.vibePalette ?? defaultVibePalette;
          const colorData = getNoteColor(displayNoteName);
          const xPos = getRenderedXForFret(fret);
          const yPos = stringYPositions[stringIdx];
          const displayLabel = pitchClassLabels?.[noteAtPos.pitchClass] ?? displayNoteName;

          return (
            <g
              key={`other-position-note-${idx}-${stringIdx}-${fret}`}
              pointerEvents="none"
              opacity={otherNoteOpacity}
              filter={noteFilter(noteAtPos.pitchClass, shouldDesaturateOtherNote)}
            >
              {isRoot && showRootHalos && (
                <g pointerEvents="none">
                  <circle
                    cx={xPos}
                    cy={yPos}
                    r={radius + rootRingOffset + 3}
                    fill="none"
                    stroke="#ffd700"
                    strokeWidth={1}
                    opacity={0.3}
                    filter="url(#note-root-glow)"
                  />
                  <circle
                    cx={xPos}
                    cy={yPos}
                    r={radius + rootRingOffset + 1.5}
                    fill="none"
                    stroke="#ffd700"
                    strokeWidth={1.5}
                    opacity={0.5}
                    filter="url(#note-root-glow)"
                  />
                  <circle
                    cx={xPos}
                    cy={yPos}
                    r={radius + rootRingOffset}
                    fill="none"
                    stroke="#ffd700"
                    strokeWidth={DIMENSIONS.rootNoteRingWidth}
                    opacity={0.9}
                    filter="url(#note-root-glow)"
                  />
                </g>
              )}

              {markers.map((marker, markerIdx) => {
                if (!hasPosition(marker.positions, stringIdx, fret)) {
                  return null;
                }

                if (marker.variant === 'vibe' || marker.variant === 'blue-vibe') {
                  const palette = marker.vibePalette ?? defaultVibePalette;
                  const baseOffset = marker.ringOffset ?? (rootRingOffset + 1);
                  return (
                    <g key={`other-marker-${idx}-${markerIdx}`} pointerEvents="none">
                      <circle
                        cx={xPos}
                        cy={yPos}
                        r={radius + baseOffset + 2.5}
                        fill="none"
                        stroke={palette.outer}
                        strokeWidth={1}
                        opacity={0.3}
                        strokeDasharray="1.5 3"
                        filter="url(#note-vibe-glow)"
                      />
                      <circle
                        cx={xPos}
                        cy={yPos}
                        r={radius + baseOffset + 1.25}
                        fill="none"
                        stroke={palette.mid}
                        strokeWidth={1.6}
                        opacity={0.55}
                        strokeDasharray="4 2"
                        filter="url(#note-vibe-glow)"
                      />
                      <circle
                        cx={xPos}
                        cy={yPos}
                        r={radius + baseOffset}
                        fill="none"
                        stroke={palette.inner}
                        strokeWidth={2}
                        opacity={0.9}
                        filter="url(#note-vibe-glow)"
                      />
                    </g>
                  );
                }

                return (
                  <circle
                    key={`other-marker-${idx}-${markerIdx}`}
                    cx={xPos}
                    cy={yPos}
                    r={radius + (marker.ringOffset ?? (markerRingOffset + 1))}
                    fill="none"
                    stroke={marker.stroke}
                    strokeWidth={marker.strokeWidth ?? 2}
                    opacity={marker.opacity ?? 0.9}
                    strokeDasharray={marker.dashArray}
                  />
                );
              })}

              {otherNote.isTemporaryNonScale && (
                <g pointerEvents="none">
                  <circle
                    cx={xPos}
                    cy={yPos}
                    r={radius + rootRingOffset + 2.8}
                    fill="none"
                    stroke={temporaryPalette.outer}
                    strokeWidth={1}
                    opacity={0.35}
                    strokeDasharray="1.5 3"
                    filter="url(#note-vibe-glow)"
                  />
                  <circle
                    cx={xPos}
                    cy={yPos}
                    r={radius + rootRingOffset + 1.35}
                    fill="none"
                    stroke={temporaryPalette.mid}
                    strokeWidth={1.5}
                    opacity={0.58}
                    strokeDasharray="4 2"
                    filter="url(#note-vibe-glow)"
                  />
                  <circle
                    cx={xPos}
                    cy={yPos}
                    r={radius + rootRingOffset}
                    fill="none"
                    stroke={temporaryPalette.inner}
                    strokeWidth={2}
                    opacity={0.9}
                    filter="url(#note-vibe-glow)"
                  />
                  <circle
                    cx={xPos}
                    cy={yPos}
                    r={radius + rootRingOffset + 4}
                    fill="none"
                    stroke={temporaryPalette.outer}
                    strokeWidth={1.1}
                    strokeDasharray="3 2.2"
                    opacity={0.85}
                  />
                </g>
              )}

              <circle
                cx={xPos}
                cy={yPos}
                r={radius}
                fill={colorData.bg}
              />
              <text
                x={xPos}
                y={yPos}
                fill={colorData.text}
                fontSize={DIMENSIONS.noteFontSize}
                fontWeight="bold"
                textAnchor="middle"
                dominantBaseline="middle"
              >
                {displayLabel}
              </text>
            </g>
          );
        })}

        {ghostNotes.map((ghostNote, ghostIdx) => {
          const noteAtPos = getNoteAtPosition(ghostNote.stringIdx, ghostNote.fret, selectedKey);
          const displayNoteName = ghostNote.preferFlatName
            ? toFlatEnharmonic(noteAtPos.noteName)
            : noteAtPos.noteName;
          const displayLabel = pitchClassLabels?.[noteAtPos.pitchClass] ?? displayNoteName;
          const colorData = getNoteColor(displayNoteName);
          const palette = ghostNote.vibePalette ?? defaultVibePalette;
          const xPos = getRenderedXForFret(ghostNote.fret);
          const yPos = stringYPositions[ghostNote.stringIdx];
          const ghostRadius = DIMENSIONS.noteRadius * DIMENSIONS.defaultTriadNoteMultiplier;
          const baseOffset = Math.max(2, DIMENSIONS.rootNoteRingOffset - 2);
          const isRoot = rootPitchClass !== null && noteAtPos.pitchClass === rootPitchClass;

          return (
            <g key={`ghost-note-${ghostIdx}-${ghostNote.stringIdx}-${ghostNote.fret}`}
              pointerEvents="none" filter={noteFilter(noteAtPos.pitchClass)}>
              {isRoot && showRootHalos && (
                <g pointerEvents="none">
                  <circle
                    cx={xPos}
                    cy={yPos}
                    r={ghostRadius + DIMENSIONS.rootNoteRingOffset + 3}
                    fill="none"
                    stroke="#ffd700"
                    strokeWidth={1}
                    opacity={0.3}
                    filter="url(#note-root-glow)"
                  />
                  <circle
                    cx={xPos}
                    cy={yPos}
                    r={ghostRadius + DIMENSIONS.rootNoteRingOffset + 1.5}
                    fill="none"
                    stroke="#ffd700"
                    strokeWidth={1.5}
                    opacity={0.5}
                    filter="url(#note-root-glow)"
                  />
                  <circle
                    cx={xPos}
                    cy={yPos}
                    r={ghostRadius + DIMENSIONS.rootNoteRingOffset}
                    fill="none"
                    stroke="#ffd700"
                    strokeWidth={DIMENSIONS.rootNoteRingWidth}
                    opacity={0.9}
                    filter="url(#note-root-glow)"
                  />
                </g>
              )}
              <circle
                cx={xPos}
                cy={yPos}
                r={ghostRadius + baseOffset + 2.8}
                fill="none"
                stroke={palette.outer}
                strokeWidth={1}
                opacity={0.35}
                strokeDasharray="1.5 3"
                filter="url(#note-vibe-glow)"
              />
              <circle
                cx={xPos}
                cy={yPos}
                r={ghostRadius + baseOffset + 1.35}
                fill="none"
                stroke={palette.mid}
                strokeWidth={1.5}
                opacity={0.58}
                strokeDasharray="4 2"
                filter="url(#note-vibe-glow)"
              />
              <circle
                cx={xPos}
                cy={yPos}
                r={ghostRadius + baseOffset}
                fill="none"
                stroke={palette.inner}
                strokeWidth={2}
                opacity={0.9}
                filter="url(#note-vibe-glow)"
              />
              <circle
                cx={xPos}
                cy={yPos}
                r={ghostRadius}
                fill={colorData.bg}
                opacity={0.95}
              />
              <circle
                cx={xPos}
                cy={yPos}
                r={ghostRadius + baseOffset + 4}
                fill="none"
                stroke={palette.outer}
                strokeWidth={1.2}
                strokeDasharray="3 2.2"
                opacity={0.9}
              />
              <text
                x={xPos}
                y={yPos}
                fill={colorData.text}
                fontSize={DIMENSIONS.noteFontSize}
                fontWeight="bold"
                textAnchor="middle"
                dominantBaseline="middle"
                opacity={0.95}
              >
                {displayLabel}
              </text>
            </g>
          );
        })}

        {patternNotes.map(({ stringIdx, fret }, idx) => {
          const noteAtPos = getNoteAtPosition(stringIdx, fret, selectedKey);
          const prefersFlatName = markers.some((marker) => {
            const shouldUseFlat = marker.preferFlatName ?? marker.variant === 'blue-vibe';
            return shouldUseFlat && hasPosition(marker.positions, stringIdx, fret);
          });
          const displayNoteName = prefersFlatName ? toFlatEnharmonic(noteAtPos.noteName) : noteAtPos.noteName;
          const displayLabel = pitchClassLabels?.[noteAtPos.pitchClass] ?? displayNoteName;
          const colorData = getNoteColor(displayNoteName);
          const xPos = getRenderedXForFret(fret);
          const yPos = stringYPositions[stringIdx];
          const isHovered = hoveredNote?.string === stringIdx && hoveredNote?.fret === fret;
          const isRoot = rootPitchClass !== null && noteAtPos.pitchClass === rootPitchClass;
          const isActiveChordTone = shouldHighlightActiveChord
            && activeChordPitchClassSet.has(noteAtPos.pitchClass);
          const shouldDesaturate = shouldHighlightActiveChord && !isActiveChordTone;

          const radius = isHovered
            ? DIMENSIONS.noteRadius * DIMENSIONS.directHoverSizeMultiplier
            : DIMENSIONS.noteRadius * DIMENSIONS.defaultTriadNoteMultiplier;
          const rootRingOffset = DIMENSIONS.rootNoteRingOffset;
          const rootRingWidth = DIMENSIONS.rootNoteRingWidth;
          const markerRingOffset = Math.max(2, DIMENSIONS.rootNoteRingOffset - 3);

          return (
            <g
              key={`pattern-${idx}`}
              filter={noteFilter(noteAtPos.pitchClass, shouldDesaturate)}
            >
              {isRoot && showRootHalos && (
                <g pointerEvents="none">
                  <circle
                    cx={xPos}
                    cy={yPos}
                    r={radius + rootRingOffset + 3}
                    fill="none"
                    stroke="#ffd700"
                    strokeWidth={1}
                    opacity={0.3}
                    filter="url(#note-root-glow)"
                  />
                  <circle
                    cx={xPos}
                    cy={yPos}
                    r={radius + rootRingOffset + 1.5}
                    fill="none"
                    stroke="#ffd700"
                    strokeWidth={1.5}
                    opacity={0.5}
                    filter="url(#note-root-glow)"
                  />
                  <circle
                    cx={xPos}
                    cy={yPos}
                    r={radius + rootRingOffset}
                    fill="none"
                    stroke="#ffd700"
                    strokeWidth={rootRingWidth}
                    opacity={0.9}
                    filter="url(#note-root-glow)"
                  />
                </g>
              )}

              {markers.map((marker, markerIdx) => {
                if (!hasPosition(marker.positions, stringIdx, fret)) {
                  return null;
                }

                if (marker.variant === 'vibe' || marker.variant === 'blue-vibe') {
                  const palette = marker.vibePalette ?? defaultVibePalette;
                  const baseOffset = marker.ringOffset ?? (rootRingOffset + 1);
                  return (
                    <g key={`marker-${idx}-${markerIdx}`} pointerEvents="none">
                      <circle
                        cx={xPos}
                        cy={yPos}
                        r={radius + baseOffset + 2.5}
                        fill="none"
                        stroke={palette.outer}
                        strokeWidth={1}
                        opacity={0.3}
                        strokeDasharray="1.5 3"
                        filter="url(#note-vibe-glow)"
                      />
                      <circle
                        cx={xPos}
                        cy={yPos}
                        r={radius + baseOffset + 1.25}
                        fill="none"
                        stroke={palette.mid}
                        strokeWidth={1.6}
                        opacity={0.55}
                        strokeDasharray="4 2"
                        filter="url(#note-vibe-glow)"
                      />
                      <circle
                        cx={xPos}
                        cy={yPos}
                        r={radius + baseOffset}
                        fill="none"
                        stroke={palette.inner}
                        strokeWidth={2}
                        opacity={0.9}
                        filter="url(#note-vibe-glow)"
                      />
                    </g>
                  );
                }

                return (
                  <circle
                    key={`marker-${idx}-${markerIdx}`}
                    cx={xPos}
                    cy={yPos}
                    r={radius + (marker.ringOffset ?? (markerRingOffset + 1))}
                    fill="none"
                    stroke={marker.stroke}
                    strokeWidth={marker.strokeWidth ?? 2}
                    opacity={marker.opacity ?? 0.9}
                    strokeDasharray={marker.dashArray}
                  />
                );
              })}

              <circle
                cx={xPos}
                cy={yPos}
                r={radius}
                fill={colorData.bg}
                style={{ cursor: 'pointer' }}
                onMouseEnter={() => setHoveredNote({ string: stringIdx, fret })}
                onMouseLeave={() => setHoveredNote(null)}
              />

              {isActiveChordTone && (
                <circle
                  cx={xPos}
                  cy={yPos}
                  r={Math.max(2.5, radius - 2.25)}
                  fill="none"
                  stroke="#dbeafe"
                  strokeWidth={1.8}
                  opacity={0.95}
                  pointerEvents="none"
                />
              )}

              <text
                x={xPos}
                y={yPos}
                fill={colorData.text}
                fontSize={isHovered ? DIMENSIONS.noteHoverFontSize : DIMENSIONS.noteFontSize}
                fontWeight="bold"
                textAnchor="middle"
                dominantBaseline="middle"
                pointerEvents="none"
              >
                {displayLabel}
              </text>
            </g>
          );
        })}
        {positionLabel && (
          <PositionBadge label={positionLabel} x={labelX} y={25 - labelHeadroom} />
        )}
        </svg>
      </div>
    </div>
  );
}
