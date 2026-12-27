import { json, note } from '../lib/db.js';
import { ensureSeo, getRow, goodId, payLink, confirmSeo, selling } from '../lib/seo-store.js';

// Opens the Bachs payment page for the full report.
export async function POST(request) {
  let b = {}; try { b = await request.json(); } catch {}
  if (!goodId(b.id)) return json({ error: "We couldn't find that report." }, 404);
  await ensureSeo();
  const row = await getRow(b.id); if (!row) return json({ error: "We couldn't find that report." }, 404);
  if (row.unlocked_at) return json({ open: true });
  if (!row.email || !row.sell) return json({ error: 'First tell us what you sell and your email, just above.' }, 400);
  if (!(await selling())) return json({ error: 'The full report is not on sale yet.' }, 400);
  try {
    // Someone who has already paid never gets sent to pay again.
    if (row.checkout_id && await confirmSeo(row)) return json({ open: true });
    return json({ url: await payLink(row) });
  } catch (e) {
    console.error('report checkout failed', e?.message);
    await note('seo_checkout_error', String(e?.message).slice(0, 300));
    return json({ error: "The payment page didn't open. Please try again in a minute." }, 502);
  }
}
