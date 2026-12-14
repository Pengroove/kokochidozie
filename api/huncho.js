import { sql, json, clean, note } from '../lib/db.js';

// The Huncho Gadgets questions (/huncho). Saves into kc_apply (form: 'huncho') so it shows under
// Website enquiries in the admin, then emails Koko a copy.
const Q = [
  ['name', 'Name', 1], ['email', 'Email', 1], ['phone', 'WhatsApp', 1], ['team', 'Filling it in with', 0],
  ['goal', 'Goal for the first 3 months', 1], ['first', 'Most important target first', 1], ['when100', '100 orders a day by', 1],
  ['launch', 'App goes live', 1], ['stores', 'App stores', 1],
  ['aov', 'Average order', 1], ['profit', 'Profit per sale', 1], ['cac', 'Most they would pay per new customer', 1], ['top', 'Best sellers / want to sell more of', 1],
  ['adbudget', 'Ad budget per phase', 1], ['adbefore', 'Ad spend before', 1], ['accounts', 'Old ad accounts', 1],
  ['creator', 'Who makes content', 1], ['perweek', 'Videos a week', 1], ['assets', 'Links to assets', 0],
  ['kyc', 'Steps before buying', 1], ['notify', 'App can send emails/notifications', 1], ['dev', 'App developer', 0],
  ['decider', 'Final decision', 1], ['start', 'Start', 1], ['extra', 'Anything else', 0]
];
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export async function POST(request) {
  let b = {};
  try { b = await request.json(); } catch { return json({ error: 'Something went wrong. Please try again.' }, 400); }
  if (b.website_url) return json({ ok: true }); // spam trap
  const a = { form: 'huncho', business: 'Huncho Gadgets' };
  const missing = [];
  Q.forEach(([k, label, req]) => { a[k] = clean(b[k], 2000); if (req && !a[k]) missing.push(label.toLowerCase()); });
  a.email = a.email.toLowerCase();
  if (a.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(a.email)) missing.push('a valid email');
  if (missing.length) return json({ error: 'Please add: ' + missing.join(', ') + '.' }, 400);
  a.qa = Q.filter(([k]) => a[k]).map(([k, label]) => [label, a[k]]);
  a.budget = a.adbudget; // shown on the admin card

  await sql`CREATE TABLE IF NOT EXISTS kc_apply (id bigserial PRIMARY KEY, created_at timestamptz NOT NULL DEFAULT now(), email text, name text, business text, answers jsonb NOT NULL, source text)`;
  const source = clean(b.source, 120) || null;
  await sql`INSERT INTO kc_apply (email, name, business, answers, source) VALUES (${a.email}, ${a.name}, ${a.business}, ${JSON.stringify(a)}::jsonb, ${source})`;

  if (process.env.RESEND_API_KEY) {
    const html = `<div style="font-family:Helvetica,Arial,sans-serif;font-size:15px;color:#17183B"><p><b>Huncho Gadgets sent their answers</b></p><table cellpadding="6" style="border-collapse:collapse">${a.qa.map(([k, v]) => `<tr><td style="vertical-align:top;color:#5A5C80">${esc(k)}</td><td style="white-space:pre-wrap"><b>${esc(v)}</b></td></tr>`).join('')}</table></div>`;
    try {
      const r = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'content-type': 'application/json' },
        body: JSON.stringify({
          from: process.env.EMAIL_FROM || 'Koko Chidozie <hello@kokochidozie.com>',
          to: [process.env.APPLY_NOTIFY || 'hello@kokochidozie.com'], reply_to: a.email,
          subject: 'Huncho Gadgets sent their answers', html
        })
      });
      if (!r.ok) throw new Error('resend ' + r.status);
    } catch (e) { await note('email_fail', `huncho form notify for ${a.email}: ${e.message}`.slice(0, 300)); }
  }
  return json({ ok: true });
}
