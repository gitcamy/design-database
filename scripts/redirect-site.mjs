// Writes dist/ as a small site that sends every old GitHub Pages link to the same page at a new address.
//   node scripts/redirect-site.mjs https://new.example.com
import { mkdir, rm, writeFile } from "node:fs/promises";

const to = new URL(process.argv[2]).href.replace(/\/$/, "");
const page = `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Source Material has moved</title>
<link rel="canonical" href="${to}/">
<script>
  location.replace(${JSON.stringify(to)} + location.pathname.replace(/^\\/design-database(?=\\/|$)/, "") + location.search + location.hash);
</script>
<p>Source Material has moved to <a href="${to}/">${to}</a>.</p>
</html>
`;
const dist = new URL("../dist/", import.meta.url);
await rm(dist, { recursive: true, force: true });
await mkdir(dist, { recursive: true });
// GitHub Pages serves 404.html for every path it doesn't have.
for (const f of ["index.html", "404.html"]) await writeFile(new URL(f, dist), page);
