import { getMajorKeyOptions, getPitchClass, getRelativeMinorKeyFromMajor } from './box-shapes';
import { spellDegree } from './chord-symbols';
import { getRomanNumeralLabelFromSemitones } from './target-tones';
import { XMAS_LYRICS } from './xmas-lyrics';

export interface ChartSelection {
  song: string;
  key: string;
  // One-based verse. Only an explicit zero requests the chord-only chart.
  verse: string;
}

export interface XmasSong {
  id: string;
  title: string;
  key: string;
  meter: '2/4' | '3/4' | '4/4' | '6/8';
  sections: { name: string; bars: string[][] }[];
  marks?: Record<number, 'box' | 'circle'>;
}

// Each space starts a bar. Two chords joined by a hyphen share the bar equally.
function section(name: string, ...rows: string[]) {
  return { name, bars: rows.flatMap(row => row.split(' ').map(bar => bar.split('-'))) };
}

// Singalong reductions grouped by starting key. Score editions are listed in the guitar README.
export const XMAS_SONGS: XmasSong[] = [
  {
    // Only the two supplied whiteboards, in reading order.
    id: 'rockin-around', title: 'Rockin’ Around the Christmas Tree', key: 'C', meter: '4/4',
    sections: [
      section('Intro', 'C Am Dm G'),
      section('Verse 1', 'C C G7 G7', 'G7 G7 G7 C'),
      section('Verse 2', 'C C G7 G7', 'G7 G7 G7 C'),
      section('Bridge', 'F F Em Em', 'Am Am7 D7 G7'),
    ],
    marks: { 13: 'box', 27: 'circle' },
  },
  {
    id: 'jingle-bells', title: 'Jingle Bells', key: 'C', meter: '2/4',
    sections: [
      section('Verse', 'C C C F', 'F G7 G7 C', 'C C C F', 'F G7 G7 C'),
      section('Chorus', 'C C C C', 'F C D7 G7', 'C C C C', 'F C G7 C'),
    ],
  },
  {
    id: 'deck-the-halls', title: 'Deck the Halls', key: 'C', meter: '4/4',
    sections: [
      section('Verse', 'C C F-G7 C', 'C C F-G7 C', 'G C G D7-G', 'C C F-G7 C'),
    ],
  },
  {
    id: 'up-on-the-housetop', title: 'Up on the Housetop', key: 'C', meter: '2/4',
    sections: [
      section('Verse', 'C C F G7', 'C C F-G7 C'),
      section('Chorus', 'F C G7 C', 'C C F-G7 C'),
    ],
  },
  {
    id: 'angels-we-have-heard', title: 'Angels We Have Heard on High', key: 'C', meter: '4/4',
    sections: [
      section('Verse', 'C G7-C C G7-C', 'C G7-C C G7-C'),
      section('Gloria 1', 'C-Am Dm-G7 C-F G7-C', 'C-F G7 C'),
      section('Gloria 2', 'C-Am Dm-G7 C-F G7-C', 'C-F G7 C'),
    ],
  },
  {
    id: 'silent-night', title: 'Silent Night', key: 'G', meter: '6/8',
    sections: [
      section('Verse', 'G G D7 G', 'C G C G', 'D7 G G-D7 G'),
    ],
  },
  {
    id: 'away-in-a-manger', title: 'Away in a Manger', key: 'G', meter: '3/4',
    sections: [
      section('Verse', 'G G C G', 'D7 D7 G G', 'G G C G', 'C G D7 G'),
    ],
  },
  {
    id: 'o-christmas-tree', title: 'O Christmas Tree', key: 'G', meter: '3/4',
    sections: [
      section('Verse', 'G G D7 G', 'G G D7 G', 'G D7 D7 G', 'G G D7 G'),
    ],
  },
  {
    id: 'hark-the-herald', title: 'Hark! The Herald Angels Sing', key: 'G', meter: '4/4',
    sections: [
      section('Verse', 'G G-D7 G D7-G', 'G G-D7 A7 D', 'G G G G', 'C G-D7 G-D7 G'),
      section('Refrain', 'C G-D7 G-D7 G'),
    ],
  },
  {
    id: 'o-little-town', title: 'O Little Town of Bethlehem', key: 'G', meter: '4/4',
    sections: [
      section('Verse', 'G-Am G G-D7 G', 'G-Am G G-D7 G', 'G-B7 Em Am-D7 G', 'G-Am G G-D7 G'),
    ],
  },
  {
    id: 'joy-to-the-world', title: 'Joy to the World', key: 'D', meter: '2/4',
    sections: [
      section('Verse', 'D D G-A7 D', 'D A7 A7 D', 'D G D D', 'D D D D', 'D G D-A7 D'),
    ],
  },
  {
    id: 'the-first-noel', title: 'The First Noel', key: 'D', meter: '3/4',
    sections: [
      section('Verse', 'D A G D', 'G D A7 D', 'D A G D', 'G D A7 D'),
      section('Refrain', 'D A G D', 'G D A7 D'),
    ],
  },
  {
    id: 'o-come-all-ye-faithful', title: 'O Come, All Ye Faithful', key: 'D', meter: '4/4',
    sections: [
      section('Verse', 'D D-A7 D-A7 D', 'D A D-E7 A', 'D G-D A7 D'),
      section('Refrain', 'D D D G', 'D-A7 D A7 D'),
    ],
  },
  {
    id: 'good-king-wenceslas', title: 'Good King Wenceslas', key: 'D', meter: '4/4',
    sections: [
      section('Verse', 'D D G-A7 D', 'D D G-A7 D', 'D G-A D-G A', 'A D G-D A7', 'D'),
    ],
  },
  {
    id: 'jolly-old-saint-nicholas', title: 'Jolly Old Saint Nicholas', key: 'A', meter: '2/4',
    sections: [
      section('Verse', 'A E7 F#m A', 'D A B7 E7', 'A E7 F#m A', 'D A E7 A'),
    ],
  },
  {
    id: 'what-child-is-this', title: 'What Child Is This?', key: 'Am', meter: '6/8',
    sections: [
      section('Verse', 'Am G F E7', 'Am G F-E7 Am'),
      section('Refrain', 'C G F E7', 'C G F-E7 Am'),
    ],
  },
  {
    id: 'god-rest-ye', title: 'God Rest Ye Merry, Gentlemen', key: 'Em', meter: '4/4',
    sections: [
      section('Verse', 'Em Em-B7 C-Am B7', 'Em Em-B7 C-Am B7', 'C G Em-Am B7'),
      section('Refrain', 'C Am-D Em-B7 Em', 'C-D Em-B7 Em'),
    ],
  },
  {
    id: 'we-three-kings', title: 'We Three Kings', key: 'Em', meter: '6/8',
    sections: [
      section('Verse', 'Em B7-Em Em B7-Em', 'G-D Em-D Am-B7 Em-D7'),
      section('Chorus', 'G C-G G C-G', 'G C-G Am-D7 G'),
    ],
  },
];

const byPitch = (a: string, b: string) => getPitchClass(a) - getPitchClass(b);
const majorKeys = getMajorKeyOptions().map(({ value }) => value).sort(byPitch);
const minorKeys = majorKeys.map(getRelativeMinorKeyFromMajor).sort(byPitch).map(key => key + 'm');

export function keysForSong(song: XmasSong) {
  return song.key.endsWith('m') ? minorKeys : majorKeys;
}

// Start the singalong on a song with built-in words, even in a fresh browser.
const openingSong = XMAS_SONGS.find(song => XMAS_LYRICS[song.id])!;

export function readChart(url = ''): ChartSelection {
  const query = new URLSearchParams(url.split('?')[1]?.split('#')[0]);
  const song = XMAS_SONGS.find(item => item.id === query.get('song')) ?? openingSong;
  const key = query.get('key') ?? '';
  const verse = query.get('verse');
  const count = XMAS_LYRICS[song.id]?.verses.length ?? 1;
  return {
    song: song.id,
    key: keysForSong(song).includes(key) ? key : song.key,
    verse: verse && /^(0|[1-9]\d*)$/.test(verse) && Number(verse) <= count ? verse : '1',
  };
}

function chartChord(chord: string, key: string) {
  const [, root, suffix] = /^([A-G][b#]{0,2})(.*)$/.exec(chord)!;
  const interval = getPitchClass(root) - getPitchClass(key.replace(/m$/, ''));
  return { root, suffix, interval };
}

// Use the same major-scale reference as the rest of the workbench, even in minor keys.
export function romanForChord(chord: string, key: string): string {
  const { interval, suffix } = chartChord(chord, key);
  const degree = getRomanNumeralLabelFromSemitones(interval);
  const minor = suffix === 'm' || suffix === 'm7';
  return minor ? degree.toLowerCase() + suffix.slice(1) : degree + suffix;
}

// Preserve both scale degree and chromatic alteration (including secondary dominants).
export function transposeChord(chord: string, from: string, to: string): string {
  const { root, suffix, interval } = chartChord(chord, from);
  const letters = 'CDEFGAB';
  const degree = (letters.indexOf(root[0]) - letters.indexOf(from[0]) + 7) % 7 + 1;
  return spellDegree(to.replace(/m$/, ''), degree, interval) + suffix;
}
