import { Bachs } from '@bachs/sdk';
import { sql, ensureTables, json, note } from '../lib/db.js';
import { allowed } from '../lib/auth.js';

// Admin: checks that Bachs checkout works, and reports the exact error if it doesn't.
// Opens a test checkout (nothing is charged unless someone pays it).
export async function POST(request) {
  if (!allowed(request)) return json({ error: 'Wrong password' }, 401);
  await ensureTables();
  const key = process.env.BACHS_SECRET_KEY || '';
  const meta = Object.fromEntries((await sql`SELECT key, value, at FROM kc_meta WHERE key IN ('checkout_error', 'checkout_ok')`).map((r) => [r.key, r]));
  const out = { keySet: Boolean(key), keyMode: key.startsWith('sk_live') ? 'live' : key.startsWith('sk_sandbox') || key.startsWith('sk_test') ? 'test' : key ? 'unknown' : 'none',
    lastError: meta.checkout_error || null, lastSuccess: meta.checkout_ok || null };
  if (!key) return json({ ...out, ok: false, problem: 'BACHS_SECRET_KEY is missing in Vercel (Settings > Environment Variables).' });
  try {
    const bachs = new Bachs({ apiKey: key });
    const s = await bachs.checkoutSessions.create({
      pricing: { currency: 'NGN', amount: '100.00' },
      success_url: 'https://www.kokochidozie.com/', cancel_url: 'https://www.kokochidozie.com/',
      reference: 'kc_test_' + Date.now(), metadata: { test: 'admin payment check' }
    }, { idempotencyKey: 'paycheck-' + Date.now() });
    await note('checkout_ok', 'admin test');
    return json({ ...out, ok: true, checkoutUrl: s.checkout_url });
  } catch (e) {
    const problem = [e?.statusCode, e?.errorCode, e?.message].filter(Boolean).join(' · ') || String(e);
    await note('checkout_error', problem);
    return json({ ...out, ok: false, problem });
  }
}
