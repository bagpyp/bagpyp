import { getPitchClass } from './box-shapes';
import { chordNotesFromSymbol, spellDegree } from './chord-symbols';
import { CHORD_FORMULAS } from './chord-types';
import { STRING_TUNING_MIDI } from './constants';
import { getTriadIntervalLabel } from './triad-settings';

export type ShellBass = 6 | 5;
type ShellQuality = 'maj7' | '7' | 'min7';

// Keep the whole set movable, even when a lower octave would use open strings.
function firstRootFret(root: string, bass: ShellBass, minimum: number) {
  const firstPitch = (STRING_TUNING_MIDI[6 - bass] + minimum) % 12;
  return minimum + (getPitchClass(root) - firstPitch + 12) % 12;
}

function shell(root: string, quality: ShellQuality, bass: ShellBass, fret: number, numeral?: string) {
  const { intervals, name, symbol } = CHORD_FORMULAS[quality];
  const chord = root + symbol;
  const names = chordNotesFromSymbol(chord);
  const rootMidi = STRING_TUNING_MIDI[6 - bass] + fret;

  // Both grips use D and G for the guide tones. With a low E bass, skip
  // the A string and put the third an octave up, above the seventh.
  const order = bass === 6 ? [0, 3, 1] : [0, 1, 3];
  const tones = order.map((degreeIndex, index) => {
    const stringIndex = index === 0 ? 6 - bass : index + 1;
    const octave = bass === 6 && degreeIndex === 1 ? 12 : 0;
    const midi = rootMidi + intervals[degreeIndex] + octave;
    return {
      stringIndex,
      fret: midi - STRING_TUNING_MIDI[stringIndex],
      pitch: midi % 12,
      name: names[degreeIndex],
      interval: getTriadIntervalLabel(midi % 12, rootMidi % 12) ?? names[degreeIndex],
    };
  });
  return { chord, quality: name, bass, tones, numeral };
}

export type ShellChord = ReturnType<typeof shell>;

export function shellShapes(root: string, bass: ShellBass) {
  // The third of the A-string minor grip sits two frets below the root.
  const fret = firstRootFret(root, bass, bass === 6 ? 1 : 3);
  return [
    shell(root, 'maj7', bass, fret),
    shell(root, '7', bass, fret),
    shell(root, 'min7', bass, fret),
  ];
}

export function shellTwoFiveOne(key: string, bass: ShellBass) {
  // Anchor the final tonic. The ii is two frets higher on the same
  // string, and the V sits across from either ii or I on the other string.
  const fret = firstRootFret(key, bass, bass === 6 ? 1 : 2);
  return [
    shell(spellDegree(key, 2, 2), 'min7', bass, fret + 2, 'ii7'),
    shell(spellDegree(key, 5, 7), '7', bass === 6 ? 5 : 6, bass === 6 ? fret + 2 : fret, 'V7'),
    shell(key, 'maj7', bass, fret, 'IΔ7'),
  ];
}
