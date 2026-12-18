import type { BoxScaleFamily } from './box-shapes';
import { getRomanNumeralLabelFromSemitones, type HexatonicModeId, type TonalCenterMode } from './target-tones';
import { getPitchClass } from './box-shapes';
import { getChordPitchClassesFromSymbol, normalizeChordSymbol, parseChordSequence } from './looper-sync';
import { MAJOR_MODE_DEFINITIONS } from './major-scale-runs';
import { getMinorScaleDefinition, isMinorScaleFamily, type MinorScaleFamily } from './minor-scales';
import { SHAPE_LOOPS } from './progression-recipes';
import { getMinorMode } from './minor-modes';

export interface ProgressionRecommendationContext {
  tonalCenterMode: TonalCenterMode;
  scaleFamily: BoxScaleFamily;
  majorCenterKey: string;
  minorCenterKey: string;
  hexatonicMode: HexatonicModeId;
  visibleTargetIntervals: number[];
  /** Exact sounding notes on the boards, in semitones from the displayed tonic. */
  activeIntervals?: number[];
  activeTonic?: string;
  scaleIntervals?: number[];
  parentMinorKey?: string;
  minorModeIndex?: number;
}

interface ProgressionTemplate {
  id: string;
  title: string;
  romanNumerals: string;
  whyItFits: string;
}

// Keep these parent-scale exercises entirely inside the selected minor scale.
const MINOR_SCALE_PROGRESSIONS: Record<MinorScaleFamily, ProgressionTemplate[]> = {
  'natural-minor': [
    { id: 'natural-cadence', title: 'Natural Minor Cadence', romanNumerals: 'i iv v i', whyItFits: 'The minor v retains the flat seventh of natural minor.' },
    { id: 'natural-descent', title: 'Natural Minor Descent', romanNumerals: 'i bVI bVII i', whyItFits: 'Hear the flat sixth and flat seventh against the tonic.' },
    { id: 'natural-color', title: 'Natural Minor Color', romanNumerals: 'i bIII iv v', whyItFits: 'Connect the tonic to its relative major and minor dominant.' },
  ],
  'harmonic-minor': [
    { id: 'harmonic-cadence', title: 'Harmonic Minor Cadence', romanNumerals: 'i iv V7 i', whyItFits: 'The raised seventh turns v into V7 and pulls back to the tonic.' },
    { id: 'harmonic-leading-tone', title: 'Leading-Tone Resolution', romanNumerals: 'i viidim7 V7 i', whyItFits: 'The diminished seventh chord connects the leading tone with the flat sixth.' },
    { id: 'harmonic-tonic', title: 'Minor Major-Seventh Color', romanNumerals: 'imMaj7 bVI V7 imMaj7', whyItFits: 'Hear the natural seventh over the minor tonic, then the flat-sixth chord.' },
  ],
  'melodic-minor': [
    { id: 'melodic-cadence', title: 'Melodic Minor Cadence', romanNumerals: 'i iim7 V7 i', whyItFits: 'The natural sixth makes ii minor while the leading tone preserves V7.' },
    { id: 'melodic-four', title: 'Major IV Color', romanNumerals: 'imMaj7 IV7 V7 imMaj7', whyItFits: 'Contrast the major IV with the minor tonic and its natural seventh.' },
    { id: 'melodic-sixth', title: 'Minor Sixth Vamp', romanNumerals: 'im6 ii7 imMaj7 im6', whyItFits: 'Hold the natural sixth into ii7. Rise to the leading tone over the minor-major seventh chord.' },
  ],
};

export interface PracticeProgression {
  id: string;
  title: string;
  romanNumerals: string;
  chordNames: string;
  whyItFits: string;
}

export interface ChordCheatSheetEntry {
  chordSymbol: string;
  notes: string[];
}

export interface ChordCheatSheetData {
  entries: ChordCheatSheetEntry[];
  uniqueNotes: string[];
}

const MAJOR_SCALE_DEGREE_OFFSETS = [0, 2, 4, 5, 7, 9, 11];
const SHARP_NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const FLAT_NOTE_NAMES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
const FLAT_KEYS = new Set(['F', 'Bb', 'Eb', 'Ab', 'Db', 'Gb', 'Cb']);
const DEGREE_BY_ROMAN: Record<string, number> = {
  I: 1,
  II: 2,
  III: 3,
  IV: 4,
  V: 5,
  VI: 6,
  VII: 7,
};

const PROGRESSION_TEMPLATES: Record<string, ProgressionTemplate> = {
  blues12: {
    id: 'blues12',
    title: '12-Bar Blues',
    romanNumerals: 'I7 I7 I7 I7 | IV7 IV7 I7 I7 | V7 IV7 I7 V7',
    whyItFits: 'Classic dominant-blues form for loop-pedal phrasing.',
  },
  dooWop: {
    id: 'dooWop',
    title: 'Doo-Wop Cycle',
    romanNumerals: 'I vi IV V',
    whyItFits: 'Classic tonal loop with smooth voice leading.',
  },
  majorWalk: {
    id: 'majorWalk',
    title: 'Major Walk',
    romanNumerals: 'I ii IV V',
    whyItFits: 'Strong major movement that supports scale-degree targeting.',
  },
  majorLift: {
    id: 'majorLift',
    title: 'Major Lift',
    romanNumerals: 'I V ii IV',
    whyItFits: 'Modern-feeling motion with clear cadence points.',
  },
  majorHome: {
    id: 'majorHome',
    title: 'Home Cadence',
    romanNumerals: 'I IV ii V',
    whyItFits: 'Keeps tonic awareness while cycling through diatonic color.',
  },
  majorColor: {
    id: 'majorColor',
    title: 'Major Color Sweep',
    romanNumerals: 'I iii IV ii',
    whyItFits: 'Highlights 3rd and 6th color tones in major.',
  },
  majorCadence64: {
    id: 'majorCadence64',
    title: 'Cadence 6-4 Feel',
    romanNumerals: 'I V IV I',
    whyItFits: 'Simple turn-around for repeated line practice.',
  },
  majorCadence: {
    id: 'majorCadence',
    title: 'Major Cadence',
    romanNumerals: 'I IV V I',
    whyItFits: 'Strong tonal center with clear phrase endings.',
  },
  ionianPop: {
    id: 'ionianPop',
    title: 'Pop Major Loop',
    romanNumerals: 'I V vi IV',
    whyItFits: 'Popular modern major progression for melodic practice.',
  },
  majorPentDrive: {
    id: 'majorPentDrive',
    title: 'Major Pent Drive',
    romanNumerals: 'I II V I',
    whyItFits: 'Leans into 1-2-3-5-6 major pentatonic tones.',
  },
  majorPentLift: {
    id: 'majorPentLift',
    title: 'Major Pent Lift',
    romanNumerals: 'I II IV V',
    whyItFits: 'Open harmonic frame for pentatonic phrasing.',
  },
  majorPentFloat: {
    id: 'majorPentFloat',
    title: 'Major Pent Float',
    romanNumerals: 'I V II IV',
    whyItFits: 'Bright circular motion with sparse dissonance.',
  },
  majorPentColor: {
    id: 'majorPentColor',
    title: 'Major Pent Color',
    romanNumerals: 'I iii V IV',
    whyItFits: 'Accents 3 and 6 while keeping strong tonic gravity.',
  },
  minorRock: {
    id: 'minorRock',
    title: 'Natural Minor Rock',
    romanNumerals: 'i bVII bVI bVII',
    whyItFits: 'Common aeolian movement for minor pentatonic language.',
  },
  minorBluesLoop: {
    id: 'minorBluesLoop',
    title: 'Minor Blues Loop',
    romanNumerals: 'i7 i7 iv7 i7 | i7 i7 v7 iv7 | i7 v7 i7 v7',
    whyItFits: 'Minor-blues framework with space for call-and-response lines.',
  },
  minorResolve: {
    id: 'minorResolve',
    title: 'Minor Resolve',
    romanNumerals: 'i bVI bVII i',
    whyItFits: 'Strong aeolian cadence for phrase resolution.',
  },
  minorColor: {
    id: 'minorColor',
    title: 'Minor Color',
    romanNumerals: 'i bIII bVI i',
    whyItFits: 'Natural minor color tones with clear tonic returns.',
  },
  minorDescent: {
    id: 'minorDescent',
    title: 'Minor Descent',
    romanNumerals: 'i bVII bVI i',
    whyItFits: 'Descending harmonic motion for lyrical lines.',
  },
  minorPulse: {
    id: 'minorPulse',
    title: 'Minor Pulse',
    romanNumerals: 'i iv bVII i',
    whyItFits: 'Mixes tonic and subdominant pull without overloading harmony.',
  },
  minorDrone: {
    id: 'minorDrone',
    title: 'Minor Drone',
    romanNumerals: 'i v i bVI',
    whyItFits: 'Minimal movement for focused motif development.',
  },
  dorianVamp: {
    id: 'dorianVamp',
    title: 'Dorian Vamp',
    romanNumerals: 'i7 IV7 i7 IV7',
    whyItFits: 'Highlights the natural 6 color against a minor tonic.',
  },
  dorianTurn: {
    id: 'dorianTurn',
    title: 'Dorian Turn',
    romanNumerals: 'i7 v7 IV7 i7',
    whyItFits: 'Keeps dorian color while adding a tighter turn-around.',
  },
  dorianColor: {
    id: 'dorianColor',
    title: 'Dorian Color Loop',
    romanNumerals: 'i7 bIII IV7 i7',
    whyItFits: 'Connects minor tonic to brighter dorian color chords.',
  },
  dorianBackbeat: {
    id: 'dorianBackbeat',
    title: 'Dorian Backbeat',
    romanNumerals: 'i7 bVII IV7 i7',
    whyItFits: 'Funk-friendly layout with IV major emphasis.',
  },
  dorianClimb: {
    id: 'dorianClimb',
    title: 'Dorian Climb',
    romanNumerals: 'i7 ii7 v7 i7',
    whyItFits: 'Good for stepwise melodic sequencing.',
  },
  dorianWide: {
    id: 'dorianWide',
    title: 'Dorian Wide Loop',
    romanNumerals: 'i7 IV7 bVII i7',
    whyItFits: 'Wider harmonic arc while staying modal.',
  },
  phrygianVamp: {
    id: 'phrygianVamp',
    title: 'Phrygian Tension Vamp',
    romanNumerals: 'i bII i bII',
    whyItFits: 'Leans into the b2 pull for tense modal phrasing.',
  },
  phrygianDrop: {
    id: 'phrygianDrop',
    title: 'Phrygian Drop',
    romanNumerals: 'i bII bvii i',
    whyItFits: 'Maintains phrygian tension with a clear release point.',
  },
  phrygianShadow: {
    id: 'phrygianShadow',
    title: 'Phrygian Shadow',
    romanNumerals: 'i bII bVI bvii',
    whyItFits: 'Dark modal movement centered on b2/b6 colors.',
  },
  phrygianPulse: {
    id: 'phrygianPulse',
    title: 'Phrygian Pulse',
    romanNumerals: 'i bvii bII i',
    whyItFits: 'Keeps the phrygian b2 as a repeated anchor.',
  },
  phrygianHeat: {
    id: 'phrygianHeat',
    title: 'Phrygian Heat',
    romanNumerals: 'i bVI bII i',
    whyItFits: 'Strong contrast around the b2 tension target.',
  },
  phrygianFrame: {
    id: 'phrygianFrame',
    title: 'Phrygian Frame',
    romanNumerals: 'i bII iv i',
    whyItFits: 'Adds iv color while preserving phrygian identity.',
  },
  phrygianTritoneBite: {
    id: 'phrygianTritoneBite',
    title: 'Phrygian Tritone Bite',
    romanNumerals: 'i bV bII i',
    whyItFits: 'Centers the b5 color directly against phrygian b2 tension.',
  },
  phrygianTritonePivot: {
    id: 'phrygianTritonePivot',
    title: 'Phrygian Tritone Pivot',
    romanNumerals: 'i bII bV i',
    whyItFits: 'Approaches the tritone via b2 for dark chromatic pull.',
  },
  phrygianB5Drone: {
    id: 'phrygianB5Drone',
    title: 'Phrygian b5 Drone',
    romanNumerals: 'i bV i bII',
    whyItFits: 'Keeps tonic anchored while repeatedly spotlighting b5.',
  },
  phrygianB5Cycle: {
    id: 'phrygianB5Cycle',
    title: 'Phrygian b5 Cycle',
    romanNumerals: 'i bV bVII bII',
    whyItFits: 'Moves through familiar phrygian colors with explicit b5 color-stop.',
  },
  phrygianB5Descent: {
    id: 'phrygianB5Descent',
    title: 'Phrygian b5 Descent',
    romanNumerals: 'i bVI bV bII',
    whyItFits: 'Descending darker motion with a tritone landing before b2.',
  },
  lydianLift: {
    id: 'lydianLift',
    title: 'Lydian Lift',
    romanNumerals: 'Imaj7 II Imaj7 II',
    whyItFits: 'Uses the raised 4 color through the major II chord.',
  },
  lydianSkyline: {
    id: 'lydianSkyline',
    title: 'Lydian Skyline',
    romanNumerals: 'Imaj7 II V Imaj7',
    whyItFits: 'Strong #4 color plus a conventional return.',
  },
  lydianOpen: {
    id: 'lydianOpen',
    title: 'Lydian Open',
    romanNumerals: 'I II V I',
    whyItFits: 'Clean modal frame for long melodic phrases.',
  },
  lydianFloat: {
    id: 'lydianFloat',
    title: 'Lydian Float',
    romanNumerals: 'I II iii II',
    whyItFits: 'Sustains the bright lydian atmosphere.',
  },
  lydianRise: {
    id: 'lydianRise',
    title: 'Lydian Rise',
    romanNumerals: 'I V II I',
    whyItFits: 'Alternates stability and lift around the II chord.',
  },
  lydianBright: {
    id: 'lydianBright',
    title: 'Lydian Bright Turn',
    romanNumerals: 'Imaj7 II vi V',
    whyItFits: 'Color-rich loop with practical cadence points.',
  },
  mixolydianDrive: {
    id: 'mixolydianDrive',
    title: 'Mixolydian Drive',
    romanNumerals: 'I7 bVII IV I7',
    whyItFits: 'Dominant tonality with the signature b7 neighborhood.',
  },
  mixoStep: {
    id: 'mixoStep',
    title: 'Mixolydian Step',
    romanNumerals: 'I7 IV bVII I7',
    whyItFits: 'Strong dominant center with classic rock movement.',
  },
  mixoReturn: {
    id: 'mixoReturn',
    title: 'Mixolydian Return',
    romanNumerals: 'I7 bVII I7 IV',
    whyItFits: 'Alternates dominant and bVII for call/response lines.',
  },
  mixoLoop: {
    id: 'mixoLoop',
    title: 'Mixolydian Loop',
    romanNumerals: 'I7 IV I7 bVII',
    whyItFits: 'Keeps tonic dominant in focus through each cycle.',
  },
  mixoPocket: {
    id: 'mixoPocket',
    title: 'Mixolydian Pocket',
    romanNumerals: 'I7 bVII IV bVII',
    whyItFits: 'Locks into groove-oriented dominant phrasing.',
  },
  mixoMinorV: {
    id: 'mixoMinorV',
    title: 'Mixolydian Minor-v',
    romanNumerals: 'I7 v IV I7',
    whyItFits: 'Adds darker modal contrast while staying mixolydian.',
  },
  mixoBluesColor: {
    id: 'mixoBluesColor',
    title: 'Mixolydian Blues Color',
    romanNumerals: 'I7 bIII7 IV7 I7',
    whyItFits: 'Major-blues mixture: mixolydian shell plus borrowed b3 color.',
  },
  mixoBluesBackdoor: {
    id: 'mixoBluesBackdoor',
    title: 'Mixolydian Backdoor Blues',
    romanNumerals: 'I7 bVII7 IV7 bIII7',
    whyItFits: 'Dominant groove with bIII color and backdoor motion.',
  },
  mixoBluesTurn: {
    id: 'mixoBluesTurn',
    title: 'Mixolydian Blues Turn',
    romanNumerals: 'I7 IV7 bIII7 bVII7',
    whyItFits: 'Rotating dominant pockets for b3/4/b7 targeting.',
  },
  majorBluesColor: {
    id: 'majorBluesColor',
    title: 'Major Pentatonic Blues Color',
    romanNumerals: 'I7 bIII7 IV7 I7',
    whyItFits: 'Injects blues color into a major-pentatonic frame.',
  },
  locrianHalfDimPedal: {
    id: 'locrianHalfDimPedal',
    title: 'Locrian Half-Dim Pedal',
    romanNumerals: 'im7b5 bII bviim7 im7b5',
    whyItFits: 'Keeps the half-diminished tonic central while cycling b2 and b7 color.',
  },
  locrianTritoneFrame: {
    id: 'locrianTritoneFrame',
    title: 'Locrian Tritone Frame',
    romanNumerals: 'im7b5 bV bII im7b5',
    whyItFits: 'Frames locrian tension around b5 and b2 against the tonic.',
  },
  locrianAxis: {
    id: 'locrianAxis',
    title: 'Locrian Axis',
    romanNumerals: 'im7b5 bII bV bviim7',
    whyItFits: 'Alternates locrian axis tones for dark, stable loop phrasing.',
  },
  locrianShadowTurn: {
    id: 'locrianShadowTurn',
    title: 'Locrian Shadow Turn',
    romanNumerals: 'im7b5 bVI bV bII',
    whyItFits: 'Descending borrowed-minor energy with explicit locrian landmarks.',
  },
  locrianGrind: {
    id: 'locrianGrind',
    title: 'Locrian Grind',
    romanNumerals: 'im7b5 bII iv im7b5',
    whyItFits: 'Adds iv momentum but resolves to the half-diminished home chord.',
  },
  locrianCycle: {
    id: 'locrianCycle',
    title: 'Locrian Cycle',
    romanNumerals: 'im7b5 bviim7 bII bV',
    whyItFits: 'A cyclical locrian route that keeps b2 and b5 audible.',
  },
};

const BASE_TEMPLATE_IDS_BY_FLAVOR: Record<string, string[]> = {
  ionian: [
    'majorCadence',
    'ionianPop',
    'dooWop',
    'majorWalk',
    'majorLift',
    'majorHome',
    'majorColor',
    'majorCadence64',
  ],
  majorPentatonic: [
    'majorCadence',
    'ionianPop',
    'majorPentDrive',
    'majorPentLift',
    'majorPentFloat',
    'majorPentColor',
    'majorHome',
  ],
  minorPentatonic: [
    'minorRock',
    'minorBluesLoop',
    'minorResolve',
    'minorColor',
    'minorDescent',
    'minorPulse',
    'minorDrone',
  ],
  dorian: [
    'dorianVamp',
    'dorianTurn',
    'dorianColor',
    'dorianBackbeat',
    'dorianClimb',
    'dorianWide',
  ],
  aeolian: [
    'minorRock',
    'minorResolve',
    'minorColor',
    'minorDescent',
    'minorPulse',
    'minorDrone',
    'minorBluesLoop',
  ],
  phrygian: [
    'phrygianVamp',
    'phrygianDrop',
    'phrygianShadow',
    'phrygianPulse',
    'phrygianHeat',
    'phrygianFrame',
  ],
  phrygianTritone: [
    'phrygianTritoneBite',
    'phrygianTritonePivot',
    'phrygianB5Drone',
    'phrygianB5Cycle',
    'phrygianB5Descent',
    'phrygianVamp',
  ],
  lydian: [
    'lydianLift',
    'lydianSkyline',
    'lydianOpen',
    'lydianFloat',
    'lydianRise',
    'lydianBright',
  ],
  mixolydian: [
    'mixolydianDrive',
    'mixoStep',
    'mixoReturn',
    'mixoLoop',
    'mixoPocket',
    'mixoMinorV',
    'blues12',
  ],
  locrian: [
    'locrianHalfDimPedal',
    'locrianTritoneFrame',
    'locrianAxis',
    'locrianShadowTurn',
    'locrianGrind',
    'locrianCycle',
  ],
  mixolydianBlues: [
    'mixoBluesColor',
    'mixoBluesBackdoor',
    'mixoBluesTurn',
    'blues12',
    'mixolydianDrive',
    'mixoStep',
  ],
  majorBlues: [
    'majorBluesColor',
    'blues12',
    'majorCadence',
    'mixolydianDrive',
    'ionianPop',
  ],
  minorBlues: [
    'blues12',
    'minorBluesLoop',
    'minorRock',
    'minorResolve',
    'minorPulse',
  ],
};

const MAJOR_DIATONIC_INTERVALS = [0, 2, 4, 5, 7, 9, 11];
const MINOR_DIATONIC_INTERVALS = [0, 2, 3, 5, 7, 8, 10];
const MAJOR_PENTATONIC_INTERVALS = [0, 2, 4, 7, 9];
const MINOR_PENTATONIC_INTERVALS = [0, 3, 5, 7, 10];

const TEMPLATE_IDS = Object.keys(PROGRESSION_TEMPLATES);
const FLAVORS_BY_TEMPLATE_ID = (() => {
  const byTemplate = new Map<string, Set<string>>();
  Object.entries(BASE_TEMPLATE_IDS_BY_FLAVOR).forEach(([flavorId, templateIds]) => {
    templateIds.forEach((templateId) => {
      const existing = byTemplate.get(templateId) ?? new Set<string>();
      existing.add(flavorId);
      byTemplate.set(templateId, existing);
    });
  });
  return byTemplate;
})();

function usesFlatSpellingForKey(key: string): boolean {
  return key.includes('b') || FLAT_KEYS.has(key);
}

function formatChordSuffix(coreRoman: string, rawSuffix: string): string {
  const isUpper = coreRoman === coreRoman.toUpperCase();

  if (rawSuffix === '7') {
    return isUpper ? '7' : 'm7';
  }
  return rawSuffix || (isUpper ? '' : 'm');
}

/** Keep the right letter (e.g. E# in F# minor), within the player's two-accidental limit. */
function spellDegree(tonic: string, degree: number, interval: number): string {
  const letter = 'CDEFGAB'[('CDEFGAB'.indexOf(tonic[0]) + degree - 1) % 7];
  const pitch = (getPitchClass(tonic) + interval + 12) % 12;
  const shift = (pitch - getPitchClass(letter) + 18) % 12 - 6;
  if (Math.abs(shift) > 2) return (usesFlatSpellingForKey(tonic) ? FLAT_NOTE_NAMES : SHARP_NOTE_NAMES)[pitch];
  return letter + (shift > 0 ? '#'.repeat(shift) : 'b'.repeat(-shift));
}

function renderRomanTokenAsChord(token: string, tonicKey: string): string {
  const match = token.match(
    /^([b#]{0,2})([ivIV]+)(maj7#5|maj7|mMaj7|m7b5|m7|dim7|dim|aug|7b5|7#5|7sus4|sus2|sus4|13|11|9|m6|6|7|5)?$/
  );
  if (!match) {
    return token;
  }

  const accidental = match[1];
  const coreRoman = match[2];
  const rawSuffix = match[3] ?? '';
  const degree = DEGREE_BY_ROMAN[coreRoman.toUpperCase()];
  if (!degree) {
    return token;
  }

  const degreeOffset = MAJOR_SCALE_DEGREE_OFFSETS[degree - 1];
  const accidentalOffset = accidental.startsWith('b') ? -accidental.length : accidental.length;
  const rootName = spellDegree(tonicKey, degree, degreeOffset + accidentalOffset);
  const suffix = formatChordSuffix(coreRoman, rawSuffix);

  return `${rootName}${suffix}`;
}

export function renderRomanProgressionToChords(romanNumerals: string, tonicKey: string): string {
  return romanNumerals
    .split(/\s+/)
    .map((token) => (token === '|' ? token : renderRomanTokenAsChord(token, tonicKey)))
    .join(' ');
}

function getFlavorId(
  scaleFamily: BoxScaleFamily,
  tonalCenterMode: TonalCenterMode,
  hexatonicMode: HexatonicModeId,
  visibleTargetIntervals: number[]
): string {
  const intervalSet = new Set(visibleTargetIntervals);
  const hasInterval = (interval: number) => intervalSet.has(interval);

  if (scaleFamily === 'major') {
    return tonalCenterMode === 'major' ? 'ionian' : 'aeolian';
  }

  if (tonalCenterMode === 'major' && hexatonicMode === 'mixolydian' && hasInterval(3)) {
    return 'mixolydianBlues';
  }

  if (tonalCenterMode === 'major' && hexatonicMode === 'off' && hasInterval(3) && hasInterval(10)) {
    return 'majorBlues';
  }

  if (tonalCenterMode === 'minor' && hexatonicMode === 'off' && hasInterval(6)) {
    return 'minorBlues';
  }

  if (tonalCenterMode === 'minor' && hexatonicMode === 'phrygian' && hasInterval(6)) {
    return 'phrygianTritone';
  }

  if (hexatonicMode === 'off') {
    return tonalCenterMode === 'major' ? 'majorPentatonic' : 'minorPentatonic';
  }

  const majorToMinorFallbackMap: Record<Exclude<HexatonicModeId, 'off'>, string> = {
    ionian: 'aeolian',
    dorian: 'dorian',
    phrygian: 'phrygian',
    lydian: 'dorian',
    mixolydian: 'phrygian',
    aeolian: 'aeolian',
    locrian: 'locrian',
  };
  const minorToMajorFallbackMap: Record<Exclude<HexatonicModeId, 'off'>, string> = {
    ionian: 'ionian',
    dorian: 'lydian',
    phrygian: 'mixolydian',
    lydian: 'lydian',
    mixolydian: 'mixolydian',
    aeolian: 'ionian',
    locrian: 'mixolydian',
  };

  return tonalCenterMode === 'minor'
    ? majorToMinorFallbackMap[hexatonicMode]
    : minorToMajorFallbackMap[hexatonicMode];
}

function getBaselineIntervals(
  scaleFamily: BoxScaleFamily,
  tonalCenterMode: TonalCenterMode
): number[] {
  if (scaleFamily === 'major') {
    return tonalCenterMode === 'major' ? MAJOR_DIATONIC_INTERVALS : MINOR_DIATONIC_INTERVALS;
  }
  return tonalCenterMode === 'major' ? MAJOR_PENTATONIC_INTERVALS : MINOR_PENTATONIC_INTERVALS;
}

function getTonalCompatibilityFlavorSet(tonalCenterMode: TonalCenterMode): Set<string> {
  return tonalCenterMode === 'major'
    ? new Set(['ionian', 'majorPentatonic', 'lydian', 'mixolydian', 'mixolydianBlues', 'majorBlues'])
    : new Set(['aeolian', 'minorPentatonic', 'dorian', 'phrygian', 'phrygianTritone', 'locrian', 'minorBlues']);
}

interface TemplateIntervalAnalysis {
  inProfileIntervalHits: number;
  outOfProfileIntervalHits: number;
  targetIntervalHits: number;
  uniqueInProfileIntervals: number;
  uniqueTargetIntervals: number;
  tonicTokenCount: number;
  dominantTokenCount: number;
}

function analyzeTemplateIntervals(
  template: ProgressionTemplate,
  tonalKey: string,
  tonalRootPitchClass: number,
  profileIntervalSet: Set<number>,
  targetIntervalSet: Set<number>
): TemplateIntervalAnalysis {
  const chordTokens = template.romanNumerals
    .split(/\s+/)
    .filter((token) => token !== '|' && token.length > 0);
  const uniqueChordSymbols = [...new Set(chordTokens.map((token) => renderRomanTokenAsChord(token, tonalKey)))];

  let inProfileIntervalHits = 0;
  let outOfProfileIntervalHits = 0;
  let targetIntervalHits = 0;
  const uniqueInProfileIntervals = new Set<number>();
  const uniqueTargetIntervals = new Set<number>();

  uniqueChordSymbols.forEach((chordSymbol) => {
    const noteIntervals = [...new Set(
      chordNotesFromSymbol(chordSymbol)
        .map((noteName) => getPitchClass(noteName))
        .map((pitchClass) => (pitchClass - tonalRootPitchClass + 12) % 12)
    )];

    noteIntervals.forEach((interval) => {
      if (profileIntervalSet.has(interval)) {
        inProfileIntervalHits += 1;
        uniqueInProfileIntervals.add(interval);
      } else {
        outOfProfileIntervalHits += 1;
      }

      if (targetIntervalSet.has(interval)) {
        targetIntervalHits += 1;
        uniqueTargetIntervals.add(interval);
      }
    });
  });

  const tonicTokenCount = chordTokens.filter((token) => /^([b#]?)[iI](?:maj7|m7|7)?$/.test(token)).length;
  const dominantTokenCount = chordTokens.filter((token) => /^([b#]?)[vV](?:maj7|m7|7)?$/.test(token)).length;

  return {
    inProfileIntervalHits,
    outOfProfileIntervalHits,
    targetIntervalHits,
    uniqueInProfileIntervals: uniqueInProfileIntervals.size,
    uniqueTargetIntervals: uniqueTargetIntervals.size,
    tonicTokenCount,
    dominantTokenCount,
  };
}

function getTemplateScore(
  template: ProgressionTemplate,
  tonalKey: string,
  tonalRootPitchClass: number,
  desiredFlavorId: string,
  desiredFlavorOrder: Map<string, number>,
  tonalCompatibilityFlavorSet: Set<string>,
  profileIntervalSet: Set<number>,
  targetIntervalSet: Set<number>
): number {
  const analysis = analyzeTemplateIntervals(
    template,
    tonalKey,
    tonalRootPitchClass,
    profileIntervalSet,
    targetIntervalSet
  );

  const templateFlavorSet = FLAVORS_BY_TEMPLATE_ID.get(template.id) ?? new Set<string>();
  const inDesiredFlavor = desiredFlavorOrder.has(template.id);
  const desiredFlavorIndex = desiredFlavorOrder.get(template.id) ?? 999;
  const tonalCompatible = [...templateFlavorSet].some((flavorId) => tonalCompatibilityFlavorSet.has(flavorId));
  const targetIntervalCount = targetIntervalSet.size;
  const missingTargetIntervals = Math.max(0, targetIntervalCount - analysis.uniqueTargetIntervals);

  let score = 0;

  // Strong prior for hand-picked pedagogical templates by selected flavor.
  if (inDesiredFlavor) {
    score += 150;
    score += Math.max(0, 240 - (desiredFlavorIndex * 70));
  } else if (tonalCompatible) {
    score += 25;
  } else {
    score -= 15;
  }

  // Harmonic fit against the currently visible note set.
  score += analysis.inProfileIntervalHits * 5;
  score -= analysis.outOfProfileIntervalHits * 9;
  score += analysis.uniqueInProfileIntervals * 2;

  // Target-tone pressure: favor progressions that actually surface selected target colors.
  if (targetIntervalCount > 0) {
    score += analysis.targetIntervalHits * 7;
    score += analysis.uniqueTargetIntervals * 18;
    score -= missingTargetIntervals * 22;
    if (analysis.uniqueTargetIntervals === targetIntervalCount) {
      score += 12;
    }
  }

  // Keep tonic gravity and playable loop behavior.
  score += analysis.tonicTokenCount > 0 ? 8 : -10;
  score += analysis.dominantTokenCount > 0 ? 4 : 0;

  return score;
}

function getRankedTemplateIds(
  context: ProgressionRecommendationContext,
  tonalKey: string,
  desiredFlavorId: string
): string[] {
  const tonalRootPitchClass = getPitchClass(tonalKey);
  const profileIntervalSet = new Set<number>([
    ...(context.scaleIntervals ?? getBaselineIntervals(context.scaleFamily, context.tonalCenterMode)),
    ...context.visibleTargetIntervals,
  ]);
  const targetIntervalSet = new Set<number>(context.visibleTargetIntervals);
  const desiredFlavorTemplates = BASE_TEMPLATE_IDS_BY_FLAVOR[desiredFlavorId] ?? [];
  const desiredFlavorOrder = new Map<string, number>(
    desiredFlavorTemplates.map((id, index) => [id, index])
  );
  const tonalCompatibilityFlavorSet = getTonalCompatibilityFlavorSet(context.tonalCenterMode);
  const shouldKeepModePure = context.scaleFamily === 'pentatonic' && context.hexatonicMode !== 'off';
  const candidateTemplateIds = shouldKeepModePure && desiredFlavorTemplates.length > 0
    ? desiredFlavorTemplates
    : TEMPLATE_IDS;

  return [...candidateTemplateIds]
    .filter((id) => PROGRESSION_TEMPLATES[id])
    .map((id, index) => ({
      id,
      index,
      score: getTemplateScore(
        PROGRESSION_TEMPLATES[id],
        tonalKey,
        tonalRootPitchClass,
        desiredFlavorId,
        desiredFlavorOrder,
        tonalCompatibilityFlavorSet,
        profileIntervalSet,
        targetIntervalSet
      ),
    }))
    .sort((a, b) => {
      if (b.score !== a.score) {
        return b.score - a.score;
      }
      return a.index - b.index;
    })
    .map((entry) => entry.id);
}

function dedupeTemplateIds(ids: string[]): string[] {
  const seen = new Set<string>();
  const output: string[] = [];

  ids.forEach((id) => {
    if (!PROGRESSION_TEMPLATES[id] || seen.has(id)) {
      return;
    }
    seen.add(id);
    output.push(id);
  });

  return output;
}

const NON_TERTIAN_DEGREES: Record<string, number[]> = {
  '5': [1, 5],
  sus2: [1, 2, 5],
  sus4: [1, 4, 5],
  '7sus4': [1, 4, 5, 7],
  '6': [1, 3, 5, 6],
  m6: [1, 3, 5, 6],
  '11': [1, 5, 7, 9, 11],
  '13': [1, 3, 5, 7, 9, 13],
};

function chordNotesFromSymbol(chordSymbol: string): string[] {
  const match = normalizeChordSymbol(chordSymbol).split('/')[0].match(/^([A-G](?:#{1,2}|b{1,2})?)(.*)$/);
  if (!match) return [];
  const [, root, suffix] = match;
  const degrees = NON_TERTIAN_DEGREES[suffix];
  return getChordPitchClassesFromSymbol(chordSymbol).map((pitch, index) =>
    spellDegree(root, degrees?.[index] ?? 1 + index * 2, pitch - getPitchClass(root))
  );
}

export function getChordCheatSheetData(progressions: PracticeProgression[]): ChordCheatSheetData {
  const seenChords = new Set<string>();
  const namesByPitch = new Map<number, string>();
  const entries: ChordCheatSheetEntry[] = [];

  for (const progression of progressions) {
    for (const chordSymbol of parseChordSequence(progression.chordNames)) {
      if (seenChords.has(chordSymbol)) continue;
      seenChords.add(chordSymbol);
      const notes = chordNotesFromSymbol(chordSymbol);
      entries.push({ chordSymbol, notes });
      for (const note of notes) {
        const pitch = getPitchClass(note);
        if (!namesByPitch.has(pitch)) namesByPitch.set(pitch, note);
      }
    }
  }

  return { entries, uniqueNotes: [...namesByPitch.values()] };
}

const signature = (intervals: readonly number[]) => [...new Set(intervals)].sort((a, b) => a - b).join(',');
const RAISED_INTERVALS = getMinorScaleDefinition('harmonic-minor').skeletonIntervals;

// Identify a scale by its actual intervals. The circle key can be several
// degrees away from the current tonic, and manual targets can complete a mode.
const scaleNames = new Map<string, string>([
  [signature(MAJOR_PENTATONIC_INTERVALS), 'Major Pentatonic'],
  [signature(MINOR_PENTATONIC_INTERVALS), 'Minor Pentatonic'],
  [signature(RAISED_INTERVALS), 'Raised Seventh'],
]);
for (const mode of MAJOR_MODE_DEFINITIONS) scaleNames.set(signature(mode.intervals), mode.name);
for (const family of ['harmonic-minor', 'melodic-minor'] as const) {
  for (let index = 0; index < 7; index++) {
    const mode = getMinorMode(family, 'C', index);
    scaleNames.set(signature(mode.intervals), mode.name);
  }
}

function templatesForScale(name: string): ProgressionTemplate[] {
  if (name === 'Harmonic Minor') return MINOR_SCALE_PROGRESSIONS['harmonic-minor'];
  if (name === 'Melodic Minor') return MINOR_SCALE_PROGRESSIONS['melodic-minor'];
  const diatonic = BASE_TEMPLATE_IDS_BY_FLAVOR[name.toLowerCase()];
  if (diatonic) return diatonic.map(id => PROGRESSION_TEMPLATES[id]);
  return (SHAPE_LOOPS[name] ?? []).map(([title, romanNumerals, whyItFits], index) => ({
    id: `${name}-${index}`, title, romanNumerals, whyItFits,
  }));
}

const CHORD_SUFFIXES = ['', 'm', '7', 'm7', 'maj7', 'm6', '6', 'm7b5', 'dim', 'mMaj7', 'aug', 'dim7',
  '7b5', '7#5', 'maj7#5', 'sus2', 'sus4'];

// Use the backing player's chord formulas for both recommendations and validation.
const chordChoices = CHORD_SUFFIXES.flatMap(suffix => {
  const offsets = getChordPitchClassesFromSymbol('C' + suffix);
  return [7, 5, 2, 10, 1, 8, 3, 9, 4, 11, 6, 0].map(root => ({
    root, suffix, intervals: offsets.map(offset => (root + offset) % 12),
  }));
});

function targetLoops(
  tonic: string, active: Set<number>, extras: number[], template: ProgressionTemplate, profile: number[]
): ProgressionTemplate[] {
  // Keep the mode's characteristic movement in the loop, e.g. iv → V7 in
  // harmonic minor. A bare five-note shape can also support a two-chord vamp.
  const [home, contrast, third] = parseChordSequence(template.romanNumerals);
  const isMode = profile.length === 7;
  const vampHome = !isMode && profile.includes(11) ? 'imMaj7' : home;
  const candidates = chordChoices
    .filter(chord => chord.intervals.every(note => active.has(note)))
    .map(chord => ({ ...chord, colors: extras.filter(note => chord.intervals.includes(note)) }))
    .sort((a, b) => b.colors.length - a.colors.length);
  const result: ProgressionTemplate[] = [];

  for (const target of extras) {
    // Prefer simple chords that voice several of the selected targets together.
    const choices = candidates.filter(chord => chord.colors.includes(target)).slice(0, 2);
    for (const { root, suffix, colors } of choices) {
      const roman = getRomanNumeralLabelFromSemitones(root);
      const minor = (suffix.startsWith('m') && !suffix.startsWith('maj')) || suffix.startsWith('dim');
      const color = (minor ? roman.toLowerCase() : roman) + (suffix === 'm' ? '' : suffix);
      const chord = renderRomanTokenAsChord(color, tonic);
      const targetNames = chordNotesFromSymbol(chord).filter(note =>
        colors.includes((getPitchClass(note) - getPitchClass(tonic) + 12) % 12));
      const phrase = isMode && third !== home
        ? [home, color, contrast, third] : [home, contrast, color, home];
      result.push({
        id: `color-${phrase.join('-')}`,
        title: `${chord} turnaround`,
        romanNumerals: phrase.join(' '),
        whyItFits: `Play ${targetNames.join(' → ')} over ${chord}. Aim for ${tonic} when ${renderRomanTokenAsChord(home, tonic)} returns.`,
      });
      if (!isMode && extras.length === 1) result.push({
        id: `vamp-${vampHome}-${color}`,
        title: `${chord} vamp`,
        romanNumerals: `${vampHome} ${color} ${vampHome} ${color}`,
        whyItFits: `Play the same phrase twice. End on ${tonic} the first time and ${targetNames[0]} over ${chord} the second.`,
      });
    }
  }
  return result;
}

function activeProgressions(
  context: ProgressionRecommendationContext, intervals: number[], tonic: string,
): PracticeProgression[] {
  const active = new Set(intervals);
  const targets = new Set(context.visibleTargetIntervals);
  const skeleton = intervals.filter(interval => !targets.has(interval));
  const profile = [context.scaleIntervals, intervals, skeleton].find(notes =>
    notes && notes.every(note => active.has(note)) && scaleNames.has(signature(notes)));
  if (!profile) return [];

  const base = templatesForScale(scaleNames.get(signature(profile))!);
  const extras = intervals.filter(note => !profile.includes(note));
  const templates = extras.length ? targetLoops(tonic, active, extras, base[0], profile) : base;
  const root = getPitchClass(tonic);
  const seen = new Set<string>();
  const results: PracticeProgression[] = [];
  for (const template of templates) {
    const chordNames = renderRomanProgressionToChords(template.romanNumerals, tonic);
    if (seen.has(chordNames)) continue;
    const pitches = parseChordSequence(chordNames).map(getChordPitchClassesFromSymbol);
    if (pitches.some(chord => chord.length < 2 ||
      chord.some(pitch => !active.has((pitch - root + 12) % 12)))) continue;
    seen.add(chordNames);
    results.push({ ...template, chordNames });
  }
  return results;
}

export function getPracticeProgressions(
  context: ProgressionRecommendationContext
): PracticeProgression[] {
  const tonalKey = context.tonalCenterMode === 'major'
    ? context.majorCenterKey
    : context.minorCenterKey;
  if (context.activeIntervals) {
    return activeProgressions(context, context.activeIntervals, context.activeTonic ?? tonalKey);
  }
  if (isMinorScaleFamily(context.scaleFamily)) {
    if (context.minorModeIndex && context.parentMinorKey) {
      const mode = getMinorMode(context.scaleFamily, context.parentMinorKey, context.minorModeIndex);
      return activeProgressions(context, mode.intervals, mode.rootName).slice(0, 2);
    }
    return MINOR_SCALE_PROGRESSIONS[context.scaleFamily].map((template) => ({
      ...template,
      chordNames: renderRomanProgressionToChords(template.romanNumerals, context.minorCenterKey),
    }));
  }
  const flavorId = getFlavorId(
    context.scaleFamily,
    context.tonalCenterMode,
    context.hexatonicMode,
    context.visibleTargetIntervals
  );
  const progressionIds = getRankedTemplateIds(context, tonalKey, flavorId);

  return dedupeTemplateIds(progressionIds)
    .slice(0, 10)
    .map((id) => {
      const template = PROGRESSION_TEMPLATES[id];
      return {
        id: template.id,
        title: template.title,
        romanNumerals: template.romanNumerals,
        chordNames: renderRomanProgressionToChords(template.romanNumerals, tonalKey),
        whyItFits: template.whyItFits,
      };
    });
}
