import { json } from '../lib/db.js';
import { discount, priceOf } from '../lib/products.js';

// The booking page asks this whether a discount code works, and what each call costs with it.
export async function GET(request) {
  const d = discount(new URL(request.url).searchParams.get('code'));
  if (!d) return json({ ok: false });
  return json({ ok: true, ...d, prices: { chat: Number(priceOf('chat', d)), consult: Number(priceOf('consult', d)) } });
}
