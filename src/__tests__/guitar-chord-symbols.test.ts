import { getChordPitchClassesFromSymbol, parseChordSequence } from '@/lib/guitar/chord-symbols';

describe('chord symbols', () => {
  it('parses chord sequences while ignoring bar separators', () => {
    expect(parseChordSequence('I7 I7 | IV7 IV7 | I7')).toEqual(['I7', 'I7', 'IV7', 'IV7', 'I7']);
  });

  it('maps chord symbols to pitch classes', () => {
    expect(getChordPitchClassesFromSymbol('Cm')).toEqual([0, 3, 7]);
    expect(getChordPitchClassesFromSymbol('Bb')).toEqual([10, 2, 5]);
    expect(getChordPitchClassesFromSymbol('G7')).toEqual([7, 11, 2, 5]);
    expect(getChordPitchClassesFromSymbol('D/F#')).toEqual([2, 6, 9]);
    expect(getChordPitchClassesFromSymbol('  Em7b5  ')).toEqual([4, 7, 10, 2]);
  });

  it.each([
    ['F♯mMaj7', [6, 9, 1, 5]],
    ['E#dim7', [5, 8, 11, 2]],
    ['B#aug', [0, 4, 8]],
    ['Cbmaj7#5', [11, 3, 7, 10]],
    ['F♭7♭5', [4, 8, 10, 2]],
    ['Ebbm7b5', [2, 5, 8, 0]],
    ['C𝄪7♯5', [2, 6, 10, 0]],
    ['G5', [7, 2]],
    ['Asus2', [9, 11, 4]],
    ['Bsus4', [11, 4, 6]],
    ['D7sus4', [2, 7, 9, 0]],
  ])('keeps the root first and includes every chord tone of %s', (symbol, pitchClasses) => {
    expect(getChordPitchClassesFromSymbol(symbol)).toEqual(pitchClasses);
  });

  it('safely returns an empty list for invalid chord symbols', () => {
    expect(getChordPitchClassesFromSymbol(undefined)).toEqual([]);
    expect(getChordPitchClassesFromSymbol(null)).toEqual([]);
    expect(getChordPitchClassesFromSymbol('')).toEqual([]);
  });
});
