# infinite-media-corridor

An endless image and video carousel. Cards leave a dark strip at the vanishing
point, split left and right, and sweep outward past the edges. Each card is
about 1.5× taller than the one before it and turns further from the viewer, so
the two streams read as walls bending toward you. Videos play muted and looped,
and pause while their card is off screen.

React, no dependencies. Derived from a screen recording via the
`visual-to-prompt` skill. Only the carousel mechanic and timing (about 0.62s per
card) come from the reference. The hero copy, brand and imagery do not.

## Usage

```jsx
import InfiniteMediaCorridor from "./InfiniteMediaCorridor";

<InfiniteMediaCorridor
  items={[
    "/media/one.jpg",
    "/media/two.mp4",
    { src: "/media/three.webm", type: "video", poster: "/media/three.jpg" },
    { src: "/media/four.jpg", alt: "Product shot" },
  ]}
/>
```

Next.js App Router: add `"use client"` as the first line. Pass children to
render an overlay layer on top of the carousel (for example a headline).

## Demo

```bash
python3 -m http.server 8779
```

Open `http://localhost:8779/components/infinite-media-corridor/demo.html`.

## Props

Lengths are in design units: pixels at a 1200px wide stage. The scene scales with container width.

| Prop | Type | Default | Notes |
|---|---|---|---|
| `items` | `(string \| {src, type?, poster?, alt?})[]` | `[]` | `.mp4/.webm/.mov/.m4v/.ogv` are detected as video. The list cycles forever, alternating sides |
| `secondsPerCard` | number | `0.62` | Time for the stream to advance one card |
| `direction` | `1 \| -1` | `1` | `-1` runs the stream back into the seam |
| `paused` | boolean | `false` | |
| `pauseOnHover` | boolean | `false` | |
| `stripCards` | number | `2` | Flat cards per side inside the dark strip |
| `cardHeight` | number | `62` | Card height inside the strip |
| `aspect` | number | `1` | Card width / height when facing the viewer |
| `growth` | number | `1.52` | Height multiplier per card past the strip |
| `turn` | number | `0.33` | How fast cards turn away (visible width decays by `exp(-turn·u)`) |
| `minFacing` | number | `0.22` | Floor on that visible-width factor |
| `gap` | number | `0.05` | Gap between cards, as a fraction of card height |
| `seam` | number | `6` | Gap at the centre seam |
| `radius` | number | `0.05` | Corner radius as a fraction of card height |
| `stripColor` | string or null | `"#0B0B0B"` | Null hides the strip |
| `stripPadding` | number | `8` | |
| `horizon` | number | `0.5` | Vertical centre line, fraction of section height |
| `minScaleWidth` | number | `720` | Below this width the scene stops shrinking and the edges crop instead |
| `aspectRatio` | string | `"12 / 5"` | Section aspect ratio |
| `minHeight` | number | `300` | |
| `background` | string | `"transparent"` | |
| `children`, `className`, `style` | | | |

## How it works

- **Not a 3D camera.** One perspective cannot make every step grow by the same
  ratio while cards stay edge to edge. Instead each card has a continuous slot
  position `u`. Height is `cardHeight · growth^u`, visible width is
  `height · aspect · exp(-turn·u)`, and screen x is the running integral of
  visible widths, precomputed into a table.
- Each card's inner and outer edges become a symmetric trapezoid. A
  `matrix3d` homography maps the card element onto it, so the media is
  perspective-correct, and neighbours share an edge by construction.
- Slots loop. A slot's cycle number decides which item it shows, so media
  swaps only when a card re-enters at the seam, where it fades in over 0.6
  slots. Positions are written straight to the DOM every animation frame. React
  re-renders only on a swap.
- Videos play and pause as their card enters and leaves the frame. The loop
  stops while the section is off screen, and when `prefers-reduced-motion` is set.
  Videos stay paused then too.

## Reusable prompt

Use this to generate a variant from scratch instead of importing the component.

```
Create an endless image and video carousel that streams toward the viewer along two curved walls, using the technique and style below.

SUBJECT
A dark rounded strip at the centre of a light section, holding [STRIP CARDS, default 2] small flat thumbnails on each side of a centre seam. Cards leave the strip to the left and right and sweep past both edges of the frame. Media: [ITEMS, default: 24 mixed photos and short muted clips]. Optional overlay content: [HEADLINE, default: none].

TECHNIQUE
Do not use one CSS perspective camera. It cannot make every card grow by the same ratio while neighbours stay edge to edge. Build the walls from arithmetic instead.
- Each card has a continuous slot position u, counted outward from the strip.
- Height = [CARD HEIGHT, default 62px] x 1.52^u, so each card is about 1.5x taller than the one before.
- Visible width = height x aspect x exp(-0.33u), never below 0.22 of full width, so cards turn further away as they come closer.
- Screen x is the running total of visible widths. Precompute it into a lookup table.
- Each card's inner and outer edges form a symmetric trapezoid. Map the card onto it with a matrix3d homography, so the media keeps correct perspective and neighbours share an edge.
- Mirror the same maths for the left wall. Alternate items between the two sides.

STYLE
Section background [BG, default #E5E5E2] with a faint dot grid. Strip [STRIP, default #0B0B0B] with 8px padding. Cards are edge to edge with a gap of 5% of card height and corners of 5% of card height. Media fills each card. No shadows, reflections, tint or captions.

MOTION
Autoplay, constant speed, never stopping: the stream advances one card every [SECONDS PER CARD, default 0.62s].
- A card fades in over the first 0.6 of a slot at the seam, grows and turns as it travels, and leaves past the frame edge.
- When a card leaves, its slot returns to the seam with the next item, so the list repeats forever with no visible reset.
CHANGES: each card's position, size and turn.
FIXED: the strip, the seam, the horizon line, the speed.

STACK
[STACK, default: one React component, no dependencies]. Write transforms straight to the DOM once per animation frame. Re-render only when a slot swaps its media. Stop the loop while the section is off screen, and pause any video whose card is out of frame.

PROPS
items (image or video URLs, or { src, type, poster, alt }), secondsPerCard, direction (1 or -1), paused, pauseOnHover, stripCards, cardHeight, aspect, growth (1.52), turn (0.33), minFacing (0.22), gap, radius, stripColor, horizon, aspectRatio (default 12 / 5), background, children. Below 720px wide, stop shrinking the scene and let the edges crop.

ACCESSIBILITY
Under prefers-reduced-motion, show the full corridor holding still, with videos paused. Provide a visible pause control wherever the page does not already have one. Videos are always muted and inline. Use the alt text given with each item.
```
