// Draws the link-preview images in docs/share (1200x630): one per component, plus one for the site.
//   node scripts/share-images.mjs          only missing ones
//   node scripts/share-images.mjs --all    redo every one, after renaming or re-capturing
import { chromium } from "playwright";
import { access, mkdir, readFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(fileURLToPath(new URL("..", import.meta.url)));
const all = process.argv.includes("--all");
const exists = (p) => access(p).then(() => true, () => false);
const data = async (p, type) => `data:${type};base64,${(await readFile(join(root, p))).toString("base64")}`;
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");

const { components } = JSON.parse(await readFile(join(root, "index.json"), "utf8"));
const font = await data("site/fonts/InterDisplay-SemiBold.woff2", "font/woff2");
const mono = await data("node_modules/@fontsource-variable/jetbrains-mono/files/jetbrains-mono-latin-wght-normal.woff2", "font/woff2");
const css = `
  @font-face { font-family: D; src: url(${font}); } @font-face { font-family: M; src: url(${mono}); }
  * { box-sizing: border-box; margin: 0; } body { width: 1200px; height: 630px; background: #171717; color: #f0f0f0; font-family: D; position: relative; overflow: hidden; }
  img { position: absolute; object-fit: cover; border-radius: 20px; }`;

await mkdir(join(root, "docs/share"), { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
const draw = async (file, html) => {
  await page.setContent(`<style>${css}</style>${html}`);
  await page.evaluate(() => Promise.all([document.fonts.ready, ...[...document.images].map((i) => i.decode())]).then(() => 1));
  await page.screenshot({ path: file, type: "jpeg", quality: 88 });
  console.log("drew", file.slice(root.length + 1));
};

for (const c of components) {
  const file = join(root, "docs/share", `${c.slug}.jpg`);
  if (!all && (await exists(file))) continue;
  await draw(file, `
    <img src="${await data(c.preview.poster, "image/png")}" style="left:440px;top:60px;width:816px;height:510px">
    <div style="position:absolute;left:60px;top:60px;bottom:60px;width:350px;display:flex;flex-direction:column">
      <p style="font:400 22px M;color:#c4c4c4">MTRL ${String(c.number).padStart(2, "0")}</p>
      <h1 style="font-size:72px;line-height:.98;letter-spacing:-.035em;margin-top:18px">${esc(c.title)}</h1>
      <p style="margin-top:auto;font-size:26px;letter-spacing:-.015em">Source Material</p>
    </div>`);
}
const home = join(root, "docs/share/source-material.jpg");
if (all || !(await exists(home))) {
  const picks = ["lens-part-cta-reveal", "negative-mark-grain-gradient", "iridescent-cobalt-3d", "cast-iron-medallion-tilt"];
  const shots = await Promise.all(picks.map((n) => data(components.find((c) => c.name === n).preview.poster, "image/png")));
  await draw(home, `
    <h1 style="position:absolute;left:60px;top:56px;width:1000px;font-size:84px;line-height:.98;letter-spacing:-.035em">Source material for interfaces that move.</h1>
    ${shots.map((s, i) => `<img src="${s}" style="left:${60 + i * 372}px;top:360px;width:352px;height:220px">`).join("")}`);
}
await browser.close();
