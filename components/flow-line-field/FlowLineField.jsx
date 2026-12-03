import React, { useEffect, useRef } from "react";

// A background made of hundreds of thin parallel lines that ripple across the
// frame. Each line is displaced by the same smooth noise field, so neighbours
// mostly travel together, but where the field folds they pinch together and
// cross, piling up into bright creases. Two colours only: the field and the
// ink. `detail` sets how many lines there are and how fine the ripples get,
// so high detail packs the lines into a dense, overlapping sheet and low
// detail spreads them out into a few calm, separated strokes.

export const PRESETS = {
  blue: { background: "#0782C3", ink: "#EAF6FC" },
  green: { background: "#2E8D6F", ink: "#EFFF96" },
  chartreuse: { background: "#101814", ink: "#EFFF96" },
  grey: { background: "#EAEEEB", ink: "#101814" },
  sky: { background: "#C7E5F7", ink: "#0782C3" },
};

// ---- 3D simplex noise (after Gustavson), seeded -----------------------------
const G3 = [
  [1, 1, 0], [-1, 1, 0], [1, -1, 0], [-1, -1, 0], [1, 0, 1], [-1, 0, 1],
  [1, 0, -1], [-1, 0, -1], [0, 1, 1], [0, -1, 1], [0, 1, -1], [0, -1, -1],
];

function makeNoise(seed) {
  let s = (seed >>> 0) || 1;
  const rand = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  const p = new Uint8Array(256);
  for (let i = 0; i < 256; i++) p[i] = i;
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [p[i], p[j]] = [p[j], p[i]];
  }
  const perm = new Uint8Array(512);
  const pm12 = new Uint8Array(512);
  for (let i = 0; i < 512; i++) { perm[i] = p[i & 255]; pm12[i] = perm[i] % 12; }
  const F3 = 1 / 3, Gk = 1 / 6;

  return (x, y, z) => {
    const t = (x + y + z) * F3;
    const i = Math.floor(x + t), j = Math.floor(y + t), k = Math.floor(z + t);
    const u = (i + j + k) * Gk;
    const x0 = x - i + u, y0 = y - j + u, z0 = z - k + u;
    let i1, j1, k1, i2, j2, k2;
    if (x0 >= y0) {
      if (y0 >= z0) { i1 = 1; j1 = 0; k1 = 0; i2 = 1; j2 = 1; k2 = 0; }
      else if (x0 >= z0) { i1 = 1; j1 = 0; k1 = 0; i2 = 1; j2 = 0; k2 = 1; }
      else { i1 = 0; j1 = 0; k1 = 1; i2 = 1; j2 = 0; k2 = 1; }
    } else {
      if (y0 < z0) { i1 = 0; j1 = 0; k1 = 1; i2 = 0; j2 = 1; k2 = 1; }
      else if (x0 < z0) { i1 = 0; j1 = 1; k1 = 0; i2 = 0; j2 = 1; k2 = 1; }
      else { i1 = 0; j1 = 1; k1 = 0; i2 = 1; j2 = 1; k2 = 0; }
    }
    const x1 = x0 - i1 + Gk, y1 = y0 - j1 + Gk, z1 = z0 - k1 + Gk;
    const x2 = x0 - i2 + 2 * Gk, y2 = y0 - j2 + 2 * Gk, z2 = z0 - k2 + 2 * Gk;
    const x3 = x0 - 0.5, y3 = y0 - 0.5, z3 = z0 - 0.5;
    const ii = i & 255, jj = j & 255, kk = k & 255;
    let n = 0, tt, g;
    tt = 0.6 - x0 * x0 - y0 * y0 - z0 * z0;
    if (tt > 0) { g = G3[pm12[ii + perm[jj + perm[kk]]]]; tt *= tt; n += tt * tt * (g[0] * x0 + g[1] * y0 + g[2] * z0); }
    tt = 0.6 - x1 * x1 - y1 * y1 - z1 * z1;
    if (tt > 0) { g = G3[pm12[ii + i1 + perm[jj + j1 + perm[kk + k1]]]]; tt *= tt; n += tt * tt * (g[0] * x1 + g[1] * y1 + g[2] * z1); }
    tt = 0.6 - x2 * x2 - y2 * y2 - z2 * z2;
    if (tt > 0) { g = G3[pm12[ii + i2 + perm[jj + j2 + perm[kk + k2]]]]; tt *= tt; n += tt * tt * (g[0] * x2 + g[1] * y2 + g[2] * z2); }
    tt = 0.6 - x3 * x3 - y3 * y3 - z3 * z3;
    if (tt > 0) { g = G3[pm12[ii + 1 + perm[jj + 1 + perm[kk + 1]]]]; tt *= tt; n += tt * tt * (g[0] * x3 + g[1] * y3 + g[2] * z3); }
    return 32 * n; // roughly -1..1
  };
}

const lerp = (a, b, t) => a + (b - a) * t;
const clamp01 = (v) => Math.min(1, Math.max(0, v));

export default function FlowLineField({
  preset = "chartreuse",
  background,
  ink,
  detail = 0.55,
  angle = -8,
  warp = 1,
  strokeWidth = 1,
  seed = 7,
  speed = 0,
  label = "Decorative rippling line texture",
  className,
  style,
  children,
}) {
  const wrapRef = useRef(null);
  const canvasRef = useRef(null);
  const pal = PRESETS[preset] || PRESETS.chartreuse;
  const bg = background || pal.background;
  const fg = ink || pal.ink;

  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    const noise = makeNoise(seed);
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const d = clamp01(detail);

    // Detail drives three things at once: line count, ripple frequency and
    // octave count. Amplitude stays tied to the frame, so packing more lines
    // into the same swell makes them overlap more.
    const lineCount = Math.round(lerp(36, 300, Math.pow(d, 1.15)));
    const octaves = d < 0.25 ? 1 : d < 0.7 ? 2 : 3;
    const freq = lerp(0.75, 1.5, d);

    let W = 0, H = 0, dpr = 1, raf = 0, disposed = false;
    const t0 = performance.now();

    const fbm = (x, y, z) => {
      let sum = 0, amp = 1, f = 1, norm = 0;
      for (let o = 0; o < octaves; o++) {
        sum += amp * noise(x * f, y * f, z + o * 17.3);
        norm += amp; amp *= 0.45; f *= 2.1;
      }
      return sum / norm;
    };

    const draw = (time) => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      // Work in a rotated frame big enough to cover the canvas at any angle.
      const a = (angle * Math.PI) / 180;
      const span = Math.hypot(W, H);
      const L = span * 1.1;               // line length
      const S = span * 1.25;              // stack height
      const gap = S / lineCount;
      const scale = 1 / Math.max(W, H);   // noise units per px, resolution independent
      const A = span * 0.085 * warp;      // broad swell
      const kv = 3.2 * freq;              // ridge field frequency across the lines
      const TAU = 0.3;                    // ridge band half-width, in noise units
      // Squeeze at a typical slope is K * slope / TAU. Pick K so that it hits
      // `pull`; steeper spots fold (>1), shallow ones only gather.
      const pull = warp * lerp(1.05, 1.3, d);
      const K = (pull * TAU) / (1.6 * kv * scale);
      const step = Math.max(3, Math.min(8, 6 - d * 2));
      const z = time * speed * 0.00006;

      ctx.translate(W / 2, H / 2);
      ctx.rotate(a);
      ctx.strokeStyle = fg;
      ctx.lineWidth = strokeWidth;
      ctx.lineJoin = "round";
      ctx.lineCap = "round";
      ctx.beginPath();
      for (let i = 0; i <= lineCount; i++) {
        const v = -S / 2 + i * gap;
        const vn = v * scale;
        for (let u = -L / 2, first = true; u <= L / 2 + step; u += step) {
          const un = u * scale;
          // 1. A broad, smooth swell moves whole bands of lines together.
          const swell = fbm(un * 0.9 * freq, vn * 1.8 * freq, z);
          // 2. Creases sit on the zero contours of a ridge field stretched
          //    along the lines. tanh(r / TAU) squeezes every line inside the
          //    band |r| < TAU toward the contour. Where the field is steep the
          //    squeeze passes 1 and the lines fold over each other, piling
          //    into a thin bright seam with a sparse gap either side.
          const r = noise(un * 0.9 * freq + 21, vn * kv, z + 4.4);
          const mask = clamp01(noise(un * 1.3 + 40, vn * 1.3, z + 2) * 1.8 + 0.5);
          const crease = -K * mask * Math.tanh(r / TAU);
          const y = v + A * swell + crease;
          if (first) { ctx.moveTo(u, y); first = false; } else ctx.lineTo(u, y);
        }
      }
      ctx.stroke();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
    };

    const loop = (now) => {
      if (disposed) return;
      draw(now - t0);
      raf = requestAnimationFrame(loop);
    };

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = wrap.clientWidth;
      H = wrap.clientHeight;
      if (!W || !H) return;
      canvas.width = Math.round(W * dpr);
      canvas.height = Math.round(H * dpr);
      canvas.style.width = W + "px";
      canvas.style.height = H + "px";
      if (!speed || reduced) draw(0);
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);
    if (speed && !reduced) raf = requestAnimationFrame(loop);

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, [bg, fg, detail, angle, warp, strokeWidth, seed, speed]);

  return (
    <div
      ref={wrapRef}
      className={className}
      style={{ position: "relative", overflow: "hidden", background: bg, width: "100%", height: "100%", ...style }}
    >
      <canvas ref={canvasRef} role="img" aria-label={label} style={{ position: "absolute", inset: 0, display: "block" }} />
      {children ? <div style={{ position: "relative" }}>{children}</div> : null}
    </div>
  );
}
