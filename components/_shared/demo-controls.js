// Shared demo chrome for every component in the gallery. No dependencies, no build step.
//
// Gives each demo the same two pieces:
//   bottom left   a collapsible panel with the component's editable settings
//   bottom right  "Copy prompt" and "Copy source", both carrying the current settings, and
//                 "Export", which records the demo as it is set up to an MP4 or a GIF
//
//   const ui = DemoControls.create({
//     name: "flow-line-field",          // must match the entry in index.json
//     source: "./FlowLineField.jsx",    // file that "Copy source" copies
//     component: "FlowLineField",       // optional: settings are written as JSX props for it
//     controls: [
//       { type: "range",  key: "detail", label: "Detail", min: 0, max: 1, step: 0.01, value: 0.55 },
//       { type: "color",  key: "ink", label: "Ink", value: "#1b1b19" },
//       { type: "text",   key: "brand", label: "Brand", value: "Megamind Labs" },
//       { type: "toggle", key: "glow", label: "Glow", value: true },
//       { type: "select", key: "shape", label: "Shape", options: ["star", "knot"], value: "star" },
//       { type: "image",  key: "src", label: "Photo" },                    // value is an object URL
//       { type: "presets", key: "preset", label: "Palette", value: "lime",
//         options: [{ value: "lime", swatch: ["#D8E23B", "#1b1b19"], set: { background: "#D8E23B" } }] },
//       { type: "button", label: "Replay", onClick: (ui) => {} },
//       { type: "heading", label: "Colours" },
//     ],
//     onChange: (values, key) => render(values),
//   });
//   render(ui.values);
//
// Per control: `prop` renames the key in copied settings, `prop: false` keeps a demo-only
// control out of them, `format` changes the readout of a range.
// A value in the query string overrides a control's default (demo.html?detail=0.8).
// demo.html?ui=0 hides the chrome, for screenshots. DemoControls.current is the demo's own
// instance, so the preview recorder can still change settings: DemoControls.current.set({ detail: 0.8 }).
// Export records the full-viewport canvas when the demo has one, and otherwise asks to capture
// the tab. Force either with `capture: "tab"` or `capture: () => canvasElement`.
(function () {
  const CSS = `
    :host { all: initial; }
    * { box-sizing: border-box; }
    .panel, .copy { position: fixed; bottom: 16px; z-index: 2147483000;
      font: 12px/1.3 ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif; color: #1b1b19; }
    .panel { left: 16px; width: 248px; max-width: calc(100vw - 32px); background: rgba(255,255,255,.94);
      border-radius: 10px; box-shadow: 0 4px 24px rgba(0,0,0,.18), 0 0 0 1px rgba(0,0,0,.06);
      -webkit-backdrop-filter: blur(8px); backdrop-filter: blur(8px); display: flex; flex-direction: column;
      max-height: min(72vh, 560px); }
    .top { display: flex; justify-content: space-between; align-items: center; gap: 8px; padding: 12px 14px;
      font-weight: 600; flex: none; }
    .top span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .top button { border: 0; background: none; cursor: pointer; font: inherit; font-weight: 400; color: #666;
      padding: 2px 0; flex: none; }
    .top button:hover { color: #1b1b19; }
    .body { display: grid; gap: 10px; padding: 0 14px 14px; overflow-y: auto; overscroll-behavior: contain; }
    .panel.closed .body { display: none; }
    .panel.closed { width: auto; }
    .row { display: grid; grid-template-columns: 62px 1fr; align-items: center; gap: 8px; min-width: 0; }
    .row > .name { color: #444; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .range { display: grid; grid-template-columns: 1fr 38px; align-items: center; gap: 6px; min-width: 0; }
    .range output { text-align: right; font-variant-numeric: tabular-nums; color: #666; }
    input[type=range] { width: 100%; min-width: 0; margin: 0; accent-color: #1b1b19; }
    .color { display: flex; align-items: center; gap: 8px; min-width: 0; }
    input[type=color] { width: 28px; height: 22px; border: 0; padding: 0; background: none; cursor: pointer; flex: none; }
    .color code { font: 11px/1 ui-monospace, "SF Mono", Menlo, monospace; color: #666; text-transform: uppercase; }
    input[type=text], select { width: 100%; min-width: 0; font: inherit; color: inherit; padding: 5px 7px;
      border: 1px solid #ccc; border-radius: 6px; background: #fff; }
    .chips, .swatches { display: flex; gap: 6px; flex-wrap: wrap; }
    .chips button, .btn, .file { padding: 5px 9px; border-radius: 6px; border: 1px solid #ccc; background: #fff;
      cursor: pointer; font: inherit; color: inherit; }
    .chips button[aria-pressed=true] { background: #1b1b19; color: #fff; border-color: #1b1b19; }
    .btn:hover, .file:hover, .chips button:hover { border-color: #1b1b19; }
    .sw { width: 30px; height: 30px; border-radius: 6px; cursor: pointer; border: 2px solid transparent; padding: 0;
      position: relative; overflow: hidden; box-shadow: inset 0 0 0 1px rgba(0,0,0,.14); }
    .sw[aria-pressed=true] { border-color: #1b1b19; }
    .sw i { position: absolute; right: 4px; bottom: 4px; width: 10px; height: 10px; border-radius: 50%; }
    .buttons { display: flex; gap: 8px; }
    .buttons .btn { flex: 1; }
    .file { display: flex; align-items: center; gap: 8px; min-width: 0; }
    .file input { display: none; }
    .file img { width: 22px; height: 22px; border-radius: 4px; object-fit: cover; flex: none; }
    .file span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .heading { font-size: 10px; letter-spacing: .08em; text-transform: uppercase; color: #888; margin-top: 4px; }
    .toggle { display: flex; align-items: center; gap: 8px; cursor: pointer; }
    .toggle input { margin: 0; accent-color: #1b1b19; }
    .copy { right: 16px; display: flex; gap: 8px; }
    .copy button { padding: 9px 14px; border-radius: 999px; border: 0; cursor: pointer; font: inherit; font-weight: 600;
      background: rgba(255,255,255,.94); color: #1b1b19; box-shadow: 0 4px 24px rgba(0,0,0,.18), 0 0 0 1px rgba(0,0,0,.06);
      -webkit-backdrop-filter: blur(8px); backdrop-filter: blur(8px); white-space: nowrap; }
    .copy button.primary { background: #1b1b19; color: #fff; }
    .copy button:hover { transform: translateY(-1px); }
    .export { position: relative; display: flex; }
    .menu { position: absolute; right: 0; bottom: calc(100% + 8px); width: 168px; padding: 12px; display: grid; gap: 8px;
      background: rgba(255,255,255,.96); border-radius: 10px; box-shadow: 0 4px 24px rgba(0,0,0,.18), 0 0 0 1px rgba(0,0,0,.06); }
    .menu[hidden] { display: none; }
    .copy .menu button { box-shadow: none; border-radius: 6px; font-weight: 400; padding: 6px 9px; border: 1px solid #ccc; background: #fff; transform: none; }
    .copy .menu .chips button { flex: 1; }
    .copy .menu .chips button[aria-pressed=true] { background: #1b1b19; color: #fff; border-color: #1b1b19; }
    .copy .menu button:hover { border-color: #1b1b19; }
    button:focus-visible, input:focus-visible, select:focus-visible, .file:focus-within { outline: 2px solid #2667E0; outline-offset: 2px; }
    @media (max-width: 560px) {
      .panel { bottom: 64px; max-height: 56vh; }
      .copy { left: 16px; }
      .copy > button, .export, .export > button { flex: 1; }
      .copy > button, .export > button { padding: 9px 8px; }
    }
  `;

  const el = (tag, props, ...kids) => {
    const n = Object.assign(document.createElement(tag), props || {});
    for (const k of kids.flat()) if (k != null && k !== false) n.append(k);
    return n;
  };
  const decimals = (step) => (String(step).split(".")[1] || "").length;

  async function copyText(text) {
    try { await navigator.clipboard.writeText(text); return true; } catch {}
    const ta = el("textarea", { value: text });
    ta.style.cssText = "position:fixed;opacity:0";
    document.body.append(ta); ta.select();
    let ok = false;
    try { ok = document.execCommand("copy"); } catch {}
    ta.remove();
    return ok;
  }

  // ---- Export: record the demo to a video file or an animated GIF -------------------------
  const VIDEO_MIME = (() => {
    if (!window.MediaRecorder) return null;
    return ["video/mp4;codecs=avc1", "video/mp4", "video/webm;codecs=vp9", "video/webm"].find((m) => MediaRecorder.isTypeSupported(m)) || null;
  })();
  const VIDEO_EXT = VIDEO_MIME && VIDEO_MIME.startsWith("video/mp4") ? "mp4" : "webm";

  function lzw(px, minCode) {
    const out = []; let cur = 0, bits = 0;
    const emit = (code, size) => { cur |= code << bits; bits += size; while (bits >= 8) { out.push(cur & 255); cur >>= 8; bits -= 8; } };
    const clear = 1 << minCode, eoi = clear + 1;
    let size = minCode + 1, next = eoi + 1, dict = new Map();
    emit(clear, size);
    let prefix = px[0];
    for (let i = 1; i < px.length; i++) {
      const k = px[i], key = (prefix << 8) | k, hit = dict.get(key);
      if (hit !== undefined) { prefix = hit; continue; }
      emit(prefix, size);
      if (next < 4096) { dict.set(key, next++); if (next > (1 << size) && size < 12) size++; }
      else { emit(clear, size); dict = new Map(); size = minCode + 1; next = eoi + 1; }
      prefix = k;
    }
    emit(prefix, size); emit(eoi, size);
    if (bits > 0) out.push(cur & 255);
    return out;
  }
  // Fixed 3-3-2 palette with ordered dither: no per-frame analysis, good enough for UI motion.
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  function quantize(rgba, w, h) {
    const out = new Uint8Array(w * h);
    const c = (v) => (v < 0 ? 0 : v > 255 ? 255 : v);
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
      const d = (BAYER[(y & 3) * 4 + (x & 3)] / 16 - 0.5), j = i * 4;
      out[i] = (c(rgba[j] + d * 32) >> 5 << 5) | (c(rgba[j + 1] + d * 32) >> 5 << 2) | (c(rgba[j + 2] + d * 64) >> 6);
    }
    return out;
  }
  function encodeGif(frames, w, h, delayCs) {
    const b = [];
    const u16 = (v) => b.push(v & 255, v >> 8);
    b.push(...[..."GIF89a"].map((ch) => ch.charCodeAt(0)));
    u16(w); u16(h); b.push(0xF7, 0, 0);
    for (let i = 0; i < 256; i++) b.push(Math.round((i >> 5) * 255 / 7), Math.round(((i >> 2) & 7) * 255 / 7), Math.round((i & 3) * 255 / 3));
    b.push(0x21, 0xFF, 11, ...[..."NETSCAPE2.0"].map((ch) => ch.charCodeAt(0)), 3, 1, 0, 0, 0);
    const parts = [new Uint8Array(b)];
    for (const f of frames) {
      const head = [0x21, 0xF9, 4, 0, delayCs & 255, delayCs >> 8, 0, 0, 0x2C, 0, 0, 0, 0, w & 255, w >> 8, h & 255, h >> 8, 0, 8];
      const data = lzw(f, 8), blocks = [];
      for (let i = 0; i < data.length; i += 255) { const n = Math.min(255, data.length - i); blocks.push(n, ...data.slice(i, i + n)); }
      blocks.push(0);
      parts.push(new Uint8Array(head), new Uint8Array(blocks));
    }
    parts.push(new Uint8Array([0x3B]));
    return new Blob(parts, { type: "image/gif" });
  }

  // The biggest canvas, if it covers nearly the whole viewport: those demos record without a prompt.
  function stageCanvas() {
    let best = null, area = 0;
    for (const c of document.querySelectorAll("canvas")) {
      const r = c.getBoundingClientRect(), a = r.width * r.height;
      if (r.width >= innerWidth * 0.9 && r.height >= innerHeight * 0.9 && a > area) { best = c; area = a; }
    }
    return best;
  }

  // Records `seconds` of the demo. Returns a Blob, or null if the user cancelled the share prompt.
  async function record({ format, seconds, capture, onTick, hide }) {
    let draw, srcW, srcH, stop = () => {};
    const canvas = capture === "tab" ? null : (typeof capture === "function" ? capture() : stageCanvas());
    if (canvas) {
      srcW = canvas.width; srcH = canvas.height;
      let from = canvas;
      // A WebGL canvas can read back blank outside its own render call, so go through its stream.
      // A 2D canvas is read directly, which also works when it only repaints on change.
      if (!canvas.getContext("2d") && canvas.captureStream) {
        const stream = canvas.captureStream(30);
        const video = el("video", { muted: true, playsInline: true, srcObject: stream });
        const ready = await Promise.race([video.play().then(() => true, () => false), new Promise((r) => setTimeout(() => r(false), 1500))]);
        if (ready) { from = video; stop = () => stream.getTracks().forEach((t) => t.stop()); }
        else stream.getTracks().forEach((t) => t.stop());
      }
      draw = (g, w, h) => g.drawImage(from, 0, 0, w, h);
    } else {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getDisplayMedia) throw new Error("unsupported");
      let stream;
      try {
        stream = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 30 }, audio: false, preferCurrentTab: true, selfBrowserSurface: "include" });
      } catch (e) { if (e && e.name === "NotAllowedError") return null; throw e; }
      const video = el("video", { muted: true, playsInline: true, srcObject: stream });
      await video.play();
      // When framed by the gallery viewer, crop the tab capture down to this demo.
      let top = window, rect = { left: 0, top: 0, width: innerWidth, height: innerHeight };
      try { if (window.frameElement) { top = window.parent; rect = window.frameElement.getBoundingClientRect(); } } catch {}
      const k = video.videoWidth / top.innerWidth;
      const fits = Math.abs(video.videoHeight / top.innerHeight - k) < 0.05;   // a tab, not a window or screen
      const sx = fits ? rect.left * k : 0, sy = fits ? rect.top * k : 0;
      srcW = fits ? rect.width * k : video.videoWidth; srcH = fits ? rect.height * k : video.videoHeight;
      draw = (g, w, h) => g.drawImage(video, sx, sy, srcW, srcH, 0, 0, w, h);
      stop = () => stream.getTracks().forEach((t) => t.stop());
      hide(true);
      await new Promise((r) => setTimeout(r, 350));   // let the share prompt and our chrome clear
    }

    const maxW = format === "gif" ? 560 : 1600;
    const scale = Math.min(1, maxW / srcW);
    const w = Math.round(srcW * scale) & ~1, h = Math.round(srcH * scale) & ~1;
    const work = el("canvas", { width: w, height: h });
    const g = work.getContext("2d", { willReadFrequently: format === "gif" });

    draw(g, w, h);   // so the recording does not open on a blank frame
    const fps = 12, frames = [];
    let rec, chunks = [];
    if (format !== "gif") {
      rec = new MediaRecorder(work.captureStream(30), { mimeType: VIDEO_MIME, videoBitsPerSecond: 8e6 });
      rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      rec.start();
    }
    const t0 = performance.now();
    await new Promise((done) => {
      const tick = () => {
        const t = (performance.now() - t0) / 1000;
        draw(g, w, h);
        if (format === "gif" && frames.length <= t * fps) frames.push(quantize(g.getImageData(0, 0, w, h).data, w, h));
        onTick(Math.max(0, seconds - t));
        t < seconds ? requestAnimationFrame(tick) : done();
      };
      tick();
    });
    stop(); hide(false);
    if (format === "gif") return encodeGif(frames, w, h, Math.round(100 / fps));
    await new Promise((r) => { rec.onstop = r; rec.stop(); });
    return new Blob(chunks, { type: VIDEO_MIME.split(";")[0] });
  }

  function create(config) {
    const q = new URLSearchParams(location.search);
    const controls = (config.controls || []).filter(Boolean);
    const values = {};
    const fileNames = {};   // key -> name of an uploaded file
    const defaults = {};
    const sync = {};        // key -> fn that pushes values[key] back into its input

    for (const c of controls) {
      if (!c.key) continue;
      let v = c.value;
      if (c.type !== "image" && q.has(c.key)) {
        const raw = q.get(c.key);
        v = c.type === "range" ? +raw : c.type === "toggle" ? raw !== "0" && raw !== "false" : raw;
      }
      values[c.key] = defaults[c.key] = v;
    }

    const api = { values, set, el: null };
    window.DemoControls.current = api;
    const emit = (key) => config.onChange && config.onChange(values, key);
    function set(patch, key) {
      Object.assign(values, patch);
      for (const k of Object.keys(patch)) sync[k] && sync[k]();
      emit(key || Object.keys(patch)[0]);
    }

    const hidden = q.get("ui") === "0" || location.hash.includes("clean");
    if (hidden) return api;

    const host = el("div");
    host.setAttribute("data-demo-controls", "");
    const root = host.attachShadow({ mode: "open" });
    root.append(el("style", { textContent: CSS }));

    function row(c, control) {
      return el("label", { className: "row" }, el("span", { className: "name", textContent: c.label || c.key, title: c.label || c.key }), control);
    }

    function build(c) {
      if (c.type === "heading") return el("div", { className: "heading", textContent: c.label });

      if (c.type === "button") {
        return el("button", { type: "button", className: "btn", textContent: c.label, onclick: () => c.onClick && c.onClick(api) });
      }

      if (c.type === "range") {
        const fmt = c.format || ((v) => (+v).toFixed(decimals(c.step ?? 1)));
        const out = el("output");
        const input = el("input", { type: "range", min: c.min, max: c.max, step: c.step ?? 1 });
        input.oninput = () => { values[c.key] = +input.value; out.textContent = fmt(values[c.key]); emit(c.key); };
        sync[c.key] = () => { input.value = values[c.key]; out.textContent = fmt(values[c.key]); };
        sync[c.key]();
        return row(c, el("div", { className: "range" }, input, out));
      }

      if (c.type === "color") {
        const code = el("code");
        const input = el("input", { type: "color" });
        input.oninput = () => { values[c.key] = input.value; code.textContent = input.value; emit(c.key); };
        sync[c.key] = () => { input.value = values[c.key]; code.textContent = values[c.key]; };
        sync[c.key]();
        return row(c, el("div", { className: "color" }, input, code));
      }

      if (c.type === "text") {
        const input = el("input", { type: "text", spellcheck: false });
        input.oninput = () => { values[c.key] = input.value; emit(c.key); };
        sync[c.key] = () => { if (input.value !== values[c.key]) input.value = values[c.key] ?? ""; };
        sync[c.key]();
        return row(c, input);
      }

      if (c.type === "toggle") {
        const input = el("input", { type: "checkbox" });
        input.onchange = () => { values[c.key] = input.checked; emit(c.key); };
        sync[c.key] = () => { input.checked = !!values[c.key]; };
        sync[c.key]();
        return el("label", { className: "toggle" }, input, c.label || c.key);
      }

      if (c.type === "select" || c.type === "presets") {
        const opts = c.options.map((o) => (typeof o === "object" ? o : { value: o }));
        const pick = (o) => {
          values[c.key] = o.value;
          if (o.set) { Object.assign(values, o.set); for (const k of Object.keys(o.set)) sync[k] && sync[k](); }
          sync[c.key](); emit(c.key);
        };
        let control;
        if (opts.some((o) => o.swatch)) {
          const btns = opts.map((o) => {
            const b = el("button", { type: "button", className: "sw", title: o.label || o.value, onclick: () => pick(o) },
              o.swatch[1] ? el("i") : null);
            b.setAttribute("aria-label", o.label || o.value);
            b.style.background = o.swatch[0];
            if (o.swatch[1]) b.firstChild.style.background = o.swatch[1];
            return b;
          });
          sync[c.key] = () => btns.forEach((b, i) => b.setAttribute("aria-pressed", String(opts[i].value) === String(values[c.key])));
          control = el("div", { className: "swatches" }, btns);
        } else if (opts.length <= 4) {
          const btns = opts.map((o) => el("button", { type: "button", textContent: o.label || o.value, onclick: () => pick(o) }));
          sync[c.key] = () => btns.forEach((b, i) => b.setAttribute("aria-pressed", String(opts[i].value) === String(values[c.key])));
          control = el("div", { className: "chips" }, btns);
        } else {
          const select = el("select", null, opts.map((o) => el("option", { value: o.value, textContent: o.label || o.value })));
          select.onchange = () => pick(opts[select.selectedIndex]);
          sync[c.key] = () => { select.value = values[c.key]; };
          control = select;
        }
        sync[c.key]();
        const wrap = el("div", { style: "display:grid;gap:6px" });
        if (c.label) wrap.append(el("div", { className: "heading", style: "margin:0", textContent: c.label }));
        wrap.append(control);
        return wrap;
      }

      if (c.type === "image") {
        const thumb = el("img", { alt: "" });
        const name = el("span", { textContent: c.label || "Use your own image…" });
        const input = el("input", { type: "file", accept: c.accept || "image/*" });
        thumb.hidden = true;
        input.onchange = () => {
          const f = input.files[0]; if (!f) return;
          values[c.key] = URL.createObjectURL(f);
          fileNames[c.key] = f.name;
          if (f.type.startsWith("image/")) { thumb.src = values[c.key]; thumb.hidden = false; }
          name.textContent = f.name;
          emit(c.key);
        };
        return el("label", { className: "file", title: c.label || "" }, thumb, name, input);
      }
      return null;
    }

    const body = el("div", { className: "body" });
    let run = null; // consecutive buttons share one row
    for (const c of controls) {
      const node = build(c);
      if (!node) continue;
      if (c.type === "button") {
        if (!run) { run = el("div", { className: "buttons" }); body.append(run); }
        run.append(node);
      } else { run = null; body.append(node); }
    }

    const toggle = el("button", { type: "button" });
    const panel = el("div", { className: "panel" },
      el("div", { className: "top" }, el("span", { textContent: config.name }), toggle), body);
    let open = innerWidth > 560;
    const paint = () => {
      panel.classList.toggle("closed", !open);
      toggle.textContent = open ? "hide" : "show";
      toggle.setAttribute("aria-expanded", open);
    };
    toggle.onclick = () => { open = !open; paint(); };
    paint();
    if (controls.length) root.append(panel);

    // Settings as they are right now, in the vocabulary of the component's props.
    function settings() {
      const out = [];
      for (const c of controls) {
        if (!c.key || c.prop === false) continue;
        const name = c.prop || c.key;
        if (c.type === "image") {
          if (fileNames[c.key]) out.push([name, `[your file: ${fileNames[c.key]}]`, true]);
        } else out.push([name, values[c.key], false]);
      }
      return out;
    }
    const literal = (v) => (typeof v === "string" ? JSON.stringify(v) : String(v));
    function usage() {
      if (config.usage) return config.usage(values);
      const s = settings();
      if (!s.length) return "";
      if (!config.component) return s.map(([k, v]) => `${k}: ${v}`).join("\n");
      const props = s.map(([k, v, file]) => (typeof v === "string" && !file ? `  ${k}=${JSON.stringify(v)}` : `  ${k}={${file ? "/* " + v + " */" : literal(v)}}`));
      return `<${config.component}\n${props.join("\n")}\n/>`;
    }

    async function prompt() {
      let base = "";
      try {
        const d = await (await fetch(config.index || "../../index.json")).json();
        const c = (d.components || []).find((x) => x.name === config.name);
        base = (c && c.prompt) || (c && c.summary) || "";
      } catch {}
      const s = settings();
      const lines = s.map(([k, v]) => `- ${k}: ${v}`).join("\n");
      return [base.trim(), lines && `SETTINGS\nUse these values, chosen in the live demo of ${config.name}:\n${lines}`]
        .filter(Boolean).join("\n\n");
    }
    async function source() {
      const text = await (await fetch(config.source)).text();
      const u = usage();
      if (!u) return text;
      const block = u.replace(/\*\//g, "* /").split("\n").map((l) => "// " + l).join("\n");
      return `// Settings chosen in the live demo of ${config.name}:\n${block}\n\n${text}`;
    }

    function copyButton(label, get, primary) {
      const b = el("button", { type: "button", textContent: label, className: primary ? "primary" : "" });
      b.onclick = async () => {
        let ok = false;
        try { ok = await copyText(await get()); } catch {}
        b.textContent = ok ? "Copied" : "Couldn't copy";
        setTimeout(() => { b.textContent = label; }, 1400);
      };
      return b;
    }
    const bar = el("div", { className: "copy" },
      copyButton("Copy prompt", prompt, true),
      config.source ? copyButton("Copy source", source) : null);
    root.append(bar);

    // Export: a short recording of the demo as it is set up right now.
    if (config.export !== false) {
      let seconds = 5, busy = false;
      const exportBtn = el("button", { type: "button", textContent: "Export" });
      const lengths = [3, 5, 10].map((n) => el("button", { type: "button", textContent: n + "s", onclick: () => { seconds = n; paintLen(); } }));
      const paintLen = () => lengths.forEach((b) => b.setAttribute("aria-pressed", b.textContent === seconds + "s"));
      paintLen();
      const hide = (on) => { panel.style.visibility = bar.style.visibility = on ? "hidden" : ""; };
      const go = async (format) => {
        if (busy) return;
        busy = true; menu.hidden = true;
        try {
          const blob = await record({ format, seconds, capture: config.capture, hide,
            onTick: (left) => { exportBtn.textContent = "Recording " + Math.ceil(left) + "s"; } });
          if (blob) {
            exportBtn.textContent = "Saving…";
            const a = el("a", { href: URL.createObjectURL(blob), download: `${config.name}.${format === "gif" ? "gif" : VIDEO_EXT}` });
            document.body.append(a); a.click(); a.remove();
            setTimeout(() => URL.revokeObjectURL(a.href), 30000);
            exportBtn.textContent = "Saved";
          } else exportBtn.textContent = "Export";
        } catch { hide(false); exportBtn.textContent = "Couldn't record"; }
        busy = false;
        setTimeout(() => { if (!busy) exportBtn.textContent = "Export"; }, 1600);
      };
      const menu = el("div", { className: "menu", hidden: true },
        el("div", { className: "heading", style: "margin:0", textContent: "Length" }),
        el("div", { className: "chips" }, lengths),
        VIDEO_MIME ? el("button", { type: "button", className: "btn", textContent: "Record " + VIDEO_EXT.toUpperCase(), onclick: () => go("video") }) : null,
        el("button", { type: "button", className: "btn", textContent: "Record GIF", onclick: () => go("gif") }));
      exportBtn.onclick = () => { if (!busy) menu.hidden = !menu.hidden; };
      exportBtn.setAttribute("aria-haspopup", "true");
      addEventListener("pointerdown", (e) => { if (!e.composedPath().includes(wrap)) menu.hidden = true; });
      const wrap = el("div", { className: "export" }, menu, exportBtn);
      bar.append(wrap);
    }

    document.body.append(host);
    api.el = host;
    api.prompt = prompt;
    api.usage = usage;
    return api;
  }

  window.DemoControls = { create };
})();
