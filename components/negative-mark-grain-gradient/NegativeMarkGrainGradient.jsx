import React, { useEffect, useRef } from "react";

// A blurred, grainy gradient background. Anything you put inside it shows the
// negative of the gradient behind it: draw your shapes, text or images in
// white and the blend inverts whatever colour is underneath.

const BANDS = [
  // [colour key, x, y, rx, ry, rotation in degrees]. x, y are fractions of the
  // card's width and height; rx, ry are fractions of its width.
  ["light", 0.9, 0.18, 0.62, 0.36, -35],
  ["base", 0.18, 0.1, 0.46, 0.17, 10],
  ["light", 0.0, 0.62, 0.2, 0.09, -20],
  ["hot", 0.16, 0.42, 0.48, 0.15, 10],
  ["warm", 0.66, 0.54, 0.5, 0.12, -18],
  ["glow", 0.84, 0.4, 0.32, 0.1, -32],
  ["base", 0.5, 0.47, 0.32, 0.035, -30],
  ["deep", 0.86, 1.0, 0.5, 0.14, -5],
];

const COLORS = { base: "#1A1A1A", light: "#ECE8E6", hot: "#E34818", warm: "#F08F2A", glow: "#F2B27A", deep: "#973F35" };

function DefaultMark() {
  return (
    <svg viewBox="0 0 120 100" style={{ position: "absolute", left: "8%", bottom: "8%", width: "45%" }} aria-hidden="true">
      <path d="M14 92V10h20l26 38 26-38h20v82H86V44L60 80 34 44v48Z" fill="#fff" />
    </svg>
  );
}

export default function NegativeMarkGrainGradient({
  colors,
  grain = 0.45,
  children,
  className,
  style,
}) {
  const cardRef = useRef(null);
  const gradRef = useRef(null);
  const grainRef = useRef(null);
  const c = { ...COLORS, ...colors };
  const key = JSON.stringify(c);

  useEffect(() => {
    const card = cardRef.current;
    const draw = () => {
      const w = card.clientWidth;
      const h = card.clientHeight;
      if (!w || !h) return;

      // Gradient: soft ellipses on a tiny canvas, upscaled and blurred by CSS.
      const g = gradRef.current;
      g.width = 160;
      g.height = Math.round((160 * h) / w);
      const ctx = g.getContext("2d");
      ctx.fillStyle = c.base;
      ctx.fillRect(0, 0, g.width, g.height);
      for (const [k, x, y, rx, ry, rot] of BANDS) {
        ctx.save();
        ctx.translate(x * g.width, y * g.height);
        ctx.rotate((rot * Math.PI) / 180);
        ctx.scale(rx * g.width, ry * g.width);
        const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
        grad.addColorStop(0, c[k]);
        grad.addColorStop(0.45, c[k] + "D9");
        grad.addColorStop(1, c[k] + "00");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(0, 0, 1, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      g.style.filter = `blur(${Math.max(4, w * 0.012)}px)`;

      // Grain: random grays, one pixel per 1.5 CSS px.
      const n = grainRef.current;
      n.width = Math.round(w / 1.5);
      n.height = Math.round(h / 1.5);
      const nctx = n.getContext("2d");
      const img = nctx.createImageData(n.width, n.height);
      for (let i = 0; i < img.data.length; i += 4) {
        img.data[i] = img.data[i + 1] = img.data[i + 2] = (Math.random() * 256) | 0;
        img.data[i + 3] = 255;
      }
      nctx.putImageData(img, 0, 0);
    };
    draw();
    const ro = new ResizeObserver(draw);
    ro.observe(card);
    return () => ro.disconnect();
  }, [key]);

  const layer = { position: "absolute", inset: 0, width: "100%", height: "100%" };

  return (
    <div
      ref={cardRef}
      className={className}
      style={{ position: "relative", overflow: "hidden", isolation: "isolate", aspectRatio: "17 / 20", background: c.base, ...style }}
    >
      <canvas ref={gradRef} aria-hidden="true" style={{ ...layer, inset: "-6%", width: "112%", height: "112%" }} />
      {/* Everything in here is inverted against the gradient. Draw it white. */}
      <div style={{ ...layer, mixBlendMode: "difference", color: "#fff" }}>{children || <DefaultMark />}</div>
      <canvas
        ref={grainRef}
        aria-hidden="true"
        style={{ ...layer, opacity: grain, mixBlendMode: "hard-light", imageRendering: "pixelated", pointerEvents: "none" }}
      />
    </div>
  );
}
