// Everything the pages know about components comes from index.json and each component's README.
import { marked } from "marked";
import type { ImageMetadata } from "astro";
import catalogue from "../../index.json";

export const REPO = catalogue.repo;
const posters = import.meta.glob<{ default: ImageMetadata }>("../../docs/previews/*.png", { eager: true });
// A new component appears once its preview has been captured.
export const components = catalogue.components.filter((c) => c.status === "published" && posters[`../../${c.preview.poster}`]);
export type Component = (typeof components)[number];

// Filter order. `one` labels a single component, `many` labels the filter.
export const types = [
  { id: "hero", one: "Hero", many: "Heroes" },
  { id: "footer", one: "Footer", many: "Footers" },
  { id: "cta", one: "CTA", many: "CTAs" },
  { id: "navigation", one: "Navigation", many: "Navigation" },
  { id: "media", one: "Media", many: "Media" },
  { id: "section", one: "Section", many: "Sections" },
  { id: "background", one: "Background", many: "Backgrounds" },
  { id: "3d", one: "3D", many: "3D" },
];
export const typeName = (c: Component) => types.find((t) => t.id === c.type)?.one ?? c.type;

const base = import.meta.env.BASE_URL.replace(/\/$/, "");
export const url = (path = "") => `${base}/${path.replace(/^\//, "")}`;
export const pageOf = (c: Component) => url(`components/${c.slug}/`);
export const demoOf = (c: Component) => url(`${c.path}/${c.demo.file}`);
export const code = (n: number) => `MTRL ${String(n).padStart(2, "0")}`;

export const posterOf = (c: Component) => posters[`../../${c.preview.poster}`].default;

const names: Record<string, string> = { react: "React", canvas: "Canvas", svg: "SVG", webgl: "WebGL", "three.js": "Three.js",
  typescript: "TypeScript", tailwind: "Tailwind", motion: "Motion", shadcn: "shadcn/ui" };
export const stackOf = (c: Component) => c.stack.map((s) => names[s] ?? s);
export const packagesOf = (c: Component) => (c.dependencies as string[]).map((d) => d.replace(/(.)@.*/, "$1"));
export const sourceOf = (c: Component) => c.files.find((f) => f.role === "component")!;

// README sections, keyed by heading. Headings inside code fences don't count.
const readmes = import.meta.glob<string>("../../components/*/README.md", { eager: true, query: "?raw", import: "default" });
export function sections(c: Component) {
  const out: Record<string, string> = {};
  let key = "", fenced = false;
  for (const line of readmes[`../../${c.path}/README.md`].split("\n")) {
    if (line.startsWith("```")) fenced = !fenced;
    const h = !fenced && line.match(/^## (.+)$/);
    if (h) { key = h[1].trim(); out[key] = ""; } else if (key) out[key] += line + "\n";
  }
  return out;
}
export const usageOf = (c: Component) => {
  const s = sections(c);
  return (s[Object.keys(s).find((k) => k.startsWith("Usage"))!] ?? "").match(/```\w*\n([\s\S]*?)```/)?.[1].trimEnd() ?? "";
};

// Markdown to HTML. Links relative to the README point at GitHub, and tables can scroll on phones.
export function html(c: Component, md = "") {
  const renderer = new marked.Renderer();
  const link = renderer.link, table = renderer.table;
  renderer.link = function (t) {
    if (!/^(https?:|#|mailto:)/.test(t.href)) t.href = `${REPO}/blob/main/${c.path}/${t.href}`;
    return link.call(this, t);
  };
  renderer.table = function (t) {
    return `<div class="table" tabindex="0" role="region" aria-label="Options table">${table.call(this, t)}</div>`;
  };
  return marked.parse(md, { renderer, async: false }) as string;
}

// Same type first, then the most tags in common.
export function related(c: Component, n = 3) {
  const score = (o: Component) => (o.type === c.type ? 10 : 0) + o.tags.filter((t) => c.tags.includes(t)).length;
  return components.filter((o) => o !== c).sort((a, b) => score(b) - score(a) || b.number - a.number).slice(0, n);
}
export const byNumber = [...components].sort((a, b) => a.number - b.number);
export const newest = [...components].sort((a, b) => b.added.localeCompare(a.added) || b.number - a.number);
