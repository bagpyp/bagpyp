import { CHORD_FORMULAS } from '@/lib/guitar/chord-types';
import { getChordPitchClassesFromSymbol } from '@/lib/guitar/chord-symbols';
import { getPitchClass } from '@/lib/guitar/box-shapes';
import { STRING_TUNING_MIDI } from '@/lib/guitar/constants';
import { getProgressionVoicing } from '@/lib/guitar/progression-voicings';

it('uses the same C inversions as By Voicing, including the D shape at the octave', () => {
  expect(getProgressionVoicing('C', 3, 0)).toMatchObject({ strings: [0, 1, 2], frets: [3, 3, 2] });
  expect(getProgressionVoicing('C', 0, 3)).toMatchObject({ strings: [3, 4, 5], frets: [12, 13, 12] });
  expect(getProgressionVoicing('Cm', 0, 3)?.frets).toEqual([12, 13, 11]);
  expect(getProgressionVoicing('F#mMaj7', 0, 3)?.noteNames).toContain('E#');
});

const suffixes = [...Object.values(CHORD_FORMULAS).map(f => f.symbol), '5', 'sus2', 'sus4', '7sus4', 'maj7#5'];
it.each(suffixes)('voices every tone of quality "%s" across all keys and regions', suffix => {
  for (const root of ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B']) {
    const symbol = root + suffix;
    const expected = getChordPitchClassesFromSymbol(symbol);
    for (let group = 0; group < 4; group++) {
      for (let position = 0; position < 4; position++) {
        const shape = getProgressionVoicing(symbol, group, position);
        const label = `${symbol} group ${group + 1}, position ${position + 1}`;
        if (!shape) throw new Error('Missing ' + label);
        const { strings, frets, noteNames, notes } = shape;
        const sounding = strings.map((string, i) => (STRING_TUNING_MIDI[string] + frets[i]) % 12);
        if (new Set(strings).size !== expected.length || notes.join() !== sounding.join()
          || noteNames.map(getPitchClass).join() !== notes.join() || expected.some(pc => !notes.includes(pc))
          || Math.max(...frets) - Math.min(...frets) > 4 || frets.some(f => f < 0 || f > 18)) {
          throw new Error(`Invalid ${label} ${JSON.stringify(shape)}`);
        }
        if (expected.length >= 3 && ![3 - group, 4 - group, 5 - group].every(s => strings.includes(s))) {
          throw new Error(`Wrong strings for ${label} ${strings}`);
        }
      }
    }
  }
});
