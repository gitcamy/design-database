// Records each component's demo into docs/previews: <name>.mp4 (a short muted loop) and
// <name>.png (its poster, the loop's first frame).
//
//   node scripts/capture-previews.mjs                 only components missing a preview
//   node scripts/capture-previews.mjs lens-part-cta-reveal flow-line-field
//   node scripts/capture-previews.mjs --all
//   node scripts/capture-previews.mjs --stills <name> writes the poster only, for framing a scene
//
// The page runs on a fake clock that moves one frame at a time, so every frame is drawn in full
// before it is captured. The result is smooth even where WebGL is slow. Scenes are described in
// preview-scenes.mjs. Needs ffmpeg.
import { chromium } from "playwright";
import { createServer } from "node:http";
import { readFile, access, mkdtemp, rm, writeFile, stat, copyFile } from "node:fs/promises";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { join, extname, resolve } from "node:path";
import { cpus, tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import scenes from "./preview-scenes.mjs";

const run = promisify(execFile);
const FPS = 30, OUT_W = 1280, VIDEO_W = 960, MAX_BYTES = 1_000_000;
const root = resolve(fileURLToPath(new URL("..", import.meta.url)));
const args = process.argv.slice(2);
const all = args.includes("--all"), stills = args.includes("--stills");
const only = args.filter((a) => !a.startsWith("--"));
const exists = (p) => access(p).then(() => true, () => false);

const { components } = JSON.parse(await readFile(join(root, "index.json"), "utf8"));
const unknown = only.filter((n) => !components.some((c) => c.name === n));
if (unknown.length) { console.error("Not in index.json:", unknown.join(", ")); process.exit(1); }
const todo = [];
for (const c of components) {
  if (!c.demo?.file) continue;
  const out = join(root, "docs/previews", c.name);
  const missing = !(await exists(out + ".png")) || !(await exists(out + ".mp4"));
  if (only.length ? only.includes(c.name) : all || missing) todo.push({ c, out });
}
if (!todo.length) { console.log("All previews present."); process.exit(0); }

const types = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".jsx": "text/javascript",
  ".tsx": "text/javascript", ".ts": "text/javascript", ".css": "text/css", ".json": "application/json",
  ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".mp4": "video/mp4", ".webm": "video/webm" };
const server = createServer(async (req, res) => {
  try {
    const p = join(root, decodeURIComponent(new URL(req.url, "http://x").pathname));
    if (!p.startsWith(root)) throw 0;
    const body = await readFile(p);
    res.writeHead(200, { "content-type": types[extname(p)] || "application/octet-stream" });
    res.end(body);
  } catch { res.writeHead(404); res.end(); }
}).listen(0);
const base = `http://localhost:${server.address().port}/`;

// CSS animations and <video> ignore the fake clock, so move them by hand.
const stepNative = (ms) => {
  for (const a of document.getAnimations()) {
    const end = a.effect?.getComputedTiming().endTime ?? 0;
    if (a.playState !== "paused") a.pause();
    const t = Number(a.currentTime || 0) + ms;
    if (t >= end) a.finish(); else a.currentTime = t;
  }
  return Promise.all([...document.querySelectorAll("video")].map((v) => {
    if (v.readyState < 2 || !v.duration) return;
    v.pause();
    return new Promise((r) => {
      v.addEventListener("seeked", r, { once: true });
      setTimeout(r, 0);
      v.currentTime = (v.currentTime + ms / 1000) % v.duration;
    });
  }));
};

async function capture(browser, { c, out }) {
  const scene = { view: [1280, 800], seconds: 5, loop: "crossfade", start: 0.3, ...scenes[c.name] };
  const [w, h] = scene.view;
  const total = Math.round(scene.seconds * FPS);
  const fade = scene.loop === "crossfade" ? Math.round((scene.fade ?? 0.5) * FPS) : 0;
  const count = scene.record ? Math.round(scene.record * FPS) : scene.loop === "pingpong" ? Math.round(total / 2) + 1 : total + fade;
  const dir = await mkdtemp(join(tmpdir(), "preview-"));
  const context = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: OUT_W / w, reducedMotion: "no-preference" });
  const page = await context.newPage();
  try {
    await page.clock.install();
    // ui=0 hides the shared controls panel, so previews show the component alone.
    await page.goto(base + `${c.path}/${c.demo.file}?ui=0${(scene.query || "").replace("?", "&")}`, { waitUntil: "networkidle", timeout: 60000 });
    if (scene.css) await page.addStyleTag({ content: scene.css });
    // Demos transpile in the browser, so wait for the component itself to appear.
    await page.waitForSelector("#root > *, #cta > *, #app > *, #nav > *, #corridor > *, canvas", { state: "attached", timeout: 30000 });
    await page.evaluate(() => document.fonts.ready.then(() => 1));
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(400);
    await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now()) + 1000));

    const s = { page, w, h, p: 0 };
    let clock = 0;
    const step = async (i) => {
      const next = Math.round((i * 1000) / FPS), ms = next - clock;
      clock = next;
      await page.clock.runFor(ms);
      await page.evaluate(stepNative, ms);
    };
    const shot = (type) => page.screenshot(type === "png" ? { type } : { type, quality: 96 });

    if (scene.setup) await scene.setup(s);
    const warm = Math.round((scene.warmup || 0) * FPS);
    for (let i = 0; i < warm; i++) {
      // Warm up along the end of the path, so the pointer arrives where recording starts.
      s.p = (((i - warm) / total) % 1 + 1) % 1;
      if (scene.frame) await scene.frame(s);
      await step(i + 1);
    }

    // Each finished frame is one recorded frame, or two blended for a crossfade.
    const order = Array.from({ length: total }, (_, i) => {
      if (scene.loop !== "pingpong") return i;
      return Math.round(((1 - Math.cos((i / total) * Math.PI * 2)) / 2) * (count - 1));
    });
    const first = Math.round(scene.start * total) % total;
    const posterAt = scene.loop === "crossfade" ? Math.max(first, fade) : order[first];
    for (let i = 0; i < count; i++) {
      s.p = i / (scene.loop === "pingpong" ? count - 1 : total);
      if (scene.frame) await scene.frame(s);
      await step(warm + i + 1);
      if (i === posterAt) await writeFile(out + ".png", await shot("png"));
      if (stills) { if (i === posterAt) return console.log("still", c.name); continue; }
      await writeFile(join(dir, `f${i}.jpg`), await shot("jpeg"));
    }
    for (let i = 0; i < fade; i++) {
      const a = (i / fade).toFixed(3);
      await run("ffmpeg", ["-v", "error", "-y", "-i", join(dir, `f${total + i}.jpg`), "-i", join(dir, `f${i}.jpg`),
        "-filter_complex", `[0][1]blend=all_expr='A*(1-${a})+B*${a}'`, "-q:v", "2", join(dir, `x${i}.jpg`)]);
    }
    const start = scene.loop === "crossfade" ? posterAt : first;
    await Promise.all(Array.from({ length: total }, (_, i) => order[(i + start) % total])
      .map((n, i) => copyFile(join(dir, `${scene.loop === "crossfade" && n < fade ? "x" : "f"}${n}.jpg`), join(dir, `out${i}.jpg`))));
    // Step the quality down until the file is under the size limit.
    let size = Infinity, crf = 23;
    for (; ; crf += 3) {
      await run("ffmpeg", ["-v", "error", "-y", "-framerate", String(FPS), "-i", join(dir, "out%d.jpg"),
        "-vf", `scale=${VIDEO_W}:-2:flags=lanczos,format=yuv420p`, "-an", "-c:v", "libx264", "-preset", "slow",
        "-crf", String(crf), "-movflags", "+faststart", out + ".mp4"]);
      size = (await stat(out + ".mp4")).size;
      if (size < MAX_BYTES || crf >= 38) break;
    }
    console.log(`recorded ${c.name} ${(size / 1000).toFixed(0)}KB crf ${crf}${size >= MAX_BYTES ? "  OVER 1MB" : ""}`);
  } finally {
    await context.close();
    await rm(dir, { recursive: true, force: true });
  }
}

const gpu = process.platform === "darwin" ? ["--use-angle=metal"] : ["--use-gl=swiftshader", "--enable-unsafe-swiftshader"];
// Playwright's own Chromium can't decode MP4, so demos with video need real Chrome.
const options = { args: ["--ignore-gpu-blocklist", ...gpu] };
const launch = () => chromium.launch({ ...options, channel: "chrome" }).catch(() => chromium.launch(options));
let failed = 0;
const queue = [...todo];
const workers = Math.min(queue.length, Math.max(1, Math.min(6, Math.floor(cpus().length / 2))));
await Promise.all(Array.from({ length: workers }, async () => {
  // One browser each, so workers don't share a renderer.
  const browser = await launch();
  for (let job; (job = queue.shift()); ) {
    try { await capture(browser, job); }
    catch (e) { failed++; console.error("failed", job.c.name, e.message.split("\n")[0]); }
  }
  await browser.close();
}));
server.close();
process.exit(failed ? 1 : 0);
