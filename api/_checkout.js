import { Bachs } from '@bachs/sdk';
import { randomUUID } from 'node:crypto';
import { sql, ensureTables, json, clean, note } from '../lib/db.js';
import { PRODUCTS, discount, priceOf } from '../lib/products.js';
import { goodStart } from '../lib/calbook.js';

const CURRENCY = 'NGN';
const SITE = 'https://www.kokochidozie.com';
// Backup: Koko's fixed Bachs payment link, used if the API key is missing or Bachs's API fails.
const PAYMENT_LINK = 'https://checkout.bachs.io/pay/pl_de48d327e899';
// Backup link for the ₦30,000 15-minute chat.
const CHAT_LINK = 'https://checkout.bachs.io/pay/pl_0838c6c636da';

const RETRY = "The payment page didn't open. Please try again in a minute.";

// Saves the booking as pending, then opens a Bachs checkout for it.
export async function POST(request) {
  let b = {};
  try { b = await request.json(); } catch { return json({ error: 'Bad request' }, 400); }
  const name = clean(b.name, 120), email = clean(b.email, 160), phone = clean(b.phone, 30);
  const brand = clean(b.brand, 120), website = clean(b.website, 200), notes = clean(b.notes, 2000);
  const kind = PRODUCTS[b.product] ? b.product : 'consult';
  const deal = discount(b.code);
  // Never charge full price to someone who thinks their code went through.
  if (clean(b.code, 40) && !deal) return json({ error: "That discount code isn't working. Remove it or check the spelling.", badCode: true }, 400);
  const P = PRODUCTS[kind], PRICE = priceOf(kind, deal);
  if (!name || !brand || !notes || (kind === 'consult' && !website)) return json({ error: 'Please fill in every field.' }, 400);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({ error: 'Please check your email address.' }, 400);
  if (phone.replace(/\D/g, '').length < 10) return json({ error: 'Please check your phone number.' }, 400);

  const id = 'kc_' + randomUUID().replace(/-/g, '').slice(0, 20);
  const source = clean(b.source, 60) || 'Direct';
  const vid = clean(b.vid, 40);
  try {
    await ensureTables();
    await sql`INSERT INTO kc_bookings (id, name, email, phone, brand, website, notes, source, campaign, amount, currency, product, code, want_at)
              VALUES (${id}, ${name}, ${email}, ${phone}, ${brand}, ${website || ''}, ${notes},
                      ${source}, ${clean(b.campaign, 80) || null}, ${PRICE}, ${CURRENCY}, ${kind}, ${deal ? deal.code : null}, ${goodStart(b.start)})`;
    // The form was submitted, so this is no longer an abandoned form.
    await sql`UPDATE kc_leads SET booking_id = ${id}, updated_at = now() WHERE (vid = ${vid || ''} OR lower(email) = lower(${email})) AND booking_id IS NULL`;
    if (vid) {
      await sql`INSERT INTO kc_events (vid, kind) VALUES (${vid}, 'checkout') ON CONFLICT DO NOTHING`;
      await sql`UPDATE kc_live SET stage = 'payment', last_seen = now() WHERE vid = ${vid}`;
    }
    // Each call has its own fixed Bachs payment link to fall back on.
    // Those links are full price, so someone with a code is asked to try again instead.
    const fallback = () => deal ? json({ error: RETRY }, 502) : json({ url: kind === 'chat' ? CHAT_LINK : PAYMENT_LINK });
    if (!process.env.BACHS_SECRET_KEY) { await note('checkout_error', 'BACHS_SECRET_KEY is missing in Vercel'); return fallback(); }
    const bachs = new Bachs({ apiKey: process.env.BACHS_SECRET_KEY });
    const session = await bachs.checkoutSessions.create({
      pricing: { currency: CURRENCY, amount: PRICE },
      customer: { email, name },
      success_url: `${SITE}/booked?ref=${id}`,
      cancel_url: `${SITE}${P.page}?back=${id}${deal ? '&code=' + deal.code : ''}`,
      reference: id,
      metadata: { booking_id: id, product: P.name, source }
    }, { idempotencyKey: id });
    await sql`UPDATE kc_bookings SET checkout_id = ${session.checkout_id} WHERE id = ${id}`;
    await note('checkout_ok', id);
    return json({ url: session.checkout_url });
  } catch (e) {
    console.error('checkout failed', e?.statusCode, e?.errorCode, e?.message);
    await note('checkout_error', [e?.statusCode, e?.errorCode, e?.message].filter(Boolean).join(' · ') || String(e));
    if (deal) return json({ error: RETRY }, 502);
    return json({ url: kind === 'chat' ? CHAT_LINK : PAYMENT_LINK });
  }
}
