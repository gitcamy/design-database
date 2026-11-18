# negative-mark-grain-gradient

A blurred, grainy gradient background. Anything you put on top of it shows the
negative of the gradient behind it: over orange it turns blue, over black it
turns white. Put a logo, a word, a shape or a cursor-following circle inside
it, drawn in white, and the blend does the rest.

React and two `<canvas>` elements, no dependencies. Derived from a poster
reference via the `visual-to-prompt` skill. The reference's monogram and its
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

// The built-in M mark, bottom-left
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
| `colors` | object | see below | Any of `base`, `light`, `hot`, `warm`, `glow`, `deep`, as 6-digit hex. Defaults `#1A1A1A`, `#ECE8E6`, `#E34818`, `#F08F2A`, `#F2B27A`, `#973F35` |
| `grain` | number | `0.45` | Grain strength, 0 to 1 |
| `className`, `style` | | | Passed to the card. It is `17 / 20` by default; override `aspectRatio`, add a `borderRadius`, and so on |

## How it works

1. **Gradient.** Eight soft rotated ellipses, each a radial gradient, are drawn
   on a canvas only 160px wide. The browser upscales it to the card, and a CSS
   blur of about 1.2% of the card width smooths it. The canvas is 12% larger
   than the card so the blur's soft edge is never visible.
2. **Negative.** The children's layer has `mix-blend-mode: difference`.
   Difference with white is `1 - colour`, an exact inversion of what is
   underneath. The card has `isolation: isolate`, so only the gradient is
   inverted, never the page behind the card.
3. **Grain, last.** A canvas of random grays sits on top of everything with
   `mix-blend-mode: hard-light`. That darkens light areas and lightens dark
   ones while keeping colours rich. Because it is on top, the inverted shape
   is grainy too, so it looks printed in rather than stuck on.

The canvases redraw only when the card is resized.

## Reusable prompt template

```
Create a [WHAT, default: brand card / hero panel / poster] with a negative-overlay grain gradient treatment.

SUBJECT
A card on a flat page. The card holds a blurred abstract gradient field. On top of it sits [OVERLAY, default: the wordmark or monogram for "[BRAND, default: Megamind Labs]"; alternatives: an uploaded image used as a silhouette, a described object such as "[OBJECT, default: a smooth pebble]", or the user's cursor].
The overlay has no colour of its own. It is only a shape.

TECHNIQUE
Gradient: 4 to 6 large bands or blobs, blurred so far that no edge stays sharp (blur radius about 15% of card width). Bands sweep diagonally, upper left to lower right, and are big enough to cross the overlay so it passes over several colours.
Negative: the overlay shows the exact inverse of the pixels beneath it (in code, a white fill with mix-blend-mode: difference, or 1 - rgb in a shader). Dark under it turns light, orange turns blue, red turns cyan. Counters and holes in the shape show the original gradient.
Grain: monochrome noise, about 1px, about 30% intensity, applied LAST over the entire card, overlay included. The overlay must be grainy too, or it reads as a sticker.

PALETTE
Page: [BG HEX, default #F0F0F0], no grain.
Gradient stops: [GRADIENT, default #1A1A1A black, #E34818 red-orange, #F08F2A amber, #E9E5E4 off-white, #973F35 rust].
The overlay colour is never chosen. It is always derived by inversion. No glow, no shadow, no stroke, no vignette, no colour tint on the overlay.

INTERACTION
Trigger: [MODE, default static; options: static | cursor | drift].
static: overlay fixed at [POSITION, default bottom-left, 3% inset], size [SIZE, default 45% of card width].
cursor: the overlay (or a [CURSOR SIZE, default 120px] circle) follows the pointer 1:1 with no easing and inverts whatever it passes over. Hide the system cursor over the card.
drift: gradient bands translate and rotate slowly ([DRIFT, default one cycle per 20s]) under a fixed overlay, so its inverted colours shift.
FIXED: grain size and intensity, the inversion rule, card shape.

FRAMING
Card with one rounded corner [CORNER, default bottom-left, radius 10% of card width], other corners square and bleeding off the frame. Aspect [RATIO, default 4:5 page]. No UI chrome, no sound. Analog, warm, editorial.

OUTPUT
[Pick one and delete the other:]
A) Video: [DURATION, default 6s] loop, gradient drifting slowly, overlay fixed, grain flickering per frame.
B) Code: a React component. Stack, from bottom to top: a <canvas> or CSS layer of blurred radial blobs; the overlay as an SVG, an image mask, or a pointer-tracked div filled white with mix-blend-mode: difference; then a full-card noise layer (SVG feTurbulence or a canvas of random pixels) with mix-blend-mode: hard-light. Clip the card with its corner radius. Props: overlay (svg | imageUrl | "cursor"), stops, cornerRadius, cornerPosition, grainAmount, grainSize, mode, overlaySize, overlayPosition.
```

To keep the effect, leave TECHNIQUE as it is. The inversion rule and the
grain-last order are what make it work. The gradient colours are safe to
change, and the overlay's colours follow automatically, so a cool palette
gives a warm negative. Delete the OUTPUT option you are not using.
