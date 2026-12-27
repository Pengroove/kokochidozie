// This site never emails a pengroove.com address, whatever the settings or the form says.
// Every email to Resend passes through here: pengroove.com recipients are dropped,
// a pengroove.com reply-to or sender becomes hello@kokochidozie.com,
// and an email left with nobody to go to is not sent.
const BLOCKED = /@([a-z0-9-]+\.)*pengroove\.com\s*>?\s*$/i;
const HOME = 'hello@kokochidozie.com';

function list(v) { return v == null ? [] : Array.isArray(v) ? v : [v]; }

export function cleanEmail(p) {
  const out = { ...p };
  for (const k of ['to', 'cc', 'bcc']) {
    if (out[k] == null) continue;
    const kept = list(out[k]).filter(a => !BLOCKED.test(String(a)));
    if (kept.length) out[k] = kept; else delete out[k];
  }
  if (out.reply_to != null) {
    const r = list(out.reply_to).map(a => BLOCKED.test(String(a)) ? HOME : a);
    out.reply_to = Array.isArray(p.reply_to) ? r : r[0];
  }
  if (out.from && BLOCKED.test(String(out.from))) out.from = `Koko Chidozie <${HOME}>`;
  return out;
}

if (!globalThis.__kcMailGuard) {
  globalThis.__kcMailGuard = true;
  const realFetch = globalThis.fetch;
  globalThis.fetch = async function (url, opts) {
    if (String(url).startsWith('https://api.resend.com/emails') && opts && typeof opts.body === 'string') {
      let p;
      try { p = JSON.parse(opts.body); } catch { return realFetch(url, opts); }
      const many = Array.isArray(p);
      const items = (many ? p : [p]).map(cleanEmail).filter(e => list(e.to).length);
      if (!items.length) {
        return new Response(JSON.stringify({ id: 'skipped_pengroove', skipped: 'pengroove.com address' }),
          { status: 200, headers: { 'content-type': 'application/json' } });
      }
      opts = { ...opts, body: JSON.stringify(many ? items : items[0]) };
    }
    return realFetch(url, opts);
  };
}
