import { createHash, randomBytes } from 'node:crypto';
import { sql, json, clean } from '../lib/db.js';
import { safeUrl } from '../lib/seo-fetch.js';
import { audit } from '../lib/seo-audit.js';
import { ensureSeo, getRow, goodId, bizOf, RECHECKS } from '../lib/seo-store.js';

export const config = { maxDuration: 60 };
const PER_PERSON = 5, PER_DAY = 60;

// Starts a website check (or repeats one on a full report).
export async function POST(request) {
  let b = {}; try { b = await request.json(); } catch { return json({ error: 'Something went wrong. Please try again.' }, 400); }
  await ensureSeo();
  if (b.again) {
    const row = goodId(b.again) ? await getRow(b.again) : null;
    if (!row || !row.unlocked_at) return json({ error: "We couldn't find that report." }, 404);
    const took = await sql`UPDATE kc_seo SET rechecks = rechecks + 1 WHERE id = ${row.id} AND rechecks < ${RECHECKS} RETURNING id`;
    if (!took.length) return json({ error: "You've used all your repeat checks on this report." }, 400);
    try {
      const a = await audit(bizOf(row));
      const before = row.before || row.audit.found.map((f) => ({ id: f.id, title: f.title }));
      await sql`UPDATE kc_seo SET audit = ${JSON.stringify(a)}::jsonb, before = ${JSON.stringify(before)}::jsonb WHERE id = ${row.id}`;
      return json({ id: row.id });
    } catch (e) {
      await sql`UPDATE kc_seo SET rechecks = rechecks - 1 WHERE id = ${row.id}`;
      if (!e.user) console.error('recheck failed', e);
      return json({ error: e.user ? e.message : "We couldn't finish the check. Please try again." }, 400);
    }
  }
  if (b.website_url) return json({ error: 'Something went wrong. Please try again.' }, 400); // spam trap
  let raw = clean(b.url, 300).replace(/\s/g, ''); if (raw && !/^https?:\/\//i.test(raw)) raw = 'https://' + raw;
  const u = safeUrl(raw);
  if (!u) return json({ error: 'Please check your website link.', field: 'url' }, 400);
  if (/(^|\.)(instagram|facebook|tiktok|x|twitter|linkedin|wa|linktr)\.(com|me|ee)$/i.test(u.hostname)) return json({ error: 'That is a social media page. This check needs your own website.', field: 'url' }, 400);
  const business = clean(b.business, 80), sell = clean(b.sell, 100), place = clean(b.place, 80), email = clean(b.email, 160).toLowerCase();
  if (!business || !sell || !place) return json({ error: 'Please fill in every field.' }, 400);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({ error: 'Please check your email address.', field: 'email' }, 400);
  const price = Math.min(1e10, Math.max(0, parseFloat(String(b.price || '').replace(/[^\d.]/g, '')) || 0));
  if (!price) return json({ error: 'Please add the price of your main product or service.', field: 'price' }, 400);
  const currency = ['NGN', 'USD', 'GBP'].includes(b.currency) ? b.currency : 'NGN';
  const ip = createHash('sha256').update((request.headers.get('x-real-ip') || request.headers.get('x-forwarded-for') || '').split(',')[0] + '|kcseo').digest('hex').slice(0, 24);
  const [c] = await sql`SELECT count(*) FILTER (WHERE ip = ${ip} OR email = ${email})::int AS mine, count(*)::int AS total FROM kc_seo WHERE created_at > now() - interval '1 day'`;
  if (c.mine >= PER_PERSON) return json({ error: "That's 5 checks today. Come back tomorrow for more." }, 429);
  if (c.total >= PER_DAY) return json({ error: 'A lot of people are checking their sites today. Please try again tomorrow.' }, 429);
  try {
    const a = await audit({ url: u.href, business, sell, place });
    const id = randomBytes(16).toString('hex');
    await sql`INSERT INTO kc_seo (id, ip, url, host, business, sell, place, price, currency, email, source, audit)
      VALUES (${id}, ${ip}, ${u.href}, ${a.host.replace(/^www\./, '')}, ${business}, ${sell}, ${place}, ${price}, ${currency}, ${email}, ${clean(b.source, 120) || null}, ${JSON.stringify(a)}::jsonb)`;
    return json({ id });
  } catch (e) {
    if (!e.user) console.error('website check failed', e);
    return json({ error: e.user ? e.message : "We couldn't finish the check. Please try again in a minute.", field: e.user ? 'url' : undefined }, e.user ? 400 : 500);
  }
}
