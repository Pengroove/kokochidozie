import { createHash, randomBytes } from 'node:crypto';
import { sql, json, clean } from '../lib/db.js';
import { safeUrl } from '../lib/seo-fetch.js';
import { audit } from '../lib/seo-audit.js';
import { allowed } from '../lib/auth.js';
import { ensureSeo, getRow, goodId, bizOf, mail, RECHECKS } from '../lib/seo-store.js';

export const config = { maxDuration: 60 };
const PER_PERSON = 8, PER_DAY = 60;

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
  if (b.id) return more(b);
  const u = site(b.url), sell = main(b.sell), place = clean(b.place, 80);
  if (u.error) return json({ error: u.error, field: 'url' }, 400);
  if (!sell) return json({ error: 'Please add what you sell.', field: 'sell' }, 400);
  if (!place) return json({ error: 'Please add where your customers are.', field: 'place' }, 400);
  const ip = createHash('sha256').update((request.headers.get('x-real-ip') || request.headers.get('x-forwarded-for') || '').split(',')[0] + '|kcseo').digest('hex').slice(0, 24);
  const [c] = await sql`SELECT count(*) FILTER (WHERE ip = ${ip})::int AS mine, count(*)::int AS total FROM kc_seo WHERE created_at > now() - interval '1 day'`;
  const koko = allowed(request); // his own prospect checks from the admin don't use up the daily limit
  if (!koko && c.mine >= PER_PERSON) return json({ error: "That's 8 checks today. Come back tomorrow for more." }, 429);
  if (!koko && c.total >= PER_DAY) return json({ error: 'A lot of people are checking their sites today. Please try again tomorrow.' }, 429);
  try {
    const a = await audit({ url: u.href, business: '', sell, place });
    const id = randomBytes(16).toString('hex');
    await sql`INSERT INTO kc_seo (id, ip, url, host, business, sell, place, source, audit)
      VALUES (${id}, ${ip}, ${u.href}, ${a.host.replace(/^www\./, '')}, ${a.name}, ${sell}, ${place}, ${clean(b.source, 120) || null}, ${JSON.stringify(a)}::jsonb)`;
    return json({ id });
  } catch (e) { return failed(e); }
}

// One thing at a time: "bags, shoes and belts" is checked for bags.
const main = (v) => clean(v, 100).split(/\s*[,;/]\s*/)[0].trim();
const failed = (e) => { if (!e.user) console.error('website check failed', e); return json({ error: e.user ? e.message : "We couldn't finish the check. Please try again in a minute.", field: e.user ? 'url' : undefined }, e.user ? 400 : 500); };
function site(v) {
  let raw = clean(v, 300).replace(/\s/g, ''); if (raw && !/^https?:\/\//i.test(raw)) raw = 'https://' + raw;
  const u = safeUrl(raw);
  if (!u) return { error: 'Please check the website link.' };
  if (/(^|\.)(instagram|facebook|tiktok|x|twitter|linkedin|wa|linktr)\.(com|me|ee)$/i.test(u.hostname)) return { error: 'That is a social media page. This check needs a website.' };
  return u;
}
// Steps taken from the results page: saying what you sell, or adding a competitor. A few of each per report.
async function more(b) {
  const row = goodId(b.id) ? await getRow(b.id) : null;
  if (!row) return json({ error: "We couldn't find that report." }, 404);
  const take = async () => (await sql`UPDATE kc_seo SET edits = edits + 1 WHERE id = ${row.id} AND edits < 8 RETURNING id`).length;
  if (b.rival) {
    const u = site(b.rival); if (u.error) return json({ error: u.error }, 400);
    if (u.hostname.replace(/^www\./, '') === row.host) return json({ error: 'That is your own website. Add a competitor.' }, 400);
    if (!(await take())) return json({ error: "That's the most changes for one report. Start a new check." }, 429);
    try { const a = await audit({ ...bizOf(row), url: u.href, searches: (row.audit.searches || []).map((x) => x.q) }); await sql`UPDATE kc_seo SET rival = ${JSON.stringify({ host: a.host.replace(/^www\./, ''), stats: a.stats, searches: a.searches })}::jsonb WHERE id = ${row.id}`; return json({ ok: true }); }
    catch (e) { return json({ error: e.user ? e.message.replace('Your website', 'That website') : "We couldn't check that website. Please try again." }, 400); }
  }
  const business = clean(b.business, 80) || row.business, sell = main(b.sell) || row.sell, place = clean(b.place, 80) || row.place, email = clean(b.email, 160).toLowerCase();
  if (!sell || !place) return json({ error: 'Please fill in what you sell and where your customers are.' }, 400);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({ error: 'Please check your email address.' }, 400);
  const [c] = await sql`SELECT count(*)::int AS n FROM kc_seo WHERE email = ${email} AND id <> ${row.id} AND created_at > now() - interval '1 day'`;
  if (c.n >= 8) return json({ error: "That's 8 checks today for this email. Come back tomorrow." }, 429);
  if (!(await take())) return json({ error: "That's the most changes for one report. Start a new check." }, 429);
  const price = Math.min(1e10, Math.max(0, parseFloat(String(b.price || '').replace(/[^\d.]/g, '')) || 0)) || null, currency = ['NGN', 'USD', 'GBP'].includes(b.currency) ? b.currency : 'NGN';
  try {
    // Only the email was missing: nothing to check again.
    const same = sell === row.sell && place === row.place, a = same ? row.audit : await audit({ url: row.url, business, sell, place });
    await sql`UPDATE kc_seo SET business = ${business}, sell = ${sell}, place = ${place}, email = ${email}, price = coalesce(${price}, price), currency = ${currency}, audit = ${JSON.stringify(a)}::jsonb, ai = NULL, ai_started = NULL WHERE id = ${row.id}`;
    await mail(await getRow(row.id), 'free');
    return json({ ok: true });
  } catch (e) { return failed(e); }
}
