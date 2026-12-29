# ascii-interactive-logo

A React footer that renders a wordmark (default: the Megamind Labs logo, as
SVG paths) as a fixed grid of monospaced glyphs on a `<canvas>`. Letterforms
are readable only through character density. The cursor acts as a soft point
light: cells inside `radius` snap to the darkest glyph, cells beyond fade
toward the faint end of the ramp. Nothing moves; only the character in each
cell changes.

## Usage

```jsx
import AsciiInteractiveLogo, { MLWORDMARK } from "./AsciiInteractiveLogo";

<AsciiInteractiveLogo />

<AsciiInteractiveLogo
  shape={MLWORDMARK}
  phrase="Megamind Labs"
  ramp=" .:;i/|+*#"
  radius={40}
  bg="#F2F1EC"
  ink="#6B7A6E"
  cellWidth={5}
  cellHeight={8}
/>
```

To render a different logo, pass a `shape` of the form
`{ width, height, paths: [{ d, evenodd? }] }`, where `width` and `height`
are the SVG viewBox size and each `d` is an SVG path string.

## Demo

`demo.html` inlines the component and loads React and Babel from a CDN.
Serve the folder with any static server and open the page:

```bash
python3 -m http.server 8766
```

Query params `?cw=`, `?ch=` and `?r=` override the cell size and pointer
radius for quick comparison.

## Props

| Prop | Type | Default | Notes |
|---|---|---|---|
| `shape` | object | `MLWORDMARK` | Wordmark to draw: `{ width, height, paths }` |
| `phrase` | string | `"Megamind Labs"` | Accessible label (`aria-label`) |
| `ramp` | string | `" .:;i/|+*#"` | Glyphs, lightest to darkest |
| `radius` | number | `40` | px. Cells inside snap to the darkest glyph |
| `falloff` | number | `radius * 1.5` | px. Distance over which light decays beyond the radius |
| `bg` | string | `"#F2F1EC"` | Background colour |
| `ink` | string | `"#6B7A6E"` | Glyph colour, single colour only |
| `cellWidth` | number | `5` | px |
| `cellHeight` | number | `8` | px |
| `aspect` | number | `3` | Width / height of the footer |
| `margin` | number | `0.08` | Fraction of width kept clear on each side |
| `restLevel` | number | `0.38` | Light level with no pointer (0..1) |
| `minLevel` | number | `0.12` | Light level infinitely far from the pointer (0..1) |
| `className`, `style` | | | Passed to the wrapper `<div>` |

## How it works

1. The wordmark's paths are filled black on white to an offscreen canvas at
   2x, scaled to fit the grid, and the luminance is averaged per cell into a
   density array. Cached until resize or a prop change.
2. Each frame, `index = round(density * (n - 1) + shift)` picks a glyph from
   a pre-rendered atlas. `shift` is the radial light term: positive inside
   the radius (gated by density so halos stay faint and counters do not fill
   in), negative far away so extremities dissolve.
3. Redraws are coalesced to one `requestAnimationFrame` per pointer event,
   with no easing.

## Notes

- Legibility scales with footer width: the wordmark is fitted to the width
  within `margin`. Below roughly 900px it reads as texture.
- `MLWORDMARK` is the exact artwork from `MLWordMark.svg`, not a font
  approximation.

## Reusable prompt

Use this to generate a variant from scratch instead of importing the component.

```
Create a site footer that draws a wordmark out of monospaced characters and lights it with the cursor, using the technique and style below.

SUBJECT
One wordmark, [WORDMARK, default: the Megamind Labs logo as SVG paths], filling the width of a full-bleed footer. Nothing else in the frame: no links, no tagline, no border.

TECHNIQUE
The footer is one canvas holding a fixed grid of glyph cells, [CELL, default 5 x 8px] each. The letters are never drawn as outlines. They are readable only because cells inside them hold denser characters than cells outside.
1. Fill the wordmark's SVG paths in black on white on an offscreen canvas at 2x, scaled to fit the grid with 8% of the width kept clear on each side.
2. Average the luminance inside each cell to get a density from 0 to 1. Cache it. Recompute only on resize or when the wordmark changes.
3. Pick a glyph from the ramp [RAMP, default " .:;i/|+*#"], lightest to darkest: index = round(density x (ramp length - 1) + light).
4. Draw glyphs from a pre-rendered atlas, not with one fillText call per cell.

STYLE
Two flat colours: background [BG, default #F2F1EC] and ink [INK, default #6B7A6E]. Every glyph uses the same ink at full opacity. Tone comes from the choice of character only. No gradient, glow, blur or shadow. Quiet, printed, technical.

MOTION
Trigger: pointer position over the page.
- Within [RADIUS, default 40px] of the pointer, cells inside the letters snap to the darkest glyph.
- Beyond that, the light falls off over 1.5 x the radius until the far ends of the word dissolve into the faintest glyphs.
- Multiply the light by density, so the space around and inside the letters stays empty.
- With no pointer, the whole word rests at an even light level of about 0.38.
CHANGES: which character sits in each cell.
FIXED: cell positions, glyph size, colour, the wordmark's size and place. Nothing slides, eases or fades.

STACK
[STACK, default: one React component and a 2D canvas, no dependencies]. Scale the canvas for device pixel ratio. Redraw at most once per animation frame, and only after a pointer event. Resize with a ResizeObserver.

PROPS
shape ({ width, height, paths }), phrase, ramp, radius, falloff, bg, ink, cellWidth, cellHeight, aspect (default 3), margin (default 0.08), restLevel (default 0.38), minLevel (default 0.12).

ACCESSIBILITY
Give the canvas role="img" and an aria-label with the wordmark's text. Follow touch as well as mouse. Nothing moves on its own, so reduced motion needs no separate version. Below about 900px wide the word turns to texture, so use smaller cells or a stacked wordmark on phones.
```
