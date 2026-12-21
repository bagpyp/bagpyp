'use client';

import React from 'react';
import type { NeighborNote } from '../lib/triads';
import type { ChordVoicing } from '../lib/progression-voicings';
import { getNoteColor, getPitchClassColor } from '../lib/note-colors';
import { DEFAULT_TRIAD_SETTINGS, getTriadIntervalLabel } from '../lib/triad-settings';
import {
  calculateFretYPositions,
  getFretPosition,
  getNoteYPosition,
  getStringThickness,
} from '../lib/fretboard-physics';

interface CompactHorizontalFretboardProps {
  chordName: string;
  voicing: ChordVoicing;
  rootPc: number;
  boardWidth?: number;
  fretRange: { start: number; end: number };
  neighbors?: NeighborNote[];
  scalePattern?: number[][];
  showIntervalLabels?: boolean;
}

const STRING_SPACING = 14;
const PAD_TOP = 11;
const PAD_BOTTOM = 20;
const NOTE_RADIUS = 6.5;
const ROOT_RING_RADIUS = 8;
const PIXELS_PER_MM = 2.1;
const POSITION_MARKER_FRETS = [3, 5, 7, 9, 15, 17];

const BRASS_COLOR = '#cd7f32';
const SILVER_COLOR = '#c0c0c0';

function stringColor(globalStringIdx: number): string {
  return globalStringIdx <= 3 ? BRASS_COLOR : SILVER_COLOR;
}

export default function CompactHorizontalFretboard({
  chordName,
  voicing,
  rootPc,
  boardWidth,
  fretRange,
  neighbors = [],
  scalePattern,
  showIntervalLabels = DEFAULT_TRIAD_SETTINGS.showIntervalLabels,
}: CompactHorizontalFretboardProps) {
  const small = boardWidth !== undefined && boardWidth < 180;
  const startFret = fretRange.start;
  const endFret = fretRange.end;
  const numCells = Math.max(1, endFret - startFret);
  const includesOpen = startFret === 0;
  const padLeft = includesOpen ? 18 : 8;
  const padRight = 10;

  const physDistanceMm =
    getFretPosition(endFret) - getFretPosition(startFret);
  const fretboardPx = boardWidth ?? Math.max(80, physDistanceMm * PIXELS_PER_MM);

  const width = padLeft + fretboardPx + padRight;
  // 6 strings → 5 gaps
  const height = PAD_TOP + 5 * STRING_SPACING + PAD_BOTTOM;

  const fretRelativePositions = calculateFretYPositions(
    startFret,
    numCells,
    fretboardPx,
  );
  const fretX = (i: number) => padLeft + fretRelativePositions[i];

  const notePositionX = (fret: number) => {
    if (fret === 0) return padLeft - 7;
    return padLeft + getNoteYPosition(fret, fretRelativePositions, startFret);
  };

  // stringYs[globalStringIdx]: high-pitch string (idx 5) on top, low-pitch (idx 0) at bottom
  const stringY = (globalStringIdx: number) =>
    PAD_TOP + (5 - globalStringIdx) * STRING_SPACING;

  const woodLeft = includesOpen ? padLeft : padLeft - 2;
  const woodWidth = width - woodLeft - padRight;
  const woodTop = stringY(5) - 5;
  const woodBottom = stringY(0) + 5;
  const woodHeight = woodBottom - woodTop;
  const middleY = (stringY(0) + stringY(5)) / 2;

  return (
    <svg
      role="img"
      aria-label={chordName + ', ' + voicing.strings.map((string, i) =>
        `string ${6 - string} fret ${voicing.frets[i]}`).join(', ')}
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="xMidYMid meet"
      className="w-full h-auto rounded-sm"
    >
      <rect
        x={woodLeft}
        y={woodTop}
        width={woodWidth}
        height={woodHeight}
        fill="#3d2817"
        rx={3}
      />

      {POSITION_MARKER_FRETS.map(fret => {
        if (fret <= startFret || fret > endFret) return null;
        const cx =
          padLeft + getNoteYPosition(fret, fretRelativePositions, startFret);
        return (
          <circle
            key={fret}
            cx={cx}
            cy={middleY}
            r={3}
            fill="#f5f5dc"
            opacity={0.9}
            stroke="#ffffff"
            strokeWidth={0.5}
          />
        );
      })}

      {12 > startFret && 12 <= endFret && (
        <g>
          <circle
            cx={padLeft + getNoteYPosition(12, fretRelativePositions, startFret)}
            cy={(stringY(5) + stringY(3)) / 2}
            r={3}
            fill="#f5f5dc"
            opacity={0.9}
            stroke="#ffffff"
            strokeWidth={0.5}
          />
          <circle
            cx={padLeft + getNoteYPosition(12, fretRelativePositions, startFret)}
            cy={(stringY(2) + stringY(0)) / 2}
            r={3}
            fill="#f5f5dc"
            opacity={0.9}
            stroke="#ffffff"
            strokeWidth={0.5}
          />
        </g>
      )}

      {Array.from({ length: numCells + 1 }).map((_, i) => {
        const fret = startFret + i;
        const isNut = fret === 0;
        return (
          <line
            key={fret}
            x1={fretX(i)}
            y1={woodTop}
            x2={fretX(i)}
            y2={woodBottom}
            stroke={isNut ? '#e8dcc8' : '#b8b8b8'}
            strokeWidth={isNut ? 3 : 1.4}
          />
        );
      })}

      {[0, 1, 2, 3, 4, 5].map(globalStringIdx => {
        const y = stringY(globalStringIdx);
        const thickness = getStringThickness(globalStringIdx, 0.6);
        const color = stringColor(globalStringIdx);
        return (
          <line
            key={globalStringIdx}
            x1={includesOpen ? padLeft - 8 : padLeft}
            y1={y}
            x2={width - padRight}
            y2={y}
            stroke={color}
            strokeWidth={thickness}
          />
        );
      })}

      {scalePattern?.map((row, string) => row.map(fret => (
        <circle key={`scale-${string}-${fret}`} cx={notePositionX(fret)} cy={stringY(string)}
          r={4.5} fill="#172033" fillOpacity={0.75} stroke="#bae6fd" strokeOpacity={0.68} strokeWidth={1.2} />
      )))}

      {neighbors.map(n => {
        const cy = stringY(n.globalStringIdx);
        const cx = notePositionX(n.fret);
        const neighborColor = getNoteColor(n.noteName);
        return (
          <g key={`neighbor-${n.globalStringIdx}-${n.fret}`} opacity={0.3}>
            <circle cx={cx} cy={cy} r={NOTE_RADIUS} fill={neighborColor.bg} />
            <text
              x={cx}
              y={cy + 2.3}
              fill={neighborColor.text}
              fontSize={6.5}
              fontWeight="bold"
              textAnchor="middle"
              fontFamily="ui-sans-serif, system-ui, sans-serif"
            >
              {showIntervalLabels ? getTriadIntervalLabel(n.pc, rootPc) ?? n.noteName : n.noteName}
            </text>
          </g>
        );
      })}

      {voicing.frets.map((fret, localIdx) => {
        const globalStringIdx = voicing.strings[localIdx];
        const cy = stringY(globalStringIdx);
        const cx = notePositionX(fret);
        const pc = voicing.notes[localIdx];
        const noteName = voicing.noteNames[localIdx];
        const color = getPitchClassColor(pc);
        const isRoot = pc === rootPc;
        return (
          <g key={localIdx}>
            {isRoot && (
              <circle
                cx={cx}
                cy={cy}
                r={ROOT_RING_RADIUS}
                fill="none"
                stroke="#fbbf24"
                strokeWidth={1.5}
              />
            )}
            <circle
              cx={cx}
              cy={cy}
              r={NOTE_RADIUS}
              fill={color.bg}
              stroke="#000"
              strokeWidth={0.5}
            />
            <text
              x={cx}
              y={cy + (small && noteName.length === 1 ? 3.2 : 2.3)}
              fill={color.text}
              fontSize={noteName.length > 2 ? 5 : small && noteName.length === 1 ? 9 : 7}
              fontWeight="bold"
              textAnchor="middle"
              fontFamily="ui-sans-serif, system-ui, sans-serif"
            >
              {showIntervalLabels ? getTriadIntervalLabel(pc, rootPc) ?? noteName : noteName}
            </text>
          </g>
        );
      })}

      {Array.from({ length: numCells }).map((_, i) => {
        const fret = startFret + 1 + i;
        const cx =
          padLeft + getNoteYPosition(fret, fretRelativePositions, startFret);
        return (
          <text
            key={fret}
            x={cx}
            y={woodBottom + 12}
            fill="#94a3b8"
            fontSize={small ? 10 : 8}
            textAnchor="middle"
            fontFamily="ui-sans-serif, system-ui, sans-serif"
          >
            {fret}
          </text>
        );
      })}
    </svg>
  );
}
