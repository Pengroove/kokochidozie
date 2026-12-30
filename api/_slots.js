import { json } from '../lib/db.js';
import { CAL_SLUG } from '../lib/calbook.js';

// Open call times for the next three weeks, read live from Koko's Cal.com.
export async function GET(request) {
  const k = new URL(request.url).searchParams.get('k') === 'chat' ? 'chat' : 'consult';
  const start = new Date(), end = new Date(Date.now() + 21 * 864e5);
  const u = new URL('https://api.cal.com/v2/slots/available');
  u.searchParams.set('startTime', start.toISOString());
  u.searchParams.set('endTime', end.toISOString());
  u.searchParams.set('eventTypeSlug', CAL_SLUG[k]);
  u.searchParams.append('usernameList[]', 'kokochidozie');
  u.searchParams.set('timeZone', 'Africa/Lagos');
  try {
    const r = await fetch(u, { signal: AbortSignal.timeout(8000) });
    const j = await r.json();
    const slots = j?.data?.slots || {};
    const times = Object.values(slots).flat().map((s) => s.time).filter(Boolean)
      .map((t) => new Date(t)).filter((d) => d > new Date(Date.now() + 30 * 6e4)).map((d) => d.toISOString()).sort();
    return new Response(JSON.stringify({ ok: true, times }), {
      headers: { 'content-type': 'application/json', 'cache-control': 'public, s-maxage=60, stale-while-revalidate=120' }
    });
  } catch (e) {
    return json({ ok: false, times: [] }, 200);
  }
}
