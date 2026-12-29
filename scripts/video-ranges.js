// Cloudflare Worker for docs/previews/*.mp4 only; every other file is served without it.
// Safari plays a video only if the server answers Range requests with 206, which Cloudflare's
// static files don't. The previews are under 1 MB, so slicing them in memory is cheap.
export default {
  async fetch(request, env) {
    const range = request.headers.get("range")?.match(/^bytes=(\d*)-(\d*)$/);
    if (request.method !== "GET" || !range || !(range[1] || range[2])) return env.ASSETS.fetch(request);

    const file = await env.ASSETS.fetch(new Request(request.url));
    if (file.status !== 200) return file;
    const body = await file.arrayBuffer(), size = body.byteLength;
    // "bytes=5-9", "bytes=5-" (to the end) or "bytes=-5" (the last five).
    const start = range[1] ? +range[1] : Math.max(0, size - +range[2]);
    const end = range[1] && range[2] ? Math.min(+range[2], size - 1) : size - 1;
    const headers = new Headers(file.headers);
    headers.set("accept-ranges", "bytes");
    if (start > end) {
      headers.set("content-range", `bytes */${size}`);
      headers.delete("content-length");
      return new Response(null, { status: 416, headers });
    }
    headers.set("content-range", `bytes ${start}-${end}/${size}`);
    headers.set("content-length", String(end - start + 1));
    return new Response(body.slice(start, end + 1), { status: 206, headers });
  },
};
