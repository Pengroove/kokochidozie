import { sql, json } from '../lib/db.js';
import { visibility, writeFixes, detailsCode, tokenFrom } from '../lib/seo-ai.js';
import { ensureSeo, getRow, goodId, bizOf, mail } from '../lib/seo-store.js';

export const config = { maxDuration: 300 };

// The slower half of a check, run once the report page is open: asks AI the customer questions,
// and on an unlocked report also writes the fixes. Each part runs once, even if the page is opened twice.
export async function POST(request) {
  let b = {}; try { b = await request.json(); } catch {}
  if (!goodId(b.id)) return json({ error: 'not found' }, 404);
  await ensureSeo();
  const row = await getRow(b.id); if (!row) return json({ error: 'not found' }, 404);
  if (!row.sell || !row.place || !(row.email || row.unlocked_at)) return json({ error: 'needs details' }, 400);
  const token = tokenFrom(request), biz = bizOf(row);
  if (row.unlocked_at) {
    if (row.written) return json({ ok: true });
    const mine = await sql`UPDATE kc_seo SET full_started = now() WHERE id = ${row.id} AND written IS NULL AND (full_started IS NULL OR full_started < now() - interval '5 minutes') RETURNING id`;
    if (!mine.length) return json({ busy: true });
    const [w, v] = await Promise.allSettled([writeFixes(token, biz, row.audit), visibility(token, biz, row.host, true)]);
    if (v.status === 'fulfilled' && v.value.ok) await sql`UPDATE kc_seo SET ai = ${JSON.stringify(v.value)}::jsonb WHERE id = ${row.id}`;
    if (w.status === 'rejected') { await sql`UPDATE kc_seo SET full_started = NULL WHERE id = ${row.id}`; return json({ error: "The written fixes didn't finish." }, 502); }
    await sql`UPDATE kc_seo SET written = ${JSON.stringify({ ...w.value, code: detailsCode(biz, row.audit) })}::jsonb WHERE id = ${row.id}`;
    return json({ ok: true });
  }
  if (row.ai?.ok) return json({ ok: true });
  const mine = await sql`UPDATE kc_seo SET ai_started = now() WHERE id = ${row.id} AND (ai IS NULL OR ai->>'ok' = 'false') AND (ai_started IS NULL OR ai_started < now() - interval '3 minutes') RETURNING id`;
  if (!mine.length) return json({ busy: true });
  const v = await visibility(token, biz, row.host, false).catch((e) => ({ ok: false, why: e.message }));
  await sql`UPDATE kc_seo SET ai = ${JSON.stringify(v)}::jsonb WHERE id = ${row.id}`;
  await mail(row, 'free');
  return json({ ok: true });
}
