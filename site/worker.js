// The site is static files. This Worker runs for /ingest/* (PostHog, below) and /films/*, where it adds what the
// static host leaves out: byte ranges. Safari and iOS will not play a video unless the server answers a Range request with 206.
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    // PostHog through our own origin (public/analytics.js), so ad blockers don't drop it; the visitor's IP goes along for geo
    if (url.pathname.startsWith("/ingest/")) {
      const host = url.pathname.startsWith("/ingest/static/") ? "us-assets.i.posthog.com" : "us.i.posthog.com";
      const target = new URL(url.pathname.replace(/^\/ingest/, "") + url.search, `https://${host}`);
      const headers = new Headers(request.headers);
      headers.delete("cookie");
      headers.set("host", host);
      const ip = request.headers.get("cf-connecting-ip");
      if (ip) headers.set("x-forwarded-for", ip);
      return fetch(target, { method: request.method, headers, body: ["GET", "HEAD"].includes(request.method) ? undefined : request.body, redirect: "follow" });
    }
    if (request.method !== "GET" && request.method !== "HEAD") return new Response(null, { status: 405, headers: { allow: "GET, HEAD" } });
    const whole = await env.ASSETS.fetch(new Request(request.url, { method: "GET" }));
    if (!whole.ok) return whole;

    const headers = new Headers(whole.headers);
    headers.set("accept-ranges", "bytes");
    headers.set("cache-control", "public, max-age=86400");
    const size = Number(headers.get("content-length")) || 0;
    const range = request.headers.get("range");
    const m = range && /^bytes=(\d*)-(\d*)$/.exec(range.trim());

    if (request.method === "HEAD") return new Response(null, { status: 200, headers });
    if (!m || (m[1] === "" && m[2] === "")) return new Response(whole.body, { status: 200, headers });

    const bytes = await whole.arrayBuffer();
    const total = bytes.byteLength || size;
    let start, end;
    if (m[1] === "") {                                   // "bytes=-500": the last 500 bytes
      const n = Math.min(total, Number(m[2]));
      start = total - n; end = total - 1;
    } else {
      start = Number(m[1]);
      end = m[2] === "" ? total - 1 : Math.min(total - 1, Number(m[2]));
    }
    if (!(start <= end) || start >= total) {
      return new Response(null, { status: 416, headers: { "content-range": `bytes */${total}`, "accept-ranges": "bytes" } });
    }
    headers.set("content-range", `bytes ${start}-${end}/${total}`);
    headers.set("content-length", String(end - start + 1));
    return new Response(bytes.slice(start, end + 1), { status: 206, headers });
  },
};
