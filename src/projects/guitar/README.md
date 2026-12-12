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

### Minor scales in Box Shapes

In **Box Shapes → Pentatonic (5)**, choose a parent scale family, then one of its seven modes. **Diatonic** contains the familiar modes, including Aeolian for natural minor. **Harmonic Minor** and **Melodic Minor** share the raised-seventh skeleton and each offer seven modes. Their **Off** choice shows the five-note parent skeleton. Selecting a mode adds both target tones to show all seven notes.

The **Arpeggio colors only (')** display setting keeps the selected mode's arpeggio notes colored and shows other notes and shape overlays in black and white. The fretboard wood, strings, and inlays keep their normal colors. Press apostrophe to toggle the setting; all notes remain visible.

| Scale | Five-note skeleton | Added targets |
| --- | --- | --- |
| Natural minor | 1 ♭3 4 5 ♭7 | 2, ♭6 |
| Harmonic minor | 1 ♭3 4 5 7 | 2, ♭6 |
| Melodic minor | 1 ♭3 4 5 7 | 2, 6 |

With **Root follows mode** on, the circle of fifths selects the parent minor tonic. Switching modes keeps the parent scale and box geometry fixed. The tonic and degree labels rotate. For example, A melodic minor gives B Dorian ♭2.

With **Root follows mode** off, switching modes keeps a relative minor/major pair. A major tonic triad selects the major key. Minor, diminished and augmented triads select the minor key. For E minor / G major, Phrygian Dominant, Lydian ♯2, Lydian Dominant and Mixolydian ♭6 use G. The other ten modes use E. The fretboard, arpeggio colors and practice chords use the parent scale that supplies the selected mode. For example, A Dorian ♭2 uses G melodic minor.

In parallel mode practice, each position starts from the selected minor key’s box. The skeleton and targets shift locally to fit the mode. A note that would fall below the nut is skipped, and any missing scale tone is added at the nearest playable fret for that box. Amber rings mark raised sevenths that stay in place. The raised-seventh skeleton is a teaching extension of minor pentatonic.

Harmonic minor places the ♭6 one fret to the right of the blue stack's 5. Melodic minor places the 6 two frets to the left of the stack's 7 where that fret exists. Both use note markers without connector lines.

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
