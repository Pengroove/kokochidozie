import '../lib/mailguard.js';
import { sql, json, clean, note } from '../lib/db.js';
import { QUESTIONS, shown, problems } from '../inquiry-questions.js';

// The "Work with me" form (/work-with-me). Saves every answer, then emails Koko a copy.
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export async function POST(request) {
  let b = {};
  try { b = await request.json(); } catch { return json({ error: 'Something went wrong. Please try again.' }, 400); }
  if (b.website_url) return json({ ok: true }); // spam trap
  const raw = b.answers || {}, a = { form: 'inquiry' };
  for (const q of QUESTIONS) {
    const v = raw[q.id];
    a[q.id] = q.type === 'many' ? (Array.isArray(v) ? q.options.filter((o) => v.includes(o)) : [])
      : q.type === 'one' ? (q.options.includes(v) ? v : '')
      : String(v ?? '').replace(/\r/g, '').trim().slice(0, q.type === 'long' ? 2000 : 300);
    if (!shown(q, a)) a[q.id] = q.type === 'many' ? [] : '';
  }
  a.email = a.email.toLowerCase();
  const bad = problems(a);
  if (bad.length) return json({ error: 'Please answer every question marked *.' }, 400);

  await sql`CREATE TABLE IF NOT EXISTS kc_apply (id bigserial PRIMARY KEY, created_at timestamptz NOT NULL DEFAULT now(), email text, name text, business text, answers jsonb NOT NULL, source text)`;
  const source = clean(b.source, 120) || null;
  const business = a.business.split('\n')[0].slice(0, 120);
  await sql`INSERT INTO kc_apply (email, name, business, answers, source) VALUES (${a.email}, ${a.name}, ${business}, ${JSON.stringify(a)}::jsonb, ${source})`;

  if (process.env.RESEND_API_KEY) {
    const rows = QUESTIONS.filter((q) => shown(q, a)).map((q, i) => [`${i + 1}. ${q.label}`, Array.isArray(a[q.id]) ? a[q.id].join(', ') : a[q.id] || '-']);
    rows.push(['Came from', source || 'Direct']);
    const html = `<div style="font-family:Helvetica,Arial,sans-serif;font-size:15px;color:#17183B"><p><b>New "Work with me" inquiry</b></p>${rows.map(([k, v]) => `<p style="margin:0 0 12px"><span style="color:#5A5C80;font-size:13px">${esc(k)}</span><br><b>${esc(v).replace(/\n/g, '<br>')}</b></p>`).join('')}</div>`;
    try {
      const r = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'content-type': 'application/json' },
        body: JSON.stringify({
          from: process.env.EMAIL_FROM || 'Koko Chidozie <hello@kokochidozie.com>',
          to: [process.env.APPLY_NOTIFY || 'hello@kokochidozie.com'], reply_to: a.email,
          subject: `New inquiry: ${business || a.name}`, html
        })
      });
      if (!r.ok) throw new Error('resend ' + r.status);
    } catch (e) { await note('email_fail', `inquiry notify for ${a.email}: ${e.message}`.slice(0, 300)); }
  }
  return json({ ok: true });
}
