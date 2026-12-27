import './mailguard.js';
import { Bachs } from '@bachs/sdk';
import { sql, note } from './db.js';
import { results } from './seo-message.js';

// Saves every website check, decides what a visitor may see, and handles payment for the full report.
export const SEO_PRICE = 35000;
export const RECHECKS = 3;
const SITE = 'https://www.kokochidozie.com';
export const reportLink = (id) => `${SITE}/seo-report?id=${id}`;
export const goodId = (id) => /^[a-f0-9]{32}$/.test(String(id || ''));

let ready;
export function ensureSeo() {
  ready ||= (async () => {
    await sql`CREATE TABLE IF NOT EXISTS kc_meta (key TEXT PRIMARY KEY, value TEXT, at TIMESTAMPTZ NOT NULL DEFAULT now())`;
    await sql`CREATE TABLE IF NOT EXISTS kc_seo (
      id TEXT PRIMARY KEY, created_at TIMESTAMPTZ NOT NULL DEFAULT now(), ip TEXT,
      url TEXT NOT NULL, host TEXT, business TEXT, sell TEXT, place TEXT, price NUMERIC, currency TEXT, email TEXT, source TEXT,
      audit JSONB, ai JSONB, ai_started TIMESTAMPTZ, written JSONB, full_started TIMESTAMPTZ,
      unlocked_at TIMESTAMPTZ, unlocked_by TEXT, checkout_id TEXT, rechecks INT NOT NULL DEFAULT 0, before JSONB, emails JSONB NOT NULL DEFAULT '{}'::jsonb
    )`;
    await sql`ALTER TABLE kc_seo ADD COLUMN IF NOT EXISTS rival JSONB, ADD COLUMN IF NOT EXISTS edits INT NOT NULL DEFAULT 0`;
    await sql`CREATE INDEX IF NOT EXISTS kc_seo_at ON kc_seo (created_at)`;
  })().catch((e) => { ready = undefined; throw e; });
  return ready;
}
export const getRow = async (id) => (await sql`SELECT * FROM kc_seo WHERE id = ${id}`)[0] || null;
export const bizOf = (r) => ({ url: r.url, business: r.business || '', sell: r.sell || '', place: r.place || '' });
// AI answers are only promised on the page while they are working. A later success switches the promise back on.
export const aiWorks = async () => { const r = await sql`SELECT key, at FROM kc_meta WHERE key IN ('seo_ai_error', 'seo_ai_ok')`; const t = (k) => +new Date(r.find((x) => x.key === k)?.at || 0); return t('seo_ai_ok') >= t('seo_ai_error'); };
export const selling = async () => (await sql`SELECT value FROM kc_meta WHERE key = 'seo_selling'`)[0]?.value === 'on';

export async function unlock(id, by) {
  const r = await sql`UPDATE kc_seo SET unlocked_at = now(), unlocked_by = ${by} WHERE id = ${id} AND unlocked_at IS NULL RETURNING *`;
  if (r[0] && by === 'paid') await mail(r[0], 'paid');
}

const PAID = new Set(['completed', 'complete', 'paid', 'succeeded', 'success', 'accepted', 'overpaid']);
export async function confirmSeo(row) {
  if (row.unlocked_at || !row.checkout_id || !process.env.BACHS_SECRET_KEY) return !!row.unlocked_at;
  const s = await new Bachs({ apiKey: process.env.BACHS_SECRET_KEY }).checkoutSessions.get(row.checkout_id);
  const ok = PAID.has(String(s.payment_status || '').toLowerCase()) || PAID.has(String(s.charge?.status || '').toLowerCase()) || (String(s.status).toLowerCase() === 'completed' && s.completed_at);
  if (ok) await unlock(row.id, 'paid');
  return Boolean(ok);
}
export async function payLink(row) {
  const s = await new Bachs({ apiKey: process.env.BACHS_SECRET_KEY }).checkoutSessions.create({
    pricing: { currency: 'NGN', amount: SEO_PRICE.toFixed(2) }, customer: { email: row.email, name: row.business },
    success_url: `${SITE}/seo-report?id=${row.id}&paid=1`, cancel_url: reportLink(row.id),
    reference: 'kcs_' + row.id, metadata: { seo_id: row.id, product: 'Full website report' }
  }, { idempotencyKey: `kcs_${row.id}_${Math.floor(Date.now() / 36e5)}` });
  await sql`UPDATE kc_seo SET checkout_id = ${s.checkout_id} WHERE id = ${row.id}`;
  return s.checkout_url;
}

const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export async function mail(row, kind) {
  if (!process.env.RESEND_API_KEY || !row.email) return;
  const got = await sql`UPDATE kc_seo SET emails = emails || jsonb_build_object(${kind}::text, now()) WHERE id = ${row.id} AND NOT (emails ? ${kind}) RETURNING id`;
  if (!got.length) return;
  const m = kind === 'paid'
    ? { subject: 'Your full website report', body: `<p>Hi,</p><p>Thanks, your payment for the full report on <b>${esc(row.host)}</b> is confirmed.</p><p>It has every fix written out for you. Keep this email, the link is how you get back to it. Once you've made the changes, open it again and tap "Check my site again".</p>` }
    : results(row, reportLink(row.id));
  try {
    const r = await fetch('https://api.resend.com/emails', { method: 'POST', headers: { authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'content-type': 'application/json' },
      body: JSON.stringify({ from: process.env.EMAIL_FROM || 'Koko Chidozie <hello@kokochidozie.com>', reply_to: process.env.EMAIL_REPLY_TO || 'hello@kokochidozie.com', to: [row.email], subject: m.subject,
        html: `<!doctype html><html><body style="margin:0;background:#FFFFFF;color:#17183B;font-family:Helvetica,Arial,sans-serif;font-size:16px;line-height:1.6">${m.preview ? `<div style="display:none;max-height:0;overflow:hidden">${esc(m.preview)}</div>` : ''}<div style="max-width:600px;margin:0 auto;padding:28px 20px">${m.body}${kind === 'paid' ? `<p style="margin:26px 0"><a href="${reportLink(row.id)}" style="display:inline-block;background:#FFD84D;color:#17183B;font-weight:700;text-decoration:none;padding:13px 24px;border-radius:999px;border:2px solid #17183B">Open my report</a></p>` : '<p style="margin:28px 0 0">If you get stuck on any of it, reply to this email and I\'ll help.</p>'}<p>Koko</p></div></body></html>` }) });
    if (!r.ok) throw new Error('resend ' + r.status);
  } catch (e) {
    await sql`UPDATE kc_seo SET emails = emails - ${kind}::text WHERE id = ${row.id}`;
    await note('email_fail', `website check ${kind}: ${e.message}`.slice(0, 300));
  }
}

// A short reason code only, never the full message.
const whyCode = (w) => (/"type":\s*"([a-z_]{3,60})"/.exec(w || '') || / (\d{3}) /.exec(w || '') || [, w === 'no token' ? 'no_token' : 'unknown'])[1];

// What the browser gets. Until the report is unlocked, the fixes never leave the server.
export function view(row, sellingOn, aiOn = true) {
  const a = row.audit, open = !!row.unlocked_at, ai = row.ai;
  const list = a.found.map((f, i) => open || i < 3 ? f : { ...f, fix: null, pages: [] });
  const old = open && Array.isArray(row.before) ? row.before : null, now = new Set(a.found.map((f) => f.id));
  return {
    id: row.id, host: row.host, business: row.business, sell: row.sell, place: row.place, price: Number(row.price) || 0, currency: row.currency || 'NGN',
    ready: !!(row.sell && row.place), mailed: !!row.email, searches: a.searches || [], aiOn, total: a.total || 0, passed: a.passed || 0, access: a.access || null, stats: a.stats || null, rival: row.rival || null,
    listings: a.pages.slice(0, 6).map((p) => ({ url: p.url, title: p.title, desc: p.desc })), words: a.pages[0].words, reads: a.pages[0].text.slice(0, 360),
    at: a.at, read: a.read, platform: a.platform, good: a.good, found: list, open, selling: sellingOn, full: SEO_PRICE,
    fixed: old ? old.filter((f) => !now.has(f.id)).map((f) => f.title) : null,
    ai: ai ? (ai.ok ? { ...ai, byQ: ai.byQ, others: open ? ai.others : ai.others.slice(0, 3), sites: open ? ai.sites : ai.sites.slice(0, 2), moreSites: open ? 0 : Math.max(0, ai.sites.length - 2) } : Date.now() - new Date(row.ai_started || 0) > 6e5 ? null : { ok: false, code: whyCode(ai.why) }) : null,
    written: open ? row.written : null, rechecksLeft: open ? Math.max(0, RECHECKS - row.rechecks) : 0
  };
}
