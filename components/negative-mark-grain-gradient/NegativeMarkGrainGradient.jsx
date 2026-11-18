import React, { useEffect, useLayoutEffect, useRef, useState } from "react";

// A card filled with a heavily blurred, grainy gradient of soft colour bands.
// Whatever sits on top (a mark, a word, an uploaded image, or the cursor) has
// no colour of its own: it shows the photographic negative of the gradient
// beneath it. Grain is laid over everything last, overlay included, so the
// inverted shape reads as printed into the card rather than stuck on it.

// Each band is a soft rotated ellipse. x, y are fractions of the card's width
// and height; rx, ry are fractions of its width; rot is in degrees; role picks
// a colour from `colors`, or set `color` directly.
export const DEFAULT_BANDS = [
  { role: "light", x: 0.9, y: 0.18, rx: 0.62, ry: 0.36, rot: -35 },
  { role: "base", x: 0.18, y: 0.1, rx: 0.46, ry: 0.17, rot: 10 },
  { color: "#77706E", x: 0.3, y: 0.08, rx: 0.16, ry: 0.035, rot: 14 },
  { role: "light", x: 0.0, y: 0.62, rx: 0.2, ry: 0.09, rot: -20 },
  { role: "hot", x: 0.16, y: 0.42, rx: 0.48, ry: 0.15, rot: 10 },
  { role: "warm", x: 0.66, y: 0.54, rx: 0.5, ry: 0.12, rot: -18 },
  { role: "glow", x: 0.84, y: 0.4, rx: 0.32, ry: 0.1, rot: -32 },
  { role: "base", x: 0.5, y: 0.47, rx: 0.32, ry: 0.035, rot: -30 },
  { role: "deep", x: 0.86, y: 1.0, rx: 0.5, ry: 0.14, rot: -5 },
];

export const PALETTES = {
  ember: { base: "#1A1A1A", light: "#ECE8E6", hot: "#E34818", warm: "#F08F2A", glow: "#F2B27A", deep: "#973F35" },
  tide: { base: "#0E1620", light: "#E6ECEF", hot: "#1F6FD1", warm: "#3FB8C9", glow: "#9AD9DE", deep: "#2B3F7A" },
  orchard: { base: "#161A12", light: "#F1EEE2", hot: "#C23B6B", warm: "#E7B53A", glow: "#F3D98A", deep: "#5E2A4A" },
};

const CORNERS = {
  "bottom-left": (r) => `0 0 0 ${r}`,
  "bottom-right": (r) => `0 0 ${r} 0`,
  "top-left": (r) => `${r} 0 0 0`,
  "top-right": (r) => `0 ${r} 0 0`,
  all: (r) => r,
  none: () => "0",
};

const hexToRgb = (hex) => {
  const h = hex.replace("#", "");
  const n = parseInt(h.length === 3 ? h.split("").map((c) => c + c).join("") : h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

// The default mark: a chunky geometric M. Any white SVG or element works.
function DefaultMark() {
  return (
    <svg viewBox="0 0 120 100" style={{ display: "block", width: "100%", height: "auto" }} aria-hidden="true">
      <path d="M14 92V10h20l26 38 26-38h20v82H86V44L60 80 34 44v48Z" fill="#fff" />
    </svg>
  );
}

// A word, fitted tightly to its own bounding box so `overlaySize` means width.
function TextMark({ text, font, weight }) {
  const ref = useRef(null);
  const [box, setBox] = useState("0 0 100 30");
  useLayoutEffect(() => {
    const fit = () => {
      const b = ref.current && ref.current.getBBox();
      if (b && b.width) setBox(`${b.x} ${b.y} ${b.width} ${b.height}`);
    };
    fit();
    if (document.fonts) document.fonts.ready.then(fit);
  }, [text, font, weight]);
  return (
    <svg viewBox={box} style={{ display: "block", width: "100%", height: "auto", overflow: "visible" }} aria-hidden="true">
      <text ref={ref} x="0" y="0" fill="#fff" style={{ font: `${weight} 100px ${font}`, letterSpacing: "-0.02em" }}>
        {text}
      </text>
    </svg>
  );
}

// Turns any image into a white silhouette. Transparent images use their
// alpha. Opaque ones (a JPG logo, a product shot) are keyed against the
// colour of their corners, so the subject becomes the shape.
function useSilhouette(src, threshold) {
  const [out, setOut] = useState(null);
  useEffect(() => {
    if (!src) return setOut(null);
    let alive = true;
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      const max = 1200;
      const s = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
      const w = Math.max(1, Math.round(img.naturalWidth * s));
      const h = Math.max(1, Math.round(img.naturalHeight * s));
      const c = document.createElement("canvas");
      c.width = w;
      c.height = h;
      const ctx = c.getContext("2d");
      ctx.drawImage(img, 0, 0, w, h);
      let data;
      try {
        data = ctx.getImageData(0, 0, w, h);
      } catch {
        if (alive) setOut({ mask: src }); // cross-origin: fall back to an alpha mask
        return;
      }
      const d = data.data;
      let transparent = 0;
      for (let i = 3; i < d.length; i += 4) if (d[i] < 250) transparent++;
      if (transparent / (w * h) < 0.02) {
        // Opaque: key against the average corner colour.
        const pts = [0, w - 1, (h - 1) * w, h * w - 1];
        const bg = [0, 0, 0];
        for (const p of pts) for (let k = 0; k < 3; k++) bg[k] += d[p * 4 + k] / 4;
        for (let i = 0; i < d.length; i += 4) {
          const dist = Math.hypot(d[i] - bg[0], d[i + 1] - bg[1], d[i + 2] - bg[2]) / 441;
          const a = Math.min(1, Math.max(0, (dist - threshold) / 0.12));
          d[i] = d[i + 1] = d[i + 2] = 255;
          d[i + 3] = Math.round(a * 255);
        }
      } else {
        for (let i = 0; i < d.length; i += 4) d[i] = d[i + 1] = d[i + 2] = 255;
      }
      ctx.putImageData(data, 0, 0);
      if (alive) setOut({ url: c.toDataURL("image/png"), ratio: h / w });
    };
    img.onerror = () => alive && setOut(null);
    img.src = src;
    return () => {
      alive = false;
    };
  }, [src, threshold]);
  return out;
}

export default function NegativeMarkGrainGradient({
  text,
  image,
  imageThreshold = 0.18,
  colors = "ember",
  bands = DEFAULT_BANDS,
  grain = 0.45,
  grainSize = 1.5,
  animateGrain = false,
  drift = 0,
  anchor = [0.3, 0.76],
  overlaySize = 0.45,
  follow = false,
  cursor = 0,
  corner = "bottom-left",
  cornerRadius = 0.1,
  ratio = "17 / 20",
  font = '"Archivo Black", "Arial Black", system-ui, sans-serif',
  fontWeight = 900,
  label = "Megamind Labs",
  className,
  style,
  children,
}) {
  const cardRef = useRef(null);
  const gradRef = useRef(null);
  const grainRef = useRef(null);
  const overlayRef = useRef(null);
  const dotRef = useRef(null);
  const [width, setWidth] = useState(0);
  const silhouette = useSilhouette(image, imageThreshold);
  const palette = typeof colors === "string" ? PALETTES[colors] || PALETTES.ember : { ...PALETTES.ember, ...colors };

  // Card width drives the corner radius and the grain resolution.
  useEffect(() => {
    const ro = new ResizeObserver(([e]) => setWidth(Math.round(e.contentRect.width)));
    ro.observe(cardRef.current);
    return () => ro.disconnect();
  }, []);

  // Gradient: soft ellipses on a small canvas, upscaled and blurred by CSS.
  useEffect(() => {
    const canvas = gradRef.current;
    const card = cardRef.current;
    if (!width) return;
    const aspect = card.clientHeight / card.clientWidth || 1.2;
    const W = 160;
    const H = Math.round(W * aspect);
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d");
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const resolved = bands.map((b) => {
      const [r, g, bl] = hexToRgb(b.color || palette[b.role] || palette.base);
      return { ...b, rgb: `${r},${g},${bl}` };
    });
    const draw = (t) => {
      ctx.fillStyle = palette.base;
      ctx.fillRect(0, 0, W, H);
      resolved.forEach((b, i) => {
        const ph = drift ? (t / (drift * 1000)) * Math.PI * 2 + i * 1.7 : 0;
        const x = (b.x + (drift ? Math.sin(ph) * 0.05 : 0)) * W;
        const y = (b.y + (drift ? Math.cos(ph * 0.8) * 0.04 : 0)) * H;
        const rot = ((b.rot + (drift ? Math.sin(ph * 0.6) * 6 : 0)) * Math.PI) / 180;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(rot);
        ctx.scale(b.rx * W, b.ry * W);
        const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
        g.addColorStop(0, `rgba(${b.rgb},1)`);
        g.addColorStop(0.45, `rgba(${b.rgb},0.85)`);
        g.addColorStop(1, `rgba(${b.rgb},0)`);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, 1, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });
    };
    let raf = 0;
    if (drift && !reduced) {
      const loop = (t) => {
        draw(t);
        raf = requestAnimationFrame(loop);
      };
      raf = requestAnimationFrame(loop);
    } else draw(0);
    return () => cancelAnimationFrame(raf);
  }, [width, bands, drift, JSON.stringify(palette)]);

  // Grain: uniform noise, one canvas pixel per `grainSize` CSS px, drawn at
  // `grain` opacity over everything with hard-light, which darkens light
  // areas and lightens dark ones while keeping hue. Optionally cycles 4 frames at 12fps.
  useEffect(() => {
    const canvas = grainRef.current;
    const card = cardRef.current;
    if (!width) return;
    const W = Math.max(1, Math.round(card.clientWidth / grainSize));
    const H = Math.max(1, Math.round(card.clientHeight / grainSize));
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d");
    const frame = () => {
      const img = ctx.createImageData(W, H);
      const d = img.data;
      for (let i = 0; i < d.length; i += 4) {
        const v = (Math.random() * 256) | 0;
        d[i] = d[i + 1] = d[i + 2] = v;
        d[i + 3] = 255;
      }
      return img;
    };
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!animateGrain || reduced) {
      ctx.putImageData(frame(), 0, 0);
      return;
    }
    const frames = [frame(), frame(), frame(), frame()];
    let n = 0;
    ctx.putImageData(frames[0], 0, 0);
    const id = setInterval(() => ctx.putImageData(frames[++n % 4], 0, 0), 1000 / 12);
    return () => clearInterval(id);
  }, [width, grainSize, animateGrain]);

  // Pointer: move the overlay and/or the inverting dot, 1:1, no easing.
  useEffect(() => {
    if (!follow && !cursor) return;
    const card = cardRef.current;
    const move = (e) => {
      const r = card.getBoundingClientRect();
      const x = e.clientX - r.left;
      const y = e.clientY - r.top;
      if (follow && overlayRef.current) {
        const o = overlayRef.current.style;
        o.transition = "none";
        o.left = `${x}px`;
        o.top = `${y}px`;
      }
      if (cursor && dotRef.current) {
        dotRef.current.style.opacity = "1";
        dotRef.current.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%)`;
      }
    };
    const leave = () => {
      if (follow && overlayRef.current) {
        const o = overlayRef.current.style;
        o.transition = "left .5s cubic-bezier(.2,.8,.2,1), top .5s cubic-bezier(.2,.8,.2,1)";
        o.left = `${anchor[0] * 100}%`;
        o.top = `${anchor[1] * 100}%`;
      }
      if (dotRef.current) dotRef.current.style.opacity = "0";
    };
    card.addEventListener("pointermove", move);
    card.addEventListener("pointerleave", leave);
    return () => {
      card.removeEventListener("pointermove", move);
      card.removeEventListener("pointerleave", leave);
    };
  }, [follow, cursor, anchor[0], anchor[1]]);

  let overlay;
  if (children) overlay = children;
  else if (silhouette && silhouette.url)
    overlay = <img src={silhouette.url} alt="" draggable="false" style={{ display: "block", width: "100%", height: "auto" }} />;
  else if (silhouette && silhouette.mask)
    overlay = (
      <div
        style={{
          background: "#fff",
          aspectRatio: "1",
          WebkitMask: `url("${silhouette.mask}") center / contain no-repeat`,
          mask: `url("${silhouette.mask}") center / contain no-repeat`,
        }}
      />
    );
  else if (text) overlay = <TextMark text={text} font={font} weight={fontWeight} />;
  else overlay = <DefaultMark />;

  const radius = `${Math.round(width * cornerRadius)}px`;
  const fill = { position: "absolute", inset: 0, width: "100%", height: "100%" };

  return (
    <div
      ref={cardRef}
      role="img"
      aria-label={label}
      className={className}
      style={{
        position: "relative",
        overflow: "hidden",
        isolation: "isolate",
        aspectRatio: ratio,
        borderRadius: (CORNERS[corner] || CORNERS["bottom-left"])(radius),
        background: palette.base,
        cursor: cursor ? "none" : undefined,
        touchAction: follow || cursor ? "pan-y" : undefined,
        ...style,
      }}
    >
      <canvas
        ref={gradRef}
        aria-hidden="true"
        style={{ ...fill, inset: "-6%", width: "112%", height: "112%", filter: `blur(${Math.max(4, width * 0.012)}px)` }}
      />
      <div
        ref={overlayRef}
        aria-hidden="true"
        style={{
          position: "absolute",
          left: `${anchor[0] * 100}%`,
          top: `${anchor[1] * 100}%`,
          width: `${overlaySize * 100}%`,
          transform: "translate(-50%, -50%)",
          mixBlendMode: "difference",
          pointerEvents: "none",
          userSelect: "none",
        }}
      >
        {overlay}
      </div>
      {cursor ? (
        <div
          ref={dotRef}
          aria-hidden="true"
          style={{
            position: "absolute",
            left: 0,
            top: 0,
            width: cursor,
            height: cursor,
            borderRadius: "50%",
            background: "#fff",
            mixBlendMode: "difference",
            pointerEvents: "none",
            opacity: 0,
            transition: "opacity .2s",
          }}
        />
      ) : null}
      <canvas
        ref={grainRef}
        aria-hidden="true"
        style={{ ...fill, opacity: grain, mixBlendMode: "hard-light", imageRendering: "pixelated", pointerEvents: "none" }}
      />
    </div>
  );
}
