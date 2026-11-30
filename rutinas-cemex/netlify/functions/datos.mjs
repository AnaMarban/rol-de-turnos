// Guarda los datos de la página (registro de rutinas, rol y configuración) en Netlify Blobs.
// Todos los que abren la página ven los mismos datos. La clave se define en Netlify como variable CLAVE.
import { getStore } from "@netlify/blobs";

const COLS = new Set(["dias", "roles", "config", "semanas"]);
const json = (data, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });

export default async (req) => {
  const clave = Netlify.env.get("CLAVE") || "";
  if (!clave || req.headers.get("x-clave") !== clave) return json({ error: "clave" }, 401);

  const store = getStore({ name: "rutinas", consistency: "strong" });
  const url = new URL(req.url);

  if (req.method === "GET") {
    if (url.searchParams.has("ping")) return json({ ok: true });
    const col = url.searchParams.get("col");
    if (!COLS.has(col)) return json({ error: "col" }, 400);
    const ids = url.searchParams.get("ids");
    if (!ids) {
      const { blobs } = await store.list({ prefix: col + "/" });
      return json({ items: blobs.map((b) => ({ id: b.key.slice(col.length + 1), etag: b.etag })) });
    }
    const docs = {};
    await Promise.all(
      ids.split(",").slice(0, 100).map(async (id) => {
        docs[id] = await store.get(col + "/" + id, { type: "json" });
      })
    );
    return json({ docs });
  }

  if (req.method === "PUT" || req.method === "DELETE") {
    let b;
    try { b = await req.json(); } catch { return json({ error: "body" }, 400); }
    if (!COLS.has(b.col) || !/^[\w.-]{1,40}$/.test(String(b.id))) return json({ error: "id" }, 400);
    const key = b.col + "/" + b.id;
    if (req.method === "DELETE") { await store.delete(key); return json({ ok: true }); }
    const body = JSON.stringify(b.data ?? null);
    if (body.length > 1_000_000) return json({ error: "size" }, 413);
    await store.set(key, body);
    return json({ ok: true });
  }

  return json({ error: "method" }, 405);
};

export const config = { path: "/api/datos" };
