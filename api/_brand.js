import '../lib/mailguard.js';
import { sql, json, clean, note } from '../lib/db.js';

// The brand strategy form (/brand-strategy). Saves into the same table as the /ecommerce form
// (marked form: 'brand') so it shows under Website enquiries in the admin, then emails Koko a copy.
const HEARD = ['Social media', 'Someone referred me', 'Google search', 'Other'];
const STAGES = ['A new brand', 'An existing brand'];
const KINDS = ['Ongoing monthly support', 'A one-off project', "I'm not sure yet"];
const STARTS = ['Immediately', 'Within the next month', 'Within the next 2–3 months', "I'm still planning"];

const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pick = (v, list) => (list.includes(v) ? v : '');

export async function POST(request) {
  let b = {};
  try { b = await request.json(); } catch { return json({ error: 'Something went wrong. Please try again.' }, 400); }
  if (b.website_url) return json({ ok: true }); // spam trap
  const a = {
    form: 'brand',
    name: clean(b.name, 100), email: clean(b.email, 160).toLowerCase(), phone: clean(b.phone, 40),
    heard: pick(b.heard, HEARD), heard_other: clean(b.heard_other, 200),
    stage: pick(b.stage, STAGES), business: clean(b.brand, 120),
    social: clean(b.social, 600), what: clean(b.what, 2000), industry: clean(b.industry, 120),
    story: clean(b.story, 2000), audience: clean(b.audience, 2000), perception: clean(b.perception, 2000),
    before: clean(b.before, 2000), challenge: clean(b.challenge, 2000), help: clean(b.help, 2000),
    kind: pick(b.kind, KINDS), start: pick(b.start, STARTS), budget: clean(b.budget, 120)
  };
  const missing = [];
  if (!a.name) missing.push('your name');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(a.email)) missing.push('a valid email');
  if (a.phone.replace(/\D/g, '').length < 7) missing.push('a phone or WhatsApp number');
  if (!a.heard) missing.push('how you heard about me');
  if (!a.stage) missing.push('new or existing brand');
  if (!a.social) missing.push('your links');
  if (!a.what) missing.push('what your brand sells');
  if (!a.industry) missing.push('your industry');
  ['story', 'audience', 'perception', 'before', 'challenge', 'help'].forEach((k) => { if (!a[k]) missing.push('question ' + ({ story: 10, audience: 11, perception: 12, before: 13, challenge: 14, help: 15 })[k]); });
  if (!a.kind) missing.push('ongoing or one-off');
  if (!a.start) missing.push('when you want to start');
  if (!a.budget) missing.push('your budget');
  if (missing.length) return json({ error: 'Please add ' + missing.join(', ') + '.' }, 400);

  await sql`CREATE TABLE IF NOT EXISTS kc_apply (id bigserial PRIMARY KEY, created_at timestamptz NOT NULL DEFAULT now(), email text, name text, business text, answers jsonb NOT NULL, source text)`;
  const source = clean(b.source, 120) || null;
  await sql`INSERT INTO kc_apply (email, name, business, answers, source) VALUES (${a.email}, ${a.name}, ${a.business || a.name}, ${JSON.stringify(a)}::jsonb, ${source})`;

  if (process.env.RESEND_API_KEY) {
    const rows = [
      ['Name', a.name], ['Email', a.email], ['Phone / WhatsApp', a.phone],
      ['Heard about you', a.heard + (a.heard === 'Other' && a.heard_other ? ': ' + a.heard_other : '')],
      ['New or existing', a.stage], ['Brand', a.business || '(none given)'], ['Links', a.social],
      ['What they sell', a.what], ['Industry', a.industry], ['Story, values, goals', a.story],
      ['Competitors and customers', a.audience], ['How they want to be seen', a.perception],
      ['Worked with someone before', a.before], ['Biggest challenge', a.challenge], ['Wants help with', a.help],
      ['Ongoing or one-off', a.kind], ['Start', a.start], ['Budget', a.budget], ['Came from', source || 'Direct']
    ];
    const html = `<div style="font-family:Helvetica,Arial,sans-serif;font-size:15px;color:#17183B"><p><b>New brand strategy form</b></p><table cellpadding="6" style="border-collapse:collapse">${rows.map(([k, v]) => `<tr><td style="vertical-align:top;color:#5A5C80;white-space:nowrap">${esc(k)}</td><td style="white-space:pre-wrap"><b>${esc(v)}</b></td></tr>`).join('')}</table></div>`;
    try {
      const r = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'content-type': 'application/json' },
        body: JSON.stringify({
          from: process.env.EMAIL_FROM || 'Koko Chidozie <hello@kokochidozie.com>',
          to: [process.env.APPLY_NOTIFY || 'hello@kokochidozie.com'], reply_to: a.email,
          subject: `New brand strategy form: ${a.business || a.name}`, html
        })
      });
      if (!r.ok) throw new Error('resend ' + r.status);
    } catch (e) { await note('email_fail', `brand form notify for ${a.email}: ${e.message}`.slice(0, 300)); }
  }
  return json({ ok: true });
}
