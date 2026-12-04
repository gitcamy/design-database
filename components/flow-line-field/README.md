# flow-line-field

A background texture made of hundreds of thin parallel lines that ripple
across the frame like wind over sand or silk. The lines all follow the same
smooth swell, so most of the field reads as calm, evenly spaced strokes. In a
few places the lines pinch together and fold over each other, piling into
thin bright seams with sparse gaps either side. That pinching is what gives
the flat two-colour texture its sense of depth.

Two colours only, the field and the ink. One `detail` control sets the
character: high detail packs many lines into the same swell, so they
compress and overlap into dense, tight creases. Low detail spreads them out
into a few separated, smoother strokes.

React and a single `<canvas>`, no dependencies. Derived from a set of static
background frames via the `visual-to-prompt` skill. The line technique and
the five colourways come from that reference.

## Files

| File | Purpose |
|---|---|
| `FlowLineField.jsx` | The component, plus the exported `PRESETS` colourways. Copy anywhere in a React project. |
| `demo.html` | No-build preview with live controls for colourway, colours, detail, warp, angle, stroke, seed and drift. |
| `README.md` | This file, including the reusable prompt template. |

## Usage

```jsx
import FlowLineField from "./FlowLineField";

// Fill a section; the component takes 100% of its parent's size.
<section style={{ height: "70vh" }}>
  <FlowLineField preset="chartreuse" />
</section>

// Custom colours, denser lines, steeper flow, content on top.
<FlowLineField background="#0B1E3A" ink="#9FD3FF" detail={0.9} angle={-28}>
  <h1>Megamind Labs</h1>
</FlowLineField>
```

Next.js App Router: add `"use client"` as the first line.

## Demo

```bash
python3 -m http.server 8000
```

Then open `http://localhost:8000/components/flow-line-field/demo.html`. Query
params `preset`, `detail`, `angle`, `warp`, `seed` and `speed` set the
starting values, and `?ui=0` hides the panel.

## Props

| Prop | Type | Default | Notes |
|---|---|---|---|
| `preset` | `"blue" \| "green" \| "chartreuse" \| "grey" \| "sky"` | `"chartreuse"` | Colourway from the reference. See the table below |
| `background` | color | from `preset` | Overrides the preset's field colour |
| `ink` | color | from `preset` | Overrides the preset's line colour |
| `detail` | number 0 to 1 | `0.55` | Line count (about 36 at 0, 300 at 1), ripple frequency (0.75x to 1.5x) and octaves (1 to 3). Also raises crease strength slightly, so high detail overlaps more |
| `warp` | number | `1` | Scales both the swell and the crease pull. 0 is flat parallel lines. Above about 1.2 the creases fold into crossing mesh |
| `angle` | degrees | `-8` | Rotates the whole flow. The reference ranges from near-flat to about -28 |
| `strokeWidth` | CSS px | `1` | Line weight. The reference is 2px at 2400px wide, so 1px at typical page widths |
| `seed` | number | `7` | Changes the pattern, nothing else |
| `speed` | number | `0` | 0 is a still texture, as in the reference. 1 is a slow drift. Skipped under `prefers-reduced-motion` |
| `label` | string | `"Decorative rippling line texture"` | Accessible name for the canvas (`role="img"`) |
| `className`, `style` | | | Passed to the wrapper `<div>` |
| `children` | node | | Rendered over the texture |

### Colourways

| `preset` | Background | Ink |
|---|---|---|
| `blue` | `#0782C3` | `#EAF6FC` |
| `green` | `#2E8D6F` | `#EFFF96` |
| `chartreuse` | `#101814` | `#EFFF96` |
| `grey` | `#EAEEEB` | `#101814` |
| `sky` | `#C7E5F7` | `#0782C3` |

All ten hex values were read from the source file, not sampled from pixels.

## How it works

1. **A stack of straight lines in a rotated frame.** The canvas is rotated by
   `angle` around its centre and a stack of evenly spaced horizontal lines is
   drawn, long and tall enough to cover the frame at any angle. Each line is
   one polyline with a point every 4 to 6 px, all in a single path and a
   single `stroke()`.
2. **A broad swell.** Every point is shifted vertically by a 1 to 3 octave
   simplex fBm, sampled at the point's position along the line and the line's
   own base height. Neighbouring lines see almost the same value, so whole
   bands rise and fall together and stay evenly spaced.
3. **Creases from a ridge field.** A second, single-octave noise field is
   stretched along the lines. Each point is also shifted by
   `-K × tanh(r / 0.3)`, where `r` is that field's value. Lines inside the
   band where `r` is near zero are squeezed toward the zero contour. `K` is
   chosen so that the squeeze is about 1.05 to 1.3 at a typical slope of the
   field: lines gather into a seam, and where the field is steep they fold
   past each other. Because the ink is opaque and lines simply overprint, a
   seam with ten lines in it reads as a solid bright stroke, and the band
   either side is left sparse.
4. **A mask.** A third, low-frequency noise fades the crease term out in
   about a third of the frame, so seams start and stop instead of running
   edge to edge.
5. **Detail.** More lines in the same swell means more lines inside every
   crease band, so the seams get brighter and more overlapped. Fewer lines
   means each seam holds two or three strokes and the field reads as
   separated lines. Higher detail also adds noise octaves for finer ripples.

## Caveats

- The source frames are vector art, likely made with a flow-field tool. This
  rebuild is a height-map displacement, not a streamline trace, so lines never
  end mid-frame. The look matches closely, but individual line paths will not.
- A static render at `detail: 1` on a 2560px wide 2x screen is about 300 lines
  by 500 points. That is fine once, but with `speed` above 0 keep `detail`
  under about 0.6 on slow devices.
- The crease constants were tuned by eye against the reference.

## Reusable prompt template

```
Create a [WHAT, default: full-bleed section background] using the technique and style below.

SUBJECT
An abstract texture of many thin parallel lines flowing across the frame, like wind
ripples on sand or folds in silk. No objects, no text, no logo. Optional overlay content:
[CONTENT, default: none]. Draw it entirely as stroked lines. Never use gradients,
shading or fills to suggest the folds.

TECHNIQUE
Start with a stack of straight, evenly spaced horizontal lines covering the frame, then
rotate the whole stack by [ANGLE, default: -8] degrees. Every line has the same weight
([STROKE, default: 1px at 1280px wide, about 0.08% of frame width]), round caps, and is
fully opaque. Displace each line vertically with a smooth simplex noise swell sampled at
its position along the line and its own base height, so neighbouring lines move together
and stay evenly spaced over most of the frame. Add a crease term: a second, smoother noise
field stretched along the lines, and shift each line by -K * tanh(field / 0.3). Lines near
the field's zero contour are squeezed together into a thin seam, and where the field is
steep they fold over each other. Because lines overprint, a seam reads as one bright solid
stroke with a sparse gap on either side. Fade the creases out in about a third of the frame
so seams start and stop. Lines never break, never end mid-frame, and never change width.

DETAIL
[DETAIL, default: 0.55 on a 0 to 1 scale].
High detail: about 300 lines, finer ripples, dense packing, seams that overlap into
tight, bright, crossing creases.
Low detail: about 40 lines, one smooth swell, wide spacing, seams of only two or three
lines. Calm and legible.

PALETTE
Background: [BG HEX, default #101814]
Lines: [INK HEX, default #EFFF96]
Alternative pairs: #0782C3 / #EAF6FC, #2E8D6F / #EFFF96, #EAEEEB / #101814,
#C7E5F7 / #0782C3.
Exactly two colours. Brightness comes only from line density. No glow, no gradient, no
shadow, no opacity variation, no third colour.

MOTION
Trigger: none. The texture is still. [DRIFT, default: off]. If on, the noise field
advances so the ripples slide slowly, about one crease width every 10 seconds. Lines never
wiggle independently.

FRAMING
Aspect ratio [RATIO, default 16:9], full bleed, lines run off every edge, no border, no UI
chrome, no sound. Mood: calm, tactile, technical.

OUTPUT
[Pick one and delete the other:]
A) Image: [SIZE, default 2400x1350], flat vector look, crisp single-weight strokes.
B) Code: a single React component on <canvas>. Build one path of polylines (a point every
   4 to 6 px) in a rotated frame, displace with simplex fBm plus the tanh crease term, and
   stroke once. Redraw on resize. Expose background, ink, detail, warp, angle, strokeWidth,
   seed and speed as props, plus named colourway presets.
```

To keep the effect, leave TECHNIQUE as it is, in particular the tanh crease
and the opaque, overprinting lines. Those are what make the seams read as
folds. Colours, angle, detail and drift are safe to change.
