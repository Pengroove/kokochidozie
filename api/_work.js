import { sql, json } from '../lib/db.js';
import { ensureThoughts } from '../lib/thoughts.js';
import { allowed } from '../lib/auth.js';
import { randomUUID } from 'node:crypto';

// Photos of client work for the homepage's "Some of the work". Anyone can read the list; only Koko can change it.
const BRANDS = ['potio', 'coco', 'smileys', 'dobowls', 'mofe'], MOST = 3;
async function ready() { await ensureThoughts(); await sql`CREATE TABLE IF NOT EXISTS kc_work_photos (id TEXT PRIMARY KEY, brand TEXT NOT NULL, at TIMESTAMPTZ NOT NULL DEFAULT now())`; }
export async function GET(request) {
  const out = Object.fromEntries(BRANDS.map((b) => [b, []]));
  try {
    await ready();
    for (const r of await sql`SELECT id, brand FROM kc_work_photos ORDER BY at`) out[r.brand]?.push('/api/thought-image?id=' + r.id);
  } catch (e) { console.error('work photos failed', e?.message); return json(out); }
  const fresh = allowed(request);
  return new Response(JSON.stringify(out), { headers: { 'content-type': 'application/json', 'cache-control': fresh ? 'no-store' : 'public, max-age=0, s-maxage=60' } });
}
export async function POST(request) {
  if (!allowed(request)) return json({ error: 'Wrong password' }, 401);
  let b = {}; try { b = await request.json(); } catch { return json({ error: 'That photo was too big.' }, 400); }
  await ready();
  if (b.remove) { const id = String(b.remove); await sql`DELETE FROM kc_work_photos WHERE id = ${id}`; await sql`DELETE FROM kc_thought_images WHERE id = ${id}`; return json({ ok: true }); }
  const m = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(String(b.data || ''));
  if (!BRANDS.includes(b.brand) || !m) return json({ error: "That photo can't be used. Try another one." }, 400);
  if ((await sql`SELECT count(*)::int AS n FROM kc_work_photos WHERE brand = ${b.brand}`)[0].n >= MOST) return json({ error: 'Three photos is the most for one brand. Remove one first.' }, 400);
  const id = randomUUID();
  await sql`INSERT INTO kc_thought_images (id, mime, data) VALUES (${id}, ${m[1]}, ${m[2]})`; await sql`INSERT INTO kc_work_photos (id, brand) VALUES (${id}, ${b.brand})`;
  return json({ ok: true });
}
