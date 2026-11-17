/**
 * Configuration settings for the Major Triads display
 */

export type InversionNotation = 'symbols' | 'figured-bass';
export type ChordLabelNotation = 'standard' | 'jazz' | 'classical';
export type TriadChordType = 'major' | 'minor' | 'dim' | 'aug' | '7' | 'min7' | 'maj7';

export interface TriadSettings {
  // Visual display options
  showChromaticNotes: boolean;      // Show all chromatic notes (30% opacity background)
  showOctaveColors: boolean;        // Use brightness/saturation to show octave differences
  showRootHalos: boolean;           // Show golden halos around root notes
  showNeighborhoods: boolean;       // Fill the 3 unused strings with grayed chord tones
  showIntervalLabels: boolean;      // Label chord tones by interval from the root

  // Sound options
  enableHoverSound: boolean;        // Play sound when hovering over notes

  // Notation options
  inversionNotation: InversionNotation; // 'symbols' (△, ¹, ²) or 'figured-bass' (6/4, etc.)
  chordLabelNotation: ChordLabelNotation; // How to display chord type labels

  // Chord type (moved to main display, not in settings anymore)
  chordType: TriadChordType;
}

/**
 * Default settings for the triads display
 */
export const DEFAULT_TRIAD_SETTINGS: TriadSettings = {
  showChromaticNotes: false,
  showOctaveColors: false,
  showRootHalos: true,
  showNeighborhoods: true,
  showIntervalLabels: false,
  enableHoverSound: false,
  inversionNotation: 'symbols',
  chordLabelNotation: 'standard',
  chordType: 'major',
};

const INTERVAL_LABELS_BY_SEMITONES: Partial<Record<number, string>> = {
  0: '1',
  3: '♭3',
  4: '3',
  6: '♭5',
  7: '5',
  8: '#5',
  10: '♭7',
  11: '7',
};

export function getTriadIntervalLabel(pitchClass: number, rootPitchClass: number): string | undefined {
  return INTERVAL_LABELS_BY_SEMITONES[(pitchClass - rootPitchClass + 12) % 12];
}

/**
 * Labels for inversion notation types
 */
export const INVERSION_NOTATION_LABELS: Record<InversionNotation, string> = {
  'symbols': 'Symbols (△, ¹, ²)',
  'figured-bass': 'Figured Bass (⁶₄)',
};

/**
 * Get the symbol for an inversion type based on notation preference
 */
export function getInversionSymbol(
  inversion: 'root' | 'first' | 'second' | 'unknown',
  notation: InversionNotation
): string {
  // Handle unknown inversions
  if (inversion === 'unknown') {
    return '?';
  }

  if (notation === 'symbols') {
    return inversion === 'root' ? '△' : inversion === 'first' ? '¹' : '²';
  } else {
    // Figured bass notation
    // Root position: no symbol (or could use 5/3)
    // First inversion: 6 (or 6/3)
    // Second inversion: 6/4
    return inversion === 'root' ? '' : inversion === 'first' ? '⁶' : '⁶₄';
  }
}

/**
 * Get chord type labels based on notation preference
 */
export function getChordTypeLabels(notation: ChordLabelNotation): Record<string, string> {
  switch (notation) {
    case 'standard':
      return {
        major: 'Major',
        minor: 'Minor',
        dim: 'Dim',
        aug: 'Aug',
        dominant7: '7',
        minor7: 'm7',
        major7: 'maj7',
      };
    case 'jazz':
      return {
        major: 'maj',
        minor: 'min',
        dim: 'dim',
        aug: 'aug',
        dominant7: '7',
        minor7: 'm7',
        major7: 'maj7',
      };
    case 'classical':
      return {
        major: 'M',
        minor: 'm',
        dim: '°',
        aug: '+',
        dominant7: 'V⁷',
        minor7: 'm⁷',
        major7: 'M⁷',
      };
    default:
      return {
        major: 'Major',
        minor: 'Minor',
        dim: 'Dim',
        aug: 'Aug',
        dominant7: '7',
        minor7: 'm7',
        major7: 'maj7',
      };
  }
}

/**
 * Labels for chord label notation types
 */
export const CHORD_LABEL_NOTATION_LABELS: Record<ChordLabelNotation, string> = {
  'standard': 'Standard (Major, Minor)',
  'jazz': 'Jazz (maj, min)',
  'classical': 'Classical (M, m, °, +)',
};
