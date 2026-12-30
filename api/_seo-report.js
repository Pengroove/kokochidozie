import { json } from '../lib/db.js';
import { ensureSeo, getRow, goodId, view, selling, aiWorks, confirmSeo } from '../lib/seo-store.js';

// One website check, by its private link.
export async function GET(request) {
  const id = new URL(request.url).searchParams.get('id');
  if (!goodId(id)) return json({ error: "We couldn't find that report." }, 404);
  await ensureSeo();
  let row = await getRow(id);
  if (!row) return json({ error: "We couldn't find that report." }, 404);
  if (!row.unlocked_at && row.checkout_id) { try { if (await confirmSeo(row)) row = await getRow(id); } catch (e) { console.error('report payment check failed', e?.message); } }
  return json(view(row, ...(await Promise.all([selling(), aiWorks()]))));
}
