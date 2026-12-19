import { chordNotesFromSymbol } from './chord-symbols';
import { getPitchClass } from './box-shapes';
import { getVoicingAtPosition } from './chords';
import { pcToSharpName } from './core';
import { STRING_TUNING_MIDI } from './constants';
import type { TriadVoicing } from './triads';

export type ChordVoicing = Pick<TriadVoicing, 'strings' | 'frets' | 'notes' | 'noteNames'>;
const MAX_FRET = 18;

// Try complete spellings, one tone per string. Keep the selected strings and
// prefer a compact grip near the corresponding major triad. Allow a skipped
// string when a contiguous grip would require a large stretch or position shift.
function nearbyShape(pitches: number[], anchor: TriadVoicing) {
  let best: { strings: number[]; frets: number[]; notes: number[] } | undefined;
  let bestScore = Infinity;
  const strings: number[] = [];
  const frets: number[] = [];
  const notes: number[] = [];

  function visit(start: number, score: number) {
    const remaining = pitches.length - strings.length;
    if (!remaining) {
      if (pitches.length >= 3 && !anchor.strings.every(s => strings.includes(s))) return;
      const span = Math.max(...frets) - Math.min(...frets);
      const gaps = strings[strings.length - 1] - strings[0] + 1 - strings.length;
      const total = score + span * 2 + gaps * 3;
      if (total < bestScore) {
        bestScore = total;
        best = { strings: [...strings], frets: [...frets], notes: [...notes] };
      }
      return;
    }
    for (let string = start; string <= 6 - remaining; string++) {
      const outside = Math.max(0, anchor.strings[0] - string, string - anchor.strings[2]);
      if (pitches.length <= 3 && outside) continue;
      for (const pitch of pitches) {
        if (notes.includes(pitch)) continue;
        const firstFret = (pitch - STRING_TUNING_MIDI[string] % 12 + 12) % 12;
        for (let fret = firstFret; fret <= MAX_FRET; fret += 12) {
          const cost = score + Math.abs(fret - anchor.avgFret) + outside * 5;
          if (cost >= bestScore || frets.some(other => Math.abs(fret - other) > 4)) continue;
          strings.push(string);
          frets.push(fret);
          notes.push(pitch);
          visit(string + 1, cost);
          strings.pop();
          frets.pop();
          notes.pop();
        }
      }
    }
  }
  visit(0, 0);
  return best;
}

export function getProgressionVoicing(
  symbol: string, stringGroup: number, position: number
): ChordVoicing | null {
  const names = chordNotesFromSymbol(symbol);
  if (!names.length) return null;
  const pitches = names.map(getPitchClass);
  const root = pitches[0];
  const anchor = getVoicingAtPosition(pcToSharpName(root), 'major', stringGroup, position);
  if (!anchor) return null;

  // Alter the third and fifth in place. Using the major slot directly avoids
  // shifting all later inversions when an open string can't be lowered.
  if (pitches.length === 3) {
    const major = [0, 4, 7];
    const indices = anchor.notes.map(pc => major.indexOf((pc - root + 12) % 12));
    const frets = indices.map((degree, i) =>
      anchor.frets[i] + (pitches[degree] - root + 12) % 12 - major[degree]);
    if (frets.every(f => f >= 0 && f <= MAX_FRET) && Math.max(...frets) - Math.min(...frets) <= 4) {
      return {
        strings: anchor.strings, frets,
        notes: indices.map(i => pitches[i]), noteNames: indices.map(i => names[i]),
      };
    }
  }

  const shape = nearbyShape(pitches, anchor);
  if (!shape) return null;
  return { ...shape, noteNames: shape.notes.map(pc => names[pitches.indexOf(pc)]) };
}
