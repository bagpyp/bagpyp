// The first chord establishes the mode. Each loop points at a sound to practice
// and can be transposed to either a relative or a fixed tonic.
export const SHAPE_LOOPS: Record<string, [title: string, numerals: string, cue: string][]> = {
  'Major Pentatonic': [
    ['Open fifth', 'I Vsus4 I Vsus4', 'Hold 1 and 5 across both chords. Move the third down to 2 on the suspended chord.'],
    ['Relative minor', 'I vi I6 vi', 'Keep 1 and 3 ringing as the bass moves from 1 to 6.'],
    ['Suspended return', 'I vi IIsus4 I', 'Play 6 through the middle two chords and land on 5 when the tonic returns.'],
  ],
  'Minor Pentatonic': [
    ['Relative major', 'i bIII i7 bIII', 'Keep the minor third and fifth ringing as the bass moves to the relative major.'],
    ['Open fourth', 'i7 IVsus2 i7 IVsus2', 'Hold the tonic and move the minor third up to 4.'],
    ['Flat seventh', 'i bIII bVIIsus4 i', 'Hold the flat seventh through both middle chords and rise to the tonic.'],
  ],
  'Raised Seventh': [
    ['Leading tone', 'i imMaj7 i imMaj7', 'Play the raised seventh over the minor-major seventh chord and slide up one fret to 1.'],
    ['Suspension and release', 'imMaj7 Isus4 i imMaj7', 'Resolve 7 to 1, then let the suspended fourth fall to the minor third.'],
    ['Altered dominant', 'i Isus4 V7#5 i', 'Play the minor third as the sharp fifth of V7. Resolve the leading tone up to 1.'],
  ],
  'Locrian ♮6': [
    ['Major fourth', 'im7b5 IV7 im7b5 IV7', 'The natural sixth is the third of IV7. Alternate it with the tonic’s flat fifth.'],
    ['Augmented neighbor', 'im7b5 bIIaug IV7 im7b5', 'Hold the natural sixth through both middle chords, then return to the flat fifth.'],
    ['Half-step descent', 'im7b5 bVmaj7 IV7 im7b5', 'Follow the bass from the flat fifth down to 4, then play the natural sixth over IV7.'],
  ],
  'Ionian ♯5': [
    ['Raised fifth', 'Imaj7#5 IVmaj7 Imaj7#5 IVmaj7', 'Move the raised fifth up a fret to the sixth on IVmaj7.'],
    ['Augmented return', 'Iaug ii7 III7 Iaug', 'Play 4 on ii7, then resolve it down a fret to 3 on III7. Keep the raised fifth into the tonic.'],
    ['Minor sixth degree', 'Imaj7#5 vi IV Imaj7#5', 'Play 6 over the two middle chords and return to the raised fifth.'],
  ],
  'Dorian ♯4': [
    ['Bright second', 'i7 II7 i7 II7', 'Play the raised fourth and natural sixth as the third and fifth of II7.'],
    ['Diminished fourth', 'i7 bIII #ivdim7 i7', 'Resolve the raised fourth up a fret to the fifth of the minor tonic.'],
    ['Minor dominant', 'i7 v II7 i7', 'Rise from 5 to 6 over II7, then settle back on 5.'],
  ],
  'Phrygian Dominant': [
    ['Half-step pull', 'I7 bII I7 bII', 'Move from the flat second down to 1 and from 4 down to the major third.'],
    ['Minor fourth', 'I iv bII I', 'Sustain the flat sixth through the minor fourth and flat second chords. Resolve it down to 5.'],
    ['Descending bass', 'I7 bII bvii I7', 'Keep the flat second through both middle chords and land on 1.'],
  ],
  'Lydian ♯2': [
    ['Raised second', 'Imaj7 #iidim7 Imaj7 #iidim7', 'Resolve the raised second up to 3 or the raised fourth up to 5.'],
    ['Leading-tone dominant', 'Imaj7 vi VII7 Imaj7', 'The third and fifth of VII7 are the raised second and raised fourth. Slide both up one fret.'],
    ['Diminished approach', 'I #ivm7b5 #iidim7 I', 'Hold the raised fourth, then use the raised second to approach the major third.'],
  ],
  Ultralocrian: [
    ['Diminished home', 'idim7 bii idim7 bii', 'Move up a fret from 1 to the flat second. Return to the diminished seventh chord.'],
    ['Flat sixth', 'idim7 bVI7 bii idim7', 'Hold the flat sixth into the minor flat-second chord. Rise one fret to the diminished seventh.'],
    ['Tritone bass', 'idim7 bv bVI7 idim7', 'Use the flat fifth as the bass of the second chord and the seventh of the next.'],
  ],
  'Dorian ♭2': [
    ['Augmented neighbor', 'i7 bIIaug i7 bIIaug', 'Play the flat second and natural sixth on the augmented chord. Resolve the flat second down to 1.'],
    ['Major fourth', 'i7 bIII7 IV7 i7', 'The flat second is the seventh of the flat-third chord. Aim for the natural sixth on IV7.'],
    ['Suspended tension', 'i7 IV7 vm7b5 i7', 'Move from the natural sixth on IV7 to the flat second on the half-diminished chord.'],
  ],
  'Lydian Augmented': [
    ['Whole-tone rise', 'Imaj7#5 II7 Imaj7#5 II7', 'Alternate the raised fifth on the tonic with the raised fourth on II7.'],
    ['Two dominants', 'Imaj7#5 II7 III7 Imaj7#5', 'Follow the raised fourth on II7 up a whole step to the raised fifth on III7.'],
    ['Half-diminished fourth', 'Imaj7#5 vi #ivm7b5 Imaj7#5', 'Sustain 6 into the half-diminished chord and lower it to the raised fifth.'],
  ],
  'Lydian Dominant': [
    ['Two dominant chords', 'I7 II7 I7 II7', 'Move from the flat seventh on I7 to the raised fourth on II7.'],
    ['Half-diminished color', 'I7 vi #ivm7b5 I7', 'Find the raised fourth in the bass and resolve it up a fret to 5.'],
    ['Minor fifth degree', 'I7 v II7 I7', 'Keep the flat seventh through the first two chords, then play the raised fourth over II7.'],
  ],
  'Mixolydian ♭6': [
    ['Minor fourth', 'I7 ivmMaj7 I7 ivmMaj7', 'Play the flat seventh against I7 and the flat sixth against the minor fourth chord.'],
    ['Flat seventh return', 'I7 iv bVII7 I7', 'Hold the flat sixth through both middle chords. Resolve it down to 5.'],
    ['Half-diminished second', 'I7 iim7b5 v7 I7', 'Move the flat sixth down a fret to the root of the minor fifth chord.'],
  ],
  'Locrian ♮2': [
    ['Two half-diminished chords', 'im7b5 iim7b5 im7b5 iim7b5', 'Take the half-diminished shape up two frets to hear the natural second.'],
    ['Flat seventh', 'im7b5 iv bVII7 im7b5', 'Target the natural second as the third of the flat-seventh chord, then fall to 1.'],
    ['Tritone color', 'im7b5 bVI7 iim7b5 im7b5', 'Keep the flat sixth through both middle chords and play the natural second on the way home.'],
  ],
  Altered: [
    ['Altered fifths', 'I7b5 I7#5 I7b5 I7#5', 'Keep the third and flat seventh fixed. Move the altered fifth up and down two frets.'],
    ['Upper structure', 'I7b5 biii7 bii I7b5', 'Hear the sharp ninth over the second chord and the flat ninth over the third. Resolve to 1.'],
    ['Tritone substitution', 'I7#5 biii7 bV7 I7#5', 'The two dominant chords a tritone apart share their third and seventh in reverse.'],
  ],
};
