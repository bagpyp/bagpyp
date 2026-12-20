'use client';

import React from 'react';
import { getNoteColor } from '../lib/note-colors';
import { DIMENSIONS } from '../lib/fretboard-dimensions';
import { nameToPc } from '../lib/core';

const CIRCLE_OF_FIFTHS_KEYS = ['C', 'G', 'D', 'A', 'E', 'B', 'F#', 'Db', 'Ab', 'Eb', 'Bb', 'F'] as const;

interface CircleOfFifthsSelectorProps {
  selectedKey: string;
  rootPitchClass?: number;
  onSelectKey: (key: string) => void;
  getAuxLabel?: (key: string) => string | null;
  showSettingsButton?: boolean;
  isSettingsOpen?: boolean;
  onSettingsToggle?: () => void;
  showPracticeButton?: boolean;
  isPracticeOpen?: boolean;
  onPracticeToggle?: () => void;
}

function activateButton(event: React.KeyboardEvent<SVGGElement>, activate: () => void) {
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault();
    activate();
  }
}

export default function CircleOfFifthsSelector({
  selectedKey,
  rootPitchClass,
  onSelectKey,
  getAuxLabel,
  showSettingsButton = false,
  isSettingsOpen = false,
  onSettingsToggle,
  showPracticeButton = false,
  isPracticeOpen = false,
  onPracticeToggle,
}: CircleOfFifthsSelectorProps) {
  const radius = DIMENSIONS.noteRadius * DIMENSIONS.defaultTriadNoteMultiplier;

  return (
    <svg
      className="w-full min-w-[640px] lg:min-w-0 h-auto"
      viewBox="0 0 970 100"
      preserveAspectRatio="xMidYMid meet"
    >
      <defs>
        <filter id="selector-golden-glow" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="3" result="coloredBlur" />
          <feMerge>
            <feMergeNode in="coloredBlur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      {CIRCLE_OF_FIFTHS_KEYS.map((key, index) => {
        const x = 65 + (index * 70);
        const y = 50;
        const colorData = getNoteColor(key);
        const isSelected = key === selectedKey;
        const hasRootHalo = rootPitchClass === undefined ? isSelected : nameToPc(key) === rootPitchClass;
        const auxLabel = getAuxLabel?.(key);

        return (
          <g key={key} role="button" tabIndex={0} aria-label={`Select key ${key}`} aria-pressed={isSelected}
            onClick={() => onSelectKey(key)} onKeyDown={event => activateButton(event, () => onSelectKey(key))}>
            {hasRootHalo && (
              <g pointerEvents="none">
                <circle
                  cx={x}
                  cy={y}
                  r={radius + DIMENSIONS.rootNoteRingOffset + 3}
                  fill="none"
                  stroke="#ffd700"
                  strokeWidth={1}
                  opacity={0.3}
                  filter="url(#selector-golden-glow)"
                />
                <circle
                  cx={x}
                  cy={y}
                  r={radius + DIMENSIONS.rootNoteRingOffset + 1.5}
                  fill="none"
                  stroke="#ffd700"
                  strokeWidth={1.5}
                  opacity={0.5}
                  filter="url(#selector-golden-glow)"
                />
                <circle
                  cx={x}
                  cy={y}
                  r={radius + DIMENSIONS.rootNoteRingOffset}
                  fill="none"
                  stroke="#ffd700"
                  strokeWidth={DIMENSIONS.rootNoteRingWidth}
                  opacity={0.9}
                  filter="url(#selector-golden-glow)"
                />
              </g>
            )}

            {auxLabel && (
              <text
                x={x}
                y={y + radius + 18}
                fill="#4a3020"
                fontSize="20"
                fontWeight="bold"
                textAnchor="middle"
                dominantBaseline="middle"
                pointerEvents="none"
              >
                {auxLabel}
              </text>
            )}

            <circle
              cx={x}
              cy={y}
              r={radius}
              fill={colorData.bg}
              stroke={isSelected && !hasRootHalo ? '#e2e8f0' : undefined}
              strokeWidth={isSelected && !hasRootHalo ? 2 : undefined}
              style={{ cursor: 'pointer' }}
            />

            <text
              x={x}
              y={y}
              fill={colorData.text}
              fontSize="14"
              fontWeight="bold"
              textAnchor="middle"
              dominantBaseline="middle"
              pointerEvents="none"
            >
              {key}
            </text>
          </g>
        );
      })}

      {showSettingsButton && onSettingsToggle && (
        <g role="button" tabIndex={0} aria-label="Display settings" aria-expanded={isSettingsOpen}
          onClick={onSettingsToggle} onKeyDown={event => activateButton(event, onSettingsToggle)} style={{ cursor: 'pointer' }}>
          <circle
            cx={905}
            cy={50}
            r={radius}
            fill="#64748b"
            opacity={isSettingsOpen ? 1 : 0.8}
          />
          <svg
            x={905 - 10}
            y={40}
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="white"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
            <circle cx="12" cy="12" r="3" />
          </svg>
        </g>
      )}

      {showPracticeButton && onPracticeToggle && (
        <g onClick={onPracticeToggle} style={{ cursor: 'pointer' }}>
          <circle
            cx={870}
            cy={50}
            r={radius}
            fill="#0f172a"
            stroke="#38bdf8"
            strokeWidth={1.5}
            opacity={isPracticeOpen ? 1 : 0.9}
          />
          <text
            x={870}
            y={50}
            textAnchor="middle"
            dominantBaseline="middle"
            fontSize="14"
            pointerEvents="none"
          >
            🎸
          </text>
        </g>
      )}
    </svg>
  );
}
