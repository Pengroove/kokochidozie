import { sql, note } from './db.js';

export const CAL_SLUG = { consult: '1hourconsultation', chat: '15min' };

// The time someone picked on the booking page, if it is a real future time.
export function goodStart(raw) {
  const d = new Date(String(raw || ''));
  return !isNaN(d) && d > new Date(Date.now() + 15 * 6e4) && d < new Date(Date.now() + 60 * 864e5) ? d.toISOString() : null;
}

// Cal.com only takes international numbers (+2348012345678).
function intl(phone) {
  let p = String(phone || '').replace(/[\s()-]/g, '');
  if (/^0\d{10}$/.test(p)) p = '+234' + p.slice(1);
  return /^\+\d{7,15}$/.test(p) ? p : undefined;
}

// After payment: books the time they picked on Koko's Cal.com, so they don't have to pick it again.
// Returns true when the call is booked. On false they get the usual "pick your time" link instead.
export async function bookPickedTime(id) {
  const rows = await sql`SELECT id, name, email, phone, product, want_at, call_at FROM kc_bookings WHERE id = ${id}`;
  const b = rows[0];
  if (!b || b.call_at) return Boolean(b?.call_at);
  if (!b.want_at || new Date(b.want_at) < new Date()) return false;
  // Only one try per booking, even if the webhook and the "You're booked" page arrive together.
  const claim = await sql`UPDATE kc_bookings SET cal_tried = now()
                          WHERE id = ${id} AND cal_tried IS NULL RETURNING id`;
  if (!claim.length) return false;
  try {
    const headers = { 'content-type': 'application/json', 'cal-api-version': '2024-08-13' };
    if (process.env.CAL_API_KEY) headers.authorization = `Bearer ${process.env.CAL_API_KEY}`;
    const r = await fetch('https://api.cal.com/v2/bookings', {
      method: 'POST', headers, signal: AbortSignal.timeout(10000),
      body: JSON.stringify({
        start: new Date(b.want_at).toISOString(),
        eventTypeSlug: CAL_SLUG[b.product] || CAL_SLUG.consult,
        username: 'kokochidozie',
        attendee: { name: b.name || 'Guest', email: b.email, timeZone: 'Africa/Lagos', phoneNumber: intl(b.phone), language: 'en' },
        bookingFieldsResponses: { notes: `Booking ref ${b.id}` },
        metadata: { ref: b.id }
      })
    });
    const j = await r.json().catch(() => ({}));
    const uid = j?.data?.uid;
    if (!r.ok || !uid) { await note('cal_book_fail', `${id}: ${r.status} ${JSON.stringify(j?.error || j?.message || '').slice(0, 200)}`); return false; }
    await sql`UPDATE kc_bookings SET call_at = ${new Date(b.want_at).toISOString()}::timestamptz, cal_uid = ${String(uid)},
              stage = CASE WHEN stage IS NULL OR stage = 'paid' THEN 'scheduled' ELSE stage END WHERE id = ${id}`;
    await note('cal_book_ok', id);
    return true;
  } catch (e) {
    await note('cal_book_fail', `${id}: ${String(e?.message || e).slice(0, 200)}`);
    return false;
  }
}
