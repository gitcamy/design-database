// Shared by every page: preview playback, copy buttons, and the "New" label.
const base = document.body.dataset.base!;
const status = document.getElementById("status")!;

// Previews play only while on screen. They start paused for people who ask for less motion.
const videos = [...document.querySelectorAll<HTMLVideoElement>(".shot video")];
const pause = document.getElementById("pause");
const reduce = matchMedia("(prefers-reduced-motion: reduce)");
const read = () => { try { return localStorage.getItem("previews"); } catch { return null; } };
let choice = read();
const visible = new Set<HTMLVideoElement>();
const playing = () => (choice ? choice === "play" : !reduce.matches);

function sync() {
  const on = playing();
  if (pause) pause.textContent = on ? "Pause previews" : "Play previews";
  for (const v of videos) {
    if (on && visible.has(v)) v.play().catch(() => {});
    else v.pause();
  }
}
for (const v of videos) v.addEventListener("playing", () => v.classList.add("on"));
const seen = new IntersectionObserver((entries) => {
  for (const e of entries) e.isIntersecting ? visible.add(e.target as HTMLVideoElement) : visible.delete(e.target as HTMLVideoElement);
  sync();
}, { threshold: 0.2 });
for (const v of videos) seen.observe(v);
reduce.addEventListener("change", sync);
pause?.addEventListener("click", () => {
  choice = playing() ? "pause" : "play";
  try { localStorage.setItem("previews", choice); } catch {}
  sync();
});
sync();

// "New" lasts 30 days from the day a component was added.
for (const card of document.querySelectorAll<HTMLElement>(".card")) {
  const days = (Date.now() - Date.parse(card.dataset.added!)) / 864e5;
  card.querySelector<HTMLElement>(".new")!.hidden = days > 30;
}

// Copy a prompt from index.json, or a component's source file.
let catalogue: Promise<any> | undefined;
const text = async (b: HTMLElement): Promise<string> => {
  if (b.dataset.copy === "source") {
    const r = await fetch(base + b.dataset.path);
    if (!r.ok) throw new Error(String(r.status));
    return r.text();
  }
  catalogue ??= fetch(base + "index.json").then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json(); })
    .catch((e) => { catalogue = undefined; throw e; });
  return (await catalogue).components.find((c: any) => c.name === b.dataset.name).prompt;
};
async function write(pending: Promise<string>) {
  try {
    // Handing over the pending text keeps the click's clipboard permission in Safari.
    const blob = pending.then((t) => new Blob([t], { type: "text/plain" }));
    await navigator.clipboard.write([new ClipboardItem({ "text/plain": blob })]);
  } catch { await navigator.clipboard.writeText(await pending); }
}
document.addEventListener("click", async (e) => {
  const b = (e.target as HTMLElement).closest<HTMLElement>("[data-copy]");
  if (!b || b.dataset.busy) return;
  const label = b.textContent!;
  b.dataset.busy = "1";
  try { await write(text(b)); b.textContent = "Copied"; }
  catch { b.textContent = "Couldn't copy"; }
  status.textContent = b.textContent;
  setTimeout(() => { b.textContent = label; status.textContent = ""; delete b.dataset.busy; }, 1600);
});
