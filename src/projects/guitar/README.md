# Guitar Scale Practice

![Guitar Triads Visualization](screenshot.png)

Interactive guitar learning app with realistic fretboard visualization, circle of fifths color coding, and physics-based rendering. **Pure browser-based - no backend required!**

## Features

🎸 **Major Triads Visualization**
- Interactive triad voicings across all string groups
- Circle of fifths color coding for 12 chromatic notes
- Horizontal fretboard with realistic physics-based spacing
- Hover to play notes with Web Audio API
- Smart position selection algorithm

🎵 **Scale Practice Challenges**
- Random challenges for all 7 modes
- Progressive hints with scoring system
- XYZ pattern visualization
- Real-time feedback

🎨 **Visual Design**
- Physics-based fret spacing (Fender 25.5" scale)
- Realistic string thickness
- Circle of fifths color system
- Responsive layout

## Quick Start

### Xmas songbook

Open [Xmas](/projects/guitar/xmas) to start **Jingle Bells** with lyrics and chords together. Tap the title to choose another song by starting key. Toggle **Lyrics** off for chords alone and the desktop search index. Chord-only links use `verse=0`. Read left to right, one bar per box. A dashed line divides a bar into two equal parts. Repeat the chart for subsequent verses.

Use **−** and **+** to move a semitone or choose a key directly. Fullscreen gives the chart more space. A square marks where to repeat from. A circle means to let the chord ring until the next change.

The Roman numeral below each chord shows its scale degree relative to the song’s key. Uppercase indicates major, lowercase indicates minor, and 7 marks a seventh chord. Degrees use the major scale as a reference, so G in E minor is ♭III, and D7 in C is II7. Changing keys leaves the numerals in place.

For a shared screen, enter fullscreen. On a laptop or TV, each verse and its refrain fill the display with large words beside four bars of chords per row. On phones the words sit below the chords. Use **←** and **→** or the verse buttons to turn verses. The URL keeps the key and verse, as in [Silent Night in D, verse 2](/projects/guitar/xmas?song=silent-night&key=D&verse=2).

For TV casting, zoom out until the browser has at least 1680 × 900 CSS pixels available, or use **All verses** on a laptop. The grid shows every verse and one shared chorus beside the guitar chart. The arrows highlight the current verse. Zooming back through the threshold restores that verse.

The [carol lyrics](lib/xmas-lyrics.ts) use traditional words and singalong adaptations. For **Rockin’ Around the Christmas Tree**, open the [Apple Music lyrics](https://music.apple.com/us/song/1442732095) or paste your own copy. Use **All pages** to see the complete text together, or turn pages of up to 12 lines with the arrows. Pasted words stay in this browser and are excluded from shared links.

The opening chart transcribes the two supplied whiteboards for **Rockin’ Around the Christmas Tree** through the bridge. The other charts in [lib/xmas.ts](lib/xmas.ts) simplify the following public-domain scores for guitar. Starting keys, chord changes and bar groupings are adapted for group singing.

| Song | Score edition |
| --- | --- |
| Jingle Bells | James Pierpont, [The One Horse Open Sleigh](https://www.loc.gov/item/2023812429/), 1857 |
| Deck the Halls | John Hullah, [The Song Book](https://www.hymnsandcarolsofchristmas.com/Hymns_and_Carols/Images/Deck_The_Halls-Hullah-p325.jpg), 1884, p. 325 |
| Up on the Housetop | Benjamin Hanby, [Santa Claus](https://www.hymnsandcarolsofchristmas.com/Hymns_and_Carols/Images/Santa_Claus-Chapel_Gems-1866-pp108-109.jpg), Chapel Gems, 1866, pp. 108–109 |
| Angels We Have Heard on High | Charles Hutchins, [Carols Old and Carols New](https://www.hymnsandcarolsofchristmas.com/Hymns_and_Carols/Images/Hutchins/Angels_We_Have_Heard_181.gif), 1916, no. 181 |
| Silent Night | J. Freeman Young, [Carols for Christmas Tide](https://www.hymnsandcarolsofchristmas.com/Hymns_and_Carols/Images/JF_Young/C-Tide-03.jpg), 1859, no. 1 |
| Away in a Manger | James Murray, [Luther’s Cradle Hymn](https://www.hymnsandcarolsofchristmas.com/Hymns_and_Carols/Images/Away_In_Manger-Murray-Royal_Praise-1888-148.jpg), Royal Praise, 1888, no. 148 |
| O Christmas Tree | Thomas Jappe, [Elements of German Grammar](https://www.hymnsandcarolsofchristmas.com/Hymns_and_Carols/NonEnglish/Images/der_tannenbaum-jappe-101.jpg), 1905, p. 101 |
| Hark! The Herald Angels Sing | Palmer and Farmer, [Church Sunday School Hymn-Book](https://www.hymnsandcarolsofchristmas.com/Hymns_and_Carols/Images/Church_SS_Hymn_Book-1892/Hark_The_Herald_38a.jpg), 1892, no. 38 |
| O Little Town of Bethlehem, Joy to the World, O Come, All Ye Faithful | Coffin and Vernon, Hymns of the Kingdom of God, 1910, nos. [46](https://www.hymnsandcarolsofchristmas.com/Hymns_and_Carols/Images/Coffin-Kingdom-1910/hymnsofthekingdo00unknuoft_Page_082.jpg), [37](https://www.hymnsandcarolsofchristmas.com/Hymns_and_Carols/Images/Coffin-Kingdom-1910/hymnsofthekingdo00unknuoft_Page_073.jpg) and [41](https://www.hymnsandcarolsofchristmas.com/Hymns_and_Carols/Images/Coffin-Kingdom-1910/hymnsofthekingdo00unknuoft_Page_077.jpg) |
| The First Noel, What Child Is This?, God Rest Ye Merry, Gentlemen | Bramley and Stainer, [Christmas Carols New and Old](https://imslp.org/wiki/Christmas_Carols_New_and_Old_(Stainer,_John)), 1871, nos. 6, 14 and 1 |
| Good King Wenceslas | Neale and Helmore, [Carols for Christmas-Tide](https://www.hymnsandcarolsofchristmas.com/Hymns_and_Carols/Images/Neale-Christmas-tide/Wenceslas-Neale_Helmore-37.jpg), condensed vocal parts, 1854, p. 37 |
| Jolly Old Saint Nicholas | James Murray, [School Chimes](https://www.hymnsandcarolsofchristmas.com/Hymns_and_Carols/Images/Jolly_Old_St_Nicholas-Murray-S_Chimes-1874-p43.jpg), 1874, p. 43 |
| We Three Kings | John Henry Hopkins Jr., Carols, Hymns and Songs, 1863, pp. [12](https://www.hymnsandcarolsofchristmas.com/Hymns_and_Carols/Images/JH_Hopkins/02_Kings_Of_Orient_01.jpg) and [13](https://www.hymnsandcarolsofchristmas.com/Hymns_and_Carols/Images/JH_Hopkins/02_Kings_Of_Orient_02.jpg) |

### Minor scales in Box Shapes

In **Box Shapes → Pentatonic**, choose **Ordinary pentatonic** or **Minor variants**. Ordinary pentatonic contains the seven diatonic modes. Middle pinch shares one raised-seventh skeleton across the harmonic and melodic minor rows, each with seven modes. **Off** shows the five-note skeleton. Selecting a mode adds both target tones to show all seven notes. An emerald outline identifies modes containing a perfect fifth.

For a plain major or minor pentatonic, select **Ionian** or **Aeolian**, then **Off**. The heading shows the current tonic and scale. In ordinary pentatonic, **m** and **Shift+M** select Aeolian and Ionian on the sounding tonic. **Ctrl+M** and **Ctrl+Shift+M** switch between the relative minor and major centers while keeping the mode selection.

The **Arpeggio colors only (')** display setting keeps the selected mode's arpeggio notes colored and shows other notes and shape overlays in black and white. The fretboard wood, strings, and inlays keep their normal colors. Press apostrophe to toggle the setting; all notes remain visible.

| Scale | Five-note skeleton | Added targets |
| --- | --- | --- |
| Natural minor | 1 ♭3 4 5 ♭7 | 2, ♭6 |
| Harmonic minor | 1 ♭3 4 5 7 | 2, ♭6 |
| Melodic minor | 1 ♭3 4 5 7 | 2, 6 |

In **Relative** practice, the circle of fifths selects the parent minor tonic. Switching modes keeps the parent scale and box geometry fixed. The tonic and degree labels rotate. For example, A melodic minor gives B Dorian ♭2.

In **Parallel** practice, every mode uses the selected tonic. The numeral on each mode shows its degree in its parent scale. Its underline uses the fretboard color of the modal tonic. Uppercase and lowercase indicate major and minor tonic triads, with ° for diminished and + for augmented.

In middle-pinch parallel practice, the five intact shapes transpose to the selected mode’s minor parent. For example, C Phrygian Dominant uses F harmonic minor. Amber rings mark the parent’s raised seventh. A target that would fall below the nut moves to the adjacent lower string at the same pitch, where playable.

Harmonic minor places the ♭6 one fret to the right of the blue stack's 5. Melodic minor places the 6 two frets to the left of the stack's 7 or on the lower string at the nut. Both use note markers without connector lines.

The progression panel suggests chords from the chosen mode's parent scale. The displayed melodic minor is the ascending / jazz form in both directions.

Direct routes: `/projects/guitar/boxes/natural-minor`, `/projects/guitar/boxes/harmonic-minor`, and `/projects/guitar/boxes/melodic-minor`.

Box Shapes links store the selected key, tonal center, parent family, mode, skeleton view, panel visibility, target tones, and visual controls in URL query parameters. For example, `/projects/guitar/boxes/pentatonic?key=A&center=minor&parent=melodic-minor&mode=dorian-flat-2&root-follows-mode=0` opens A Dorian ♭2. The stored key identifies the minor side of the pair.

### Run locally

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) 🚀

## Available Scripts

```bash
npm run dev      # Start development server
npm run build    # Build for production
npm run start    # Start production server
npm test         # Run 188 tests
```

## Tech Stack

- **Next.js 14** - React framework with App Router
- **TypeScript** - Type-safe code
- **Vitest** - Fast unit testing
- **Web Audio API** - Sound playback
- **CSS-in-JS** - Styled components

## Project Structure

```
guitar/
├── app/           # Next.js pages & layouts
├── components/    # React components
├── lib/guitar/    # Core guitar logic
│   ├── triads.ts         # Triad generation
│   ├── core.ts           # Scale practice logic
│   ├── sound.ts          # Web Audio API
│   └── note-colors.ts    # Circle of fifths
└── __tests__/     # Test suite (188 tests)
```

## Testing

All features are comprehensively tested:

```bash
npm test
```

- ✅ 188 tests passing
- 8 test suites covering triads, physics, colors, rendering, sound
- 100% coverage of core guitar logic

## Development

1. Make changes to code
2. Run tests: `npm test`
3. Iterate until all pass
4. Verify visually: `npm run dev`
5. Build: `npm run build`

See [CLAUDE.md](CLAUDE.md) for detailed developer documentation.

## How It Works

### Triad Algorithm

- Generates voicings for 4 string groups (6-5-4, 5-4-3, 4-3-2, 3-2-1)
- Selects 4 positions per group (0-3) using coordinated algorithm
- Adjacent groups share notes where possible
- Validates fret stretch (≤5 frets) and range (0-18)

### Physics Rendering

- Exponential fret spacing: `position = 648 × (1 - 2^(-fret/12))`
- Realistic string gauges (6th string = 4.6x thicker than 1st)
- Equal temperament tuning (A440 standard)

### Circle of Fifths

Each note has a distinct color:
- C (Red) → G (Orange) → D (Yellow) → A (Lime) → E (Green) → B (Cyan)
- F# (Blue) → C# (Indigo) → G# (Violet) → D# (Magenta) → A# (Pink) → F (Rose)

## Contributing

This is a personal learning project, but feel free to explore the code and tests to understand how it works!

## License

MIT
