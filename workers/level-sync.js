// Cloudflare Worker for shared Word Wheel level progress.
// Separate from the HOST AI Worker; stores only the current zero-based level index.
const ALLOWED_ORIGIN = "https://ospilacell.github.io";
const KEY = "word-wheel-current-level";

function corsHeaders() {
  return {
    "Access-Control-Allow-Origin": ALLOWED_ORIGIN,
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin"
  };
}

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", ...corsHeaders() }
  });
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin");
    if (origin && origin !== ALLOWED_ORIGIN) return json({ error: "Origin tidak diizinkan" }, 403);
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders() });

    const url = new URL(request.url);
    if (url.pathname !== "/level") return json({ error: "Not found" }, 404);

    if (request.method === "GET") {
      const saved = await env.LEVEL_PROGRESS.get(KEY, "json");
      return json({
        levelIndex: Number.isInteger(saved?.levelIndex) ? saved.levelIndex : 0,
        updatedAt: saved?.updatedAt || null
      });
    }

    if (request.method === "POST") {
      const length = Number(request.headers.get("Content-Length") || 0);
      if (length > 1024) return json({ error: "Payload terlalu besar" }, 413);
      let body;
      try { body = await request.json(); } catch { return json({ error: "JSON tidak valid" }, 400); }
      const levelIndex = body?.levelIndex;
      if (!Number.isInteger(levelIndex) || levelIndex < 0 || levelIndex > 199) {
        return json({ error: "levelIndex harus bilangan bulat 0-199" }, 400);
      }
      const record = { levelIndex, updatedAt: new Date().toISOString() };
      await env.LEVEL_PROGRESS.put(KEY, JSON.stringify(record));
      return json(record);
    }

    return json({ error: "Method tidak diizinkan" }, 405);
  }
};
