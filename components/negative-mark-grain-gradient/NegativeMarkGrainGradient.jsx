import React, { useEffect, useRef } from "react";

// A saturated gradient whose colours scatter into each other pixel by pixel,
// like spray paint. Anything you put inside it shows the negative of the
// gradient behind it: draw your shapes, text or images in white and the blend
// inverts whatever colour is underneath.

const BANDS = [
  // [colour key, x, y, rx, ry, rotation in degrees]. x, y are fractions of the
  // card's width and height; rx, ry are fractions of its width. Drawn in order.
  ["cyan", 0.8, 0.7, 0.72, 0.27, 40],
  ["cyan", 0.5, 0.5, 0.26, 0.12, 40],
  ["blue", 0.86, 0.48, 0.4, 0.16, 18],
  ["deep", 1.0, 0.58, 0.3, 0.12, 10],
  ["cyan", 0.98, 0.88, 0.24, 0.12, 30],
  ["red", 0.6, 0.05, 0.46, 0.25, 18],
  ["warm", 1.02, 0.24, 0.32, 0.2, 20],
  ["mist", 0.66, 0.3, 0.12, 0.06, -40],
  ["light", 1.0, 0.0, 0.14, 0.07, 10],
];

const COLORS = {
  base: "#00032B",
  red: "#E21C0C",
  warm: "#F0922E",
  light: "#FFFFFF",
  mist: "#C9BBBF",
  cyan: "#52C4EA",
  blue: "#3462B3",
  deep: "#14078A",
};

function DefaultMark() {
  return (
    <svg viewBox="0 0 120 100" style={{ position: "absolute", left: "40%", top: "46%", width: "42%" }} aria-hidden="true">
      <path d="M14 92V10h20l26 38 26-38h20v82H86V44L60 80 34 44v48Z" fill="#fff" />
    </svg>
  );
}

export default function NegativeMarkGrainGradient({
  colors,
  scatter = 0.07,
  grain = 2,
  children,
  className,
  style,
}) {
  const cardRef = useRef(null);
  const canvasRef = useRef(null);
  const c = { ...COLORS, ...colors };
  const key = JSON.stringify(c);

  useEffect(() => {
    const card = cardRef.current;
    const draw = () => {
      // Work in physical pixels so the grain is crisp on retina screens.
      // `grain` is the cell size in physical pixels.
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.round((card.clientWidth * dpr) / grain);
      const h = Math.round((card.clientHeight * dpr) / grain);
      if (!w || !h) return;

      // 1. A smooth field: soft ellipses on a small canvas, upscaled to the
      //    output grid so the browser's smoothing blends them.
      const small = document.createElement("canvas");
      small.width = 96;
      small.height = Math.round((96 * h) / w);
      const s = small.getContext("2d");
      s.fillStyle = c.base;
      s.fillRect(0, 0, small.width, small.height);
      for (const [k, x, y, rx, ry, rot] of BANDS) {
        s.save();
        s.translate(x * small.width, y * small.height);
        s.rotate((rot * Math.PI) / 180);
        s.scale(rx * small.width, ry * small.width);
        const g = s.createRadialGradient(0, 0, 0, 0, 0, 1);
        g.addColorStop(0, c[k]);
        g.addColorStop(0.5, c[k] + "E6");
        g.addColorStop(1, c[k] + "00");
        s.fillStyle = g;
        s.beginPath();
        s.arc(0, 0, 1, 0, Math.PI * 2);
        s.fill();
        s.restore();
      }
      const field = document.createElement("canvas");
      field.width = w;
      field.height = h;
      const f = field.getContext("2d");
      f.imageSmoothingQuality = "high";
      f.drawImage(small, 0, 0, w, h);
      const src = f.getImageData(0, 0, w, h).data;

      // 2. Scatter: each output pixel mixes the colours of two random nearby
      //    pixels, mostly the first. Flat areas stay clean; where colours
      //    meet, they spray into each other as fine specks, some pure and some
      //    in-between shades, instead of blending smoothly.
      const out = canvasRef.current;
      out.width = w;
      out.height = h;
      const o = out.getContext("2d");
      const img = o.createImageData(w, h);
      const d = img.data;
      const R = scatter * w;
      const pick = (x, y) => {
        // Triangular distance: most samples stay close, a few fly far.
        const a = Math.random() * Math.PI * 2;
        const r = R * (Math.random() + Math.random() - 1);
        const sx = Math.min(w - 1, Math.max(0, Math.round(x + Math.cos(a) * r)));
        const sy = Math.min(h - 1, Math.max(0, Math.round(y + Math.sin(a) * r)));
        return (sy * w + sx) * 4;
      };
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const i = (y * w + x) * 4;
          const j = pick(x, y);
          const k = pick(x, y);
          d[i] = src[j] * 0.7 + src[k] * 0.3;
          d[i + 1] = src[j + 1] * 0.7 + src[k + 1] * 0.3;
          d[i + 2] = src[j + 2] * 0.7 + src[k + 2] * 0.3;
          d[i + 3] = 255;
        }
      }
      o.putImageData(img, 0, 0);
    };
    draw();
    const ro = new ResizeObserver(draw);
    ro.observe(card);
    return () => ro.disconnect();
  }, [key, scatter, grain]);

  const layer = { position: "absolute", inset: 0, width: "100%", height: "100%" };

  return (
    <div
      ref={cardRef}
      className={className}
      style={{ position: "relative", overflow: "hidden", isolation: "isolate", aspectRatio: "1 / 1", background: c.base, ...style }}
    >
      <canvas ref={canvasRef} aria-hidden="true" style={{ ...layer, imageRendering: "pixelated" }} />
      {/* Everything in here is inverted against the gradient. Draw it white. */}
      <div style={{ ...layer, mixBlendMode: "difference", color: "#fff" }}>{children || <DefaultMark />}</div>
    </div>
  );
}
