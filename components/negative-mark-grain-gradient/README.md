# negative-mark-grain-gradient

A card filled with a heavily blurred gradient of soft colour bands (black,
red-orange, amber, off-white, rust), covered in coarse film grain and clipped
to one large rounded corner. Whatever sits on top, whether a mark, a word, an
uploaded image or the cursor, has no colour of its own. It shows the
photographic negative of the gradient beneath it: orange turns sky blue and
black turns near-white. The grain is laid over everything last, overlay
included, so the inverted shape looks printed into the card, not stuck on.

React, two `<canvas>` elements and CSS blending. No dependencies. Derived from
a poster reference via the `visual-to-prompt` skill. The gradient, the grain,
the inversion and the one-corner card shape come from that reference. The
reference's monogram and its small trademark badge do not.

## Files

| File | Purpose |
|---|---|
| `NegativeMarkGrainGradient.jsx` | The component. Copy anywhere in a React project. |
| `demo.html` | No-build preview with controls: mark, text, or a dropped or chosen image; follow cursor; cursor dot; drift; palette. |
| `README.md` | This file, including the reusable prompt template. |

## Usage

```jsx
import NegativeMarkGrainGradient from "./NegativeMarkGrainGradient";

// Default: the built-in M mark, bottom-left, ember palette
<NegativeMarkGrainGradient />

// A word
<NegativeMarkGrainGradient text="Megamind" overlaySize={0.6} />

// An uploaded logo or object photo, turned into a silhouette
<NegativeMarkGrainGradient image={url} />

// Your own SVG. Fill it white; the blend does the rest.
<NegativeMarkGrainGradient>
  <svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="40" fill="#fff" /></svg>
</NegativeMarkGrainGradient>

// Cursor treatments
<NegativeMarkGrainGradient follow />          // the overlay tracks the pointer
<NegativeMarkGrainGradient cursor={120} />    // a 120px inverting dot replaces the cursor

// Moving background, cool palette
<NegativeMarkGrainGradient drift={20} animateGrain colors="tide" />
```

The card sizes to its container's width and takes its height from `ratio`.
Next.js App Router: add `"use client"` as the first line.

## Demo

```bash
python3 -m http.server 8793
```

Then open `components/negative-mark-grain-gradient/demo.html`. Drag an image
anywhere onto the page to use it as the overlay.

## Props

| Prop | Type | Default | Notes |
|---|---|---|---|
| `children` | node | | Custom overlay. Draw it in white (`#fff`) for a pure negative; grays give a partial one. Takes priority over `image` and `text` |
| `image` | string | | URL of an image to use as the overlay. Turned into a white silhouette (see How it works) |
| `imageThreshold` | number | `0.18` | How different from the corner colour a pixel must be to count as the subject, for opaque images. Raise it if the background bleeds in |
| `text` | string | | A word or short phrase to use as the overlay. Ignored when `image` or `children` is set |
| `font`, `fontWeight` | string, number | `"Archivo Black", "Arial Black", system-ui, sans-serif`, `900` | For `text` |
| `colors` | string or object | `"ember"` | A preset name (`ember`, `tide`, `orchard`) or an object with any of `base`, `light`, `hot`, `warm`, `glow`, `deep`. Missing keys fall back to `ember` |
| `bands` | array | `DEFAULT_BANDS` | The ellipses that make the gradient: `{ role or color, x, y, rx, ry, rot }`. `x`, `y` are fractions of the card's width and height; `rx`, `ry` are fractions of its width; `rot` is in degrees |
| `grain` | number | `0.45` | Grain strength (the opacity of the noise layer) |
| `grainSize` | number | `1.5` | CSS px per grain |
| `animateGrain` | boolean | `false` | Cycles 4 noise frames at 12fps, like film |
| `drift` | number | `0` | Seconds per drift cycle of the gradient bands. `0` is static |
| `anchor` | `[x, y]` | `[0.3, 0.76]` | Centre of the overlay, as fractions of the card |
| `overlaySize` | number | `0.45` | Overlay width as a fraction of card width |
| `follow` | boolean | `false` | The overlay tracks the pointer 1:1 and eases back to `anchor` when it leaves |
| `cursor` | number | `0` | Diameter in px of an inverting dot that replaces the cursor over the card. `0` is off |
| `corner` | string | `"bottom-left"` | Which corner is rounded: `bottom-left`, `bottom-right`, `top-left`, `top-right`, `all`, `none` |
| `cornerRadius` | number | `0.1` | As a fraction of card width |
| `ratio` | string | `"17 / 20"` | CSS `aspect-ratio` of the card |
| `label` | string | `"Megamind Labs"` | Accessible name (`role="img"`) |
| `className`, `style` | | | Passed to the card `<div>` |

`DEFAULT_BANDS` and `PALETTES` are also exported, so a variant can start from
them.

## How it works

1. **Gradient.** Each band is a rotated ellipse filled with a radial gradient
   that holds its colour to 45% of the radius and fades out by the edge. They
   are drawn on a canvas only 160px wide, which the browser upscales to the
   card, and a CSS blur of about 1.2% of card width removes any trace of
   pixels. The canvas is 12% larger than the card so the blur never shows a
   soft edge. With `drift`, each band's centre and angle move on its own sine
   phase and the small canvas is redrawn every frame, which is cheap.
2. **Negative.** The overlay is white and has `mix-blend-mode: difference`.
   Difference with white is `1 - colour`, an exact inversion of whatever is
   under it. The card has `isolation: isolate`, so the overlay only inverts the
   gradient, never the page behind the card. Holes in the shape show the
   original gradient, as in the reference. The cursor dot is a second white
   difference layer.
3. **Grain, last.** A canvas of uniform random grays, one canvas pixel per
   `grainSize` CSS px with `image-rendering: pixelated`, sits on top of
   everything with `mix-blend-mode: hard-light`. Hard-light multiplies where
   the noise is dark and screens where it is light, so white areas get dark
   specks and black areas get light ones while colours keep their hue. Normal
   alpha blending looked flat and gray by comparison. Because it is the top
   layer, the inverted overlay is grained too.
4. **Image silhouettes.** An image is drawn to an offscreen canvas (at most
   1200px). If more than 2% of it is transparent, the alpha channel is the
   shape. Otherwise the four corners are averaged as the background colour,
   and each pixel's alpha comes from its colour distance to that background,
   with a soft 0.12 ramp above `imageThreshold`. Every pixel is then painted
   white. A cross-origin image that taints the canvas falls back to a CSS alpha
   mask.

## Caveats

- In the reference the card's outer edge is dithered by the grain. Here the
  edge is a clean clip.
- Opaque images work best when the subject sits on a plain, even background.
  A busy photo produces a busy silhouette; cut it out first.
- `drift` redraws the gradient every frame while the card is mounted. It is
  turned off under `prefers-reduced-motion`, as is `animateGrain`.
- The default band layout was matched by eye to the reference at about
  17:20. Very wide or very tall `ratio` values stretch the bands; adjust
  `bands` for those.
- `difference` is not a true inversion of the grain itself, but the grain is
  above the overlay, so it is never inverted.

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
