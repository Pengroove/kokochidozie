import '../lib/mailguard.js';
import { sql, json, clean, note } from '../lib/db.js';
import { allowed } from '../lib/auth.js';

// GET (admin only): the latest enquiries for the admin's Clients tab.
export async function GET(request) {
  if (!allowed(request)) return json({ error: 'Wrong password' }, 401);
  await sql`CREATE TABLE IF NOT EXISTS kc_apply (id bigserial PRIMARY KEY, created_at timestamptz NOT NULL DEFAULT now(), email text, name text, business text, answers jsonb NOT NULL, source text)`;
  return json({ items: await sql`SELECT created_at, answers, source FROM kc_apply ORDER BY created_at DESC LIMIT 200` });
}

// The e-commerce website enquiry form (/ecommerce). Saves every answer, then emails Koko a copy.
const ORDERS = ['WhatsApp or Instagram DMs', 'Through an existing website', 'Through a marketplace', 'A combination of these', 'Other'];
const WANTS = ['A new e-commerce website', 'Order notifications and backend integration', 'Order tracking and delivery updates for customers', 'Post-purchase email flows', 'Website SEO', 'All of the above'];
const PLATFORMS = ['Klaviyo', 'Mailchimp', 'Brevo', 'MailerLite', 'Shopify Email', 'Another platform', "I don't currently use an email marketing platform"];
const LISTS = ['Yes, and I actively send emails', "Yes, but I haven't started sending emails consistently", 'I have customer emails but no organised email list', 'No, and I need help building one'];
const BUDGETS = ['₦600,000–₦700,000', '₦700,001–₦1,000,000', '₦1,000,001–₦1,500,000', '₦1,500,001–₦2,500,000', "I'm still figuring out my budget"];
const STARTS = ['Immediately', 'Within the next month', 'Within the next 2–3 months', "I'm still planning"];

const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pick = (v, list) => (list.includes(v) ? v : '');

export async function POST(request) {
  let b = {};
  try { b = await request.json(); } catch { return json({ error: 'Something went wrong. Please try again.' }, 400); }
  if (b.website_url) return json({ ok: true }); // spam trap: a hidden field people never see
  const a = {
    name: clean(b.name, 100), business: clean(b.business, 120), email: clean(b.email, 160).toLowerCase(), phone: clean(b.phone, 40),
    social: clean(b.social, 600), bench: String(b.bench || '').replace(/\r/g, '').trim().slice(0, 1000),
    orders: pick(b.orders, ORDERS), orders_other: clean(b.orders_other, 300),
    wants: Array.isArray(b.wants) ? WANTS.filter((w) => b.wants.includes(w)) : [],
    platform: pick(b.platform, PLATFORMS), platform_other: clean(b.platform_other, 120),
    list: pick(b.list, LISTS), budget: pick(b.budget, BUDGETS), start: pick(b.start, STARTS)
  };
  const missing = [];
  if (!a.name) missing.push('your name');
  if (!a.business) missing.push('your business name');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(a.email)) missing.push('a valid email');
  if (a.phone.replace(/\D/g, '').length < 7) missing.push('a phone or WhatsApp number');
  if (!a.social) missing.push('your social link (or what you sell)');
  if (!a.orders) missing.push('how customers order');
  if (!a.wants.length) missing.push('what you would like in place');
  if (!a.platform) missing.push('your email platform');
  if (!a.list) missing.push('your email list');
  if (!a.budget) missing.push('your budget');
  if (!a.start) missing.push('when you want to start');
  if (missing.length) return json({ error: 'Please add ' + missing.join(', ') + '.' }, 400);

  await sql`CREATE TABLE IF NOT EXISTS kc_apply (id bigserial PRIMARY KEY, created_at timestamptz NOT NULL DEFAULT now(), email text, name text, business text, answers jsonb NOT NULL, source text)`;
  const source = clean(b.source, 120) || null;
  await sql`INSERT INTO kc_apply (email, name, business, answers, source) VALUES (${a.email}, ${a.name}, ${a.business}, ${JSON.stringify(a)}::jsonb, ${source})`;

  if (process.env.RESEND_API_KEY) {
    const rows = [
      ['Name', a.name], ['Business', a.business], ['Email', a.email], ['Phone / WhatsApp', a.phone], ['Social / what they sell', a.social],
      ['How customers order', a.orders + (a.orders === 'Other' && a.orders_other ? ': ' + a.orders_other : '')],
      ['Wants in place', a.wants.join(', ')], ['Benchmark websites', a.bench || 'None given'],
      ['Email platform', a.platform + (a.platform === 'Another platform' && a.platform_other ? ': ' + a.platform_other : '')],
      ['Email list', a.list], ['Budget', a.budget], ['Start', a.start], ['Came from', source || 'Direct']
    ];
    const html = `<div style="font-family:Helvetica,Arial,sans-serif;font-size:15px;color:#17183B"><p><b>New e-commerce website enquiry</b></p><table cellpadding="6" style="border-collapse:collapse">${rows.map(([k, v]) => `<tr><td style="vertical-align:top;color:#5A5C80;white-space:nowrap">${esc(k)}</td><td><b>${esc(v).replace(/\n/g, "<br>")}</b></td></tr>`).join('')}</table></div>`;
    try {
      const r = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'content-type': 'application/json' },
        body: JSON.stringify({
          from: process.env.EMAIL_FROM || 'Koko Chidozie <hello@kokochidozie.com>',
          to: [process.env.APPLY_NOTIFY || 'hello@kokochidozie.com'], reply_to: a.email,
          subject: `New website enquiry: ${a.business} (${a.budget})`, html
        })
      });
      if (!r.ok) throw new Error('resend ' + r.status);
    } catch (e) { await note('email_fail', `apply notify for ${a.email}: ${e.message}`.slice(0, 300)); }
  }
  return json({ ok: true });
}
