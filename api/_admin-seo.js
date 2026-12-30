import { sql, json, note } from '../lib/db.js';
import { allowed } from '../lib/auth.js';
import { ensureSeo, goodId, unlock, selling, reportLink } from '../lib/seo-store.js';
import { outreach } from '../lib/seo-message.js';

// Admin only: the list of website checks, opening a full report for free, and switching sales on or off.
export async function GET(request) {
  if (!allowed(request)) return json({ error: 'Wrong password' }, 401);
  await ensureSeo();
  const items = await sql`SELECT id, created_at, host, business, sell, place, price, currency, email, source, unlocked_at, unlocked_by, (checkout_id IS NOT NULL) AS tried,
    (written IS NOT NULL) AS written, jsonb_array_length(audit->'found') AS problems, ai->>'you' AS you, ai->>'answers' AS answers, ai->>'ok' AS ai_ok, audit->'searches' AS searches, audit->'found'->0 AS top FROM kc_seo ORDER BY created_at DESC LIMIT 200`;
  for (const x of items) { x.note = outreach({ host: x.host, sell: x.sell, place: x.place, audit: { searches: x.searches, found: x.top ? [x.top] : [] } }, reportLink(x.id)); delete x.searches; delete x.top; }
  const err = (await sql`SELECT value, at FROM kc_meta WHERE key = 'seo_ai_error'`)[0] || null;
  return json({ items, selling: await selling(), aiError: err });
}
export async function POST(request) {
  if (!allowed(request)) return json({ error: 'Wrong password' }, 401);
  await ensureSeo();
  let b = {}; try { b = await request.json(); } catch {}
  if (typeof b.selling === 'boolean') { await note('seo_selling', b.selling ? 'on' : 'off'); return json({ ok: true }); }
  if (goodId(b.unlock)) { await unlock(b.unlock, 'koko'); return json({ ok: true }); }
  return json({ error: 'Bad request' }, 400);
}
