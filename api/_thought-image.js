import { sql, json } from '../lib/db.js';
import { ensureThoughts } from '../lib/thoughts.js';

// Photos added in the admin. An id never changes its photo, so browsers can keep it.
export async function GET(request) {
  const id = new URL(request.url).searchParams.get('id') || '';
  if (!/^[a-z0-9-]{8,60}$/.test(id)) return json({ error: 'Not found' }, 404);
  await ensureThoughts();
  const r = (await sql`SELECT mime, data FROM kc_thought_images WHERE id = ${id}`)[0];
  if (!r) return json({ error: 'Not found' }, 404);
  return new Response(Buffer.from(r.data, 'base64'), { headers: { 'content-type': r.mime, 'x-content-type-options': 'nosniff', 'cache-control': 'public, max-age=31536000, immutable' } });
}
