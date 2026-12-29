// What each preview shows. One scene per component, keyed by its name in index.json.
//
//   view     viewport [width, height], always 16:10. Smaller means the component looks larger.
//   query    added to the demo URL
//   css      hides demo controls and frames the effect
//   seconds  length of the finished loop
//   loop     "closed"    the scene ends where it began, so frames play as recorded
//            "pingpong"  record one way, play it there and back with easing at both ends
//            "crossfade" fade the end into the start
//   start    where in the loop the video begins, 0 to 1. This frame is also the poster.
//   setup    runs once, after the demo has loaded
//   warmup   seconds to run before recording, for springs that need to settle
//   frame    runs before every frame with p (0 to 1 through the recording)

const TAU = Math.PI * 2;
const hideBar = ".bar, .note, .panel, .controls { display: none !important; }";
const fill = (sel) => `html, body { height: 100%; } ${sel} { min-height: 100vh; display: grid; align-content: center; }`;
const scrollTo = (page, y) => page.evaluate((y) => window.scrollTo({ top: y, behavior: "instant" }), y);
// Move the pointer around an ellipse. cx, cy, rx, ry are fractions of the viewport.
const orbit = (cx, cy, rx, ry, turnsX = 1, turnsY = 1) => async ({ page, p, w, h }) =>
  page.mouse.move((cx + rx * Math.cos(TAU * p * turnsX)) * w, (cy + ry * Math.sin(TAU * p * turnsY)) * h);

export default {
  "ascii-interactive-logo": {
    view: [960, 600], query: "?r=90", seconds: 5, loop: "closed", start: 0.2, warmup: 0.2,
    css: `main { display: none; } ${fill("body")}`,
    frame: orbit(0.5, 0.5, 0.42, 0.06, 1, 2),
  },
  "marquee-along-svg-path": {
    // Four copies of 13 photos at 4% a second: the picture repeats exactly every 6.25 seconds.
    view: [1280, 800], seconds: 6.25, loop: "closed", start: 0, warmup: 0.5,
    css: "h2 { display: none; } #root > div { overflow: hidden !important; } #root > div > div { top: 4% !important; height: 92% !important; }",
  },
  "mosaic-hero-open": {
    view: [1280, 800], seconds: 5, loop: "crossfade", start: 0.88, css: hideBar,
    setup: async ({ page }) => page.evaluate(() => document.getElementById("replay").click()),
  },
  "before-after-drag-reveal": {
    view: [1040, 650], seconds: 5, loop: "closed", start: 0.05,
    css: `.sub, .readout { display: none; } ${fill("body")}`,
    setup: async (s) => {
      const box = await s.page.evaluate(() => {
        const r = document.querySelector("#root > *").getBoundingClientRect();
        return { x: r.left, y: r.top, w: r.width, h: r.height };
      });
      s.box = box;
      await s.page.mouse.move(box.x + box.w * 0.5, box.y + box.h * 0.5);
      await s.page.mouse.down();
    },
    frame: async ({ page, p, box }) =>
      page.mouse.move(box.x + box.w * (0.5 + 0.33 * Math.sin(TAU * p)), box.y + box.h * 0.5),
  },
  "transparent-to-solid-nav": {
    view: [1040, 650], seconds: 5, loop: "closed", start: 0, css: hideBar,
    // Hold at the top, scroll down past the hero's headline, hold, come back.
    frame: async ({ page, p }) => {
      const ease = (t) => t * t * (3 - 2 * t);
      const y = p < 0.1 ? 0 : p < 0.4 ? ease((p - 0.1) / 0.3) : p < 0.6 ? 1 : p < 0.9 ? 1 - ease((p - 0.6) / 0.3) : 0;
      await scrollTo(page, y * 300);
    },
  },
  "watermark-cta-form": {
    view: [1120, 700], seconds: 5.5, loop: "crossfade", start: 0.12,
    css: `${hideBar} ${fill("body")} #root { padding: 0 32px !important; } html, body { background: #fff; }`,
    frame: async (s) => {
      const text = "hello@studio.com";
      const n = Math.max(0, Math.min(text.length, Math.floor((s.p - 0.14) / 0.022)));
      s.typed ??= 0;
      if (n > 0 && !s.typed) await s.page.focus("input[type=email]");
      while (s.typed < n) await s.page.keyboard.type(text[s.typed++]);
      if (s.p > 0.6 && !s.sent) { s.sent = true; await s.page.click("button[type=submit], .wcf-btn"); }
    },
  },
  "iridescent-cobalt-3d": {
    view: [1040, 650], seconds: 6, record: 3.4, loop: "pingpong", start: 0.3, warmup: 1, css: hideBar,
  },
  "lens-part-cta-reveal": {
    view: [1200, 750], seconds: 5, loop: "pingpong", start: 0.5, css: hideBar,
    setup: async (s) => { s.top = await s.page.evaluate(() => document.querySelector("#cta > *").getBoundingClientRect().top + scrollY); },
    frame: async ({ page, p, top, h }) => scrollTo(page, top - h * 0.42 * (1 - p)),
  },
  "cast-iron-medallion-tilt": {
    // The idle drift repeats every six seconds, so one pointer orbit in six closes the loop.
    view: [1120, 700], seconds: 6, loop: "closed", start: 0, warmup: 6, css: hideBar,
    frame: orbit(0.5, 0.5, 0.48, 0.45),
  },
  "negative-space-mark-footer": {
    view: [1200, 750], seconds: 5, loop: "pingpong", start: 0.5,
    css: ".page { min-height: 100vh !important; color: transparent !important; } #root > footer { min-height: 100vh; }",
    setup: async (s) => {
      const m = await s.page.evaluate(() => ({ max: document.documentElement.scrollHeight - innerHeight, foot: document.querySelector("#root").offsetHeight }));
      Object.assign(s, m);
    },
    frame: async ({ page, p, max, foot }) => scrollTo(page, max - foot * 0.7 * (1 - p)),
  },
  "infinite-media-corridor": {
    // Eight cards at 0.62 seconds each, so the walls line up where the loop closes.
    view: [1280, 800], seconds: 4.96, loop: "crossfade", fade: 0.6, start: 0.3, warmup: 3,
    css: `${hideBar} h1, .below { display: none; } ${fill("body")}`,
  },
  "embossed-wordmark-light-footer": {
    view: [1280, 800], seconds: 5, loop: "closed", start: 0.35, warmup: 0.3,
    css: ".page { display: none; } #root > footer { min-height: 100vh; } svg.ewlf-mark { width: 56% !important; }",
    frame: orbit(0.3, 0.5, 0.2, 0.3),
  },
  "depth-field-card-drift": {
    view: [1200, 750], seconds: 6, loop: "pingpong", start: 0.08,
    frame: async ({ page, p, h }) => scrollTo(page, p * 0.3 * h * 2),
  },
  "false-color-stipple-illustration": {
    // Sweep the dither control, so flat tones break up into grain and settle again.
    view: [1040, 650], seconds: 5, loop: "pingpong", start: 0.3, css: hideBar,
    frame: async ({ page, p }) => page.evaluate((v) => {
      const el = document.querySelector(".panel input[type=range]");
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(el, v);
      el.dispatchEvent(new Event("input", { bubbles: true }));
    }, (0.01 + p * 0.21).toFixed(2)),
  },
  "ascii-model-hover-cards": {
    // Hover the middle card, then leave so it eases back to rest.
    view: [800, 500], seconds: 5, loop: "crossfade", start: 0.2,
    css: "html, body { overflow: hidden; } main { max-width: none !important; width: 1230px; box-sizing: border-box; padding: 0 !important; position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); } .amhc-title { display: none; }",
    frame: async ({ page, p, w, h }) => page.mouse.move(w * 0.5, p < 0.72 ? h * 0.55 : h - 2),
  },
  "sand-scatter-wordmark": {
    view: [1040, 650], query: "?intro=0", seconds: 5, loop: "closed", start: 0.05, warmup: 5,
    frame: orbit(0.5, 0.44, 0.34, 0.07, 1, 2),
  },
  "negative-mark-grain-gradient": {
    view: [1200, 750], seconds: 5, loop: "closed", start: 0.1, warmup: 0.2,
    css: `${hideBar} html, body { overflow: hidden; } .page { padding: 0 !important; height: 100vh; } .stage { width: 100vw !important; } .card { border-radius: 0 !important; } .dot { width: 240px !important; height: 240px !important; margin: -120px 0 0 -120px !important; }`,
    setup: async ({ page }) => page.evaluate(() => [...document.querySelectorAll(".controls button")].find((b) => b.textContent === "Cursor").click()),
    frame: orbit(0.56, 0.5, 0.28, 0.24),
  },
  "flow-line-field": {
    view: [1120, 700], query: "?ui=0&speed=4", seconds: 6, record: 3, loop: "pingpong", start: 0.2,
  },
};
