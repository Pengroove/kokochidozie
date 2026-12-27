import { randomUUID } from 'node:crypto';
import { sql, json, clean } from '../lib/db.js';
import { allowed } from '../lib/auth.js';
import { ensureThoughts, slugify, nameOf, thoughtPage } from '../lib/thoughts.js';

// The Thoughts tab: list, open, save (draft, publish or schedule), delete, preview, add a photo.
export async function GET(request) {
  if (!allowed(request)) return json({ error: 'Wrong password' }, 401);
  await ensureThoughts();
  const id = new URL(request.url).searchParams.get('id');
  if (id) { const t = (await sql`SELECT * FROM kc_thoughts WHERE id = ${id}`)[0]; return t ? json({ item: t }) : json({ error: 'That one is gone.' }, 404); }
  const rows = await sql`SELECT id, slug, title, left(body, 400) AS body, status, publish_at, updated_at FROM kc_thoughts
    ORDER BY (status = 'draft') DESC, publish_at DESC NULLS FIRST, updated_at DESC LIMIT 300`;
  return json({ items: rows.map((t) => ({ id: t.id, slug: t.slug, name: nameOf(t), status: t.status, publish_at: t.publish_at, updated_at: t.updated_at })) });
}
export async function POST(request) {
  if (!allowed(request)) return json({ error: 'Wrong password' }, 401);
  let b = {}; try { b = await request.json(); } catch { return json({ error: 'That was too big to save.' }, 400); }
  await ensureThoughts();
  if (b.action === 'image') {
    const m = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(String(b.data || ''));
    if (!m) return json({ error: "That photo can't be used. Try another one." }, 400);
    const id = randomUUID(); await sql`INSERT INTO kc_thought_images (id, mime, data) VALUES (${id}, ${m[1]}, ${m[2]})`;
    return json({ url: '/api/thought-image?id=' + id });
  }
  if (b.action === 'delete') { await sql`DELETE FROM kc_thoughts WHERE id = ${clean(b.id, 60)}`; return json({ ok: true }); }
  const title = clean(b.title, 160), body = String(b.body || '').replace(/\r/g, '').trim().slice(0, 60000);
  if (b.action === 'preview') return json({ html: thoughtPage({ title, body, slug: 'preview', publish_at: b.at && !isNaN(new Date(b.at)) ? b.at : new Date() }, [], true) });
  if (b.action !== 'save') return json({ error: 'Unknown action' }, 400);
  if (!body) return json({ error: 'Write something first.' }, 400);
  if (!['draft', 'now', 'schedule'].includes(b.mode)) return json({ error: 'Choose when it goes out.' }, 400);
  const old = b.id ? (await sql`SELECT * FROM kc_thoughts WHERE id = ${clean(b.id, 60)}`)[0] : null;
  if (b.id && !old) return json({ error: 'That one was deleted. Copy your words and start a new one.' }, 404);
  const wasLive = old && old.status === 'published' && new Date(old.publish_at) <= new Date();
  let at = old?.publish_at || null;
  if (b.mode === 'schedule') {
    at = new Date(b.at); if (isNaN(at)) return json({ error: 'Pick a day and time.' }, 400);
    if (at < new Date(Date.now() - 6e4)) return json({ error: 'That time has passed. Pick a later one, or publish now.' }, 400);
  } else if (b.mode === 'now' && !wasLive) at = new Date();
  const status = b.mode === 'draft' ? 'draft' : 'published', id = old?.id || randomUUID();
  // Its link is set from the title (or first words) and stays put once it has been public.
  let slug = old?.slug;
  if (!old || (!wasLive && old.status === 'draft')) {
    const base = slugify(title || nameOf({ title: '', body })) || 'thought'; slug = base;
    for (let i = 2; (await sql`SELECT 1 FROM kc_thoughts WHERE slug = ${slug} AND id <> ${id}`).length; i++) slug = base + '-' + i;
  }
  const r = await sql`INSERT INTO kc_thoughts (id, slug, title, body, status, publish_at) VALUES (${id}, ${slug}, ${title}, ${body}, ${status}, ${at})
    ON CONFLICT (id) DO UPDATE SET slug = EXCLUDED.slug, title = EXCLUDED.title, body = EXCLUDED.body, status = EXCLUDED.status, publish_at = EXCLUDED.publish_at, updated_at = now() RETURNING *`;
  return json({ item: r[0] });
}
