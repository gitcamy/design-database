# negative-mark-grain-gradient

A saturated gradient (navy, red, orange, cyan, indigo) whose colours scatter
into each other pixel by pixel, like spray paint. Anything you put on top of it
shows the negative of the gradient behind it: over cyan it turns rust, over red
it turns cyan, over navy it turns cream. Put a logo, a word, a shape or a cursor-following circle inside
it, drawn in white, and the blend does the rest.

React and one `<canvas>`, no dependencies. Derived from two references via
the `visual-to-prompt` skill: a poster for the inversion, and a gradient image
for the scattered-pixel colour field. The reference's monogram and its
small trademark badge were not carried over.

## Files

| File | Purpose |
|---|---|
| `NegativeMarkGrainGradient.jsx` | The component. Copy anywhere in a React project. |
| `demo.html` | No-build preview: built-in mark, typed text, or a circle that follows the cursor. |
| `README.md` | This file, including the reusable prompt template. |

## Usage

```jsx
import NegativeMarkGrainGradient from "./NegativeMarkGrainGradient";

// The built-in M mark
<NegativeMarkGrainGradient />

// Anything else: position it yourself, draw it white
<NegativeMarkGrainGradient style={{ borderRadius: "0 0 0 56px" }}>
  <img src="/logo-white.png" style={{ position: "absolute", left: "8%", bottom: "8%", width: "45%" }} />
</NegativeMarkGrainGradient>
```

Children sit in a layer that covers the whole card, so position them with
`position: absolute`. The layer's `color` is white, so text inherits it. For
a cursor effect, render a white circle at the pointer position, as the demo
does. Next.js App Router: add `"use client"` as the first line.

## Demo

```bash
python3 -m http.server 8793
```

Then open `components/negative-mark-grain-gradient/demo.html`.

## Props

| Prop | Type | Default | Notes |
|---|---|---|---|
| `children` | node | the M mark | What gets inverted. Draw it in white for a full negative; grays give a partial one |
| `colors` | object | see below | Any of `base`, `red`, `warm`, `light`, `mist`, `cyan`, `blue`, `deep`, as 6-digit hex. Defaults `#00032B`, `#E21C0C`, `#F0922E`, `#FFFFFF`, `#C9BBBF`, `#52C4EA`, `#3462B3`, `#14078A` |
| `scatter` | number | `0.07` | How far pixels scatter, as a fraction of card width. `0` is a smooth gradient; `0.15` is very sprayed |
| `grain` | number | `2` | Grain cell size in physical screen pixels (1 CSS px on a retina screen). Raise it for a coarser grain |
| `className`, `style` | | | Passed to the card. It is square by default; override `aspectRatio`, add a `borderRadius`, and so on |

## How it works

1. **Smooth field.** Nine soft rotated ellipses, each a radial gradient, are
   drawn on a 96px canvas over the navy base, then upscaled with smoothing to
   the output grid: the card's size in physical pixels (up to 2x) divided by
   `grain`, so the grain stays crisp on retina screens.
2. **Scatter.** Each output pixel mixes the colours of two random nearby
   pixels in that field (70/30), so specks come out both pure and in-between
   shades. Each sample is taken at a random angle and a distance from a triangular
   distribution up to `scatter` × width. Flat areas copy their own colour and
   stay clean. Where two colours meet, pixels of each land in the other, so the
   edge sprays apart instead of blending, and stray pixels fly furthest at the
   dark edge. The canvas is shown with `image-rendering: pixelated`.
3. **Negative.** The children's layer has `mix-blend-mode: difference`.
   Difference with white is `1 - colour`, an exact inversion of what is
   underneath, scattered pixels included. The card has `isolation: isolate`, so
   only the gradient is inverted, never the page behind the card.

The canvas is redrawn only when the card is resized, so the scatter pattern is
random per mount and per resize.

## Reusable prompt template

```
Create a [WHAT, default: brand card / hero panel / poster] with a negative-overlay grain gradient treatment.

SUBJECT
A card on a flat page. The card holds a vivid abstract gradient field. On top of it sits [OVERLAY, default: the wordmark or monogram for "[BRAND, default: Megamind Labs]"; alternatives: an uploaded image used as a silhouette, a described object such as "[OBJECT, default: a smooth pebble]", or the user's cursor].
The overlay has no colour of its own. It is only a shape.

TECHNIQUE
Gradient: 6 to 9 soft colour blobs over a dark base, sweeping diagonally, big enough to cross the overlay so it passes over several colours. The left third stays dark.
Scatter: no blur and no gray noise. Each pixel (about [GRAIN, default 1 CSS px, at screen resolution]) mixes the colours of two random nearby points (70/30) up to [SCATTER, default 7% of width] away. Flat areas stay clean and saturated; where colours meet they spray into each other as single hard pixels, like airbrush overspray.
Negative: the overlay shows the exact inverse of the pixels beneath it (in code, a white fill with mix-blend-mode: difference, or 1 - rgb in a shader). Dark under it turns light, orange turns blue, red turns cyan. Counters and holes in the shape show the original gradient.

PALETTE
Page: [BG HEX, default #F0F0F0].
Gradient: [GRADIENT, default #00032B navy base, #E21C0C red, #F0922E orange, #FFFFFF white corner, #52C4EA cyan, #3462B3 blue, #14078A indigo].
The overlay colour is never chosen. It is always derived by inversion. No glow, no shadow, no stroke, no vignette, no colour tint on the overlay.

INTERACTION
Trigger: [MODE, default static; options: static | cursor | drift].
static: overlay fixed at [POSITION, default bottom-left, 3% inset], size [SIZE, default 45% of card width].
cursor: the overlay (or a [CURSOR SIZE, default 120px] circle) follows the pointer 1:1 with no easing and inverts whatever it passes over. Hide the system cursor over the card.
drift: gradient bands translate and rotate slowly ([DRIFT, default one cycle per 20s]) under a fixed overlay, so its inverted colours shift.
FIXED: the scatter, the inversion rule, card shape.

FRAMING
Card with one rounded corner [CORNER, default bottom-left, radius 10% of card width], other corners square and bleeding off the frame. Aspect [RATIO, default 1:1]. No UI chrome, no sound. Vivid, analog, airbrushed.

OUTPUT
[Pick one and delete the other:]
A) Video: [DURATION, default 6s] loop, gradient drifting slowly, overlay fixed, scatter re-rolled every few frames.
B) Code: a React component. Draw soft radial blobs to a small canvas, upscale to a grid of card size / pixel, then build the final canvas at device resolution by mixing, for each pixel, the colours of two random nearby pixels. Put children in a layer with mix-blend-mode: difference so white content inverts the gradient. Props: children, colors, scatter, grain.
```

To keep the effect, leave TECHNIQUE as it is. The inversion rule and the
per-pixel scatter are what make it work. The gradient colours are safe to
change, and the overlay's colours follow automatically, so a cool palette
gives a warm negative. Delete the OUTPUT option you are not using.
