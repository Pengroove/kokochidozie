import { sql, ensureTables, json, clean } from '../lib/db.js';
import { REASONS } from '../lib/reasons.js';

const SITE = 'https://www.kokochidozie.com';
const okRef = (k, r) => (k === 'booking' ? /^kc_[a-f0-9]{20}$/.test(r) : /^[A-Za-z0-9_-]{6,64}$/.test(r));

// Saves why someone didn't finish booking. POST is used by the booking page and by the page below.
export async function POST(request) {
  let b = {};
  try { b = await request.json(); } catch { return json({ error: 'Bad request' }, 400); }
  const kind = b.kind === 'lead' ? 'lead' : 'booking', ref = String(b.ref || ''), reason = String(b.reason || '');
  if (!REASONS[reason] || !okRef(kind, ref)) return json({ error: 'Bad request' }, 400);
  await ensureTables();
  const note = clean(b.note, 500) || null, via = b.via === 'email' ? 'email' : 'page';
  const recent = await sql`SELECT id FROM kc_reasons WHERE kind = ${kind} AND ref = ${ref} AND at > now() - interval '1 day' ORDER BY at DESC LIMIT 1`;
  if (recent[0]) await sql`UPDATE kc_reasons SET reason = ${reason}, note = COALESCE(${note}, note), at = now() WHERE id = ${recent[0].id}`;
  else await sql`INSERT INTO kc_reasons (kind, ref, reason, note, via) VALUES (${kind}, ${ref}, ${reason}, ${note}, ${via})`;
  return json({ ok: true });
}

// GET is the one-tap link in follow-up emails. The page saves the answer with a script rather than on load,
// so email security scanners that open links don't record fake answers.
export async function GET(request) {
  const u = new URL(request.url);
  const kind = u.searchParams.get('k') === 'lead' ? 'lead' : 'booking', ref = u.searchParams.get('id') || '', reason = u.searchParams.get('r') || '';
  const valid = REASONS[reason] && okRef(kind, ref);
  const back = kind === 'booking' && valid ? `${SITE}/api/resume?ref=${encodeURIComponent(ref)}` : `${SITE}/letstalk`;
  const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Thanks · Koko Chidozie</title></head>
<body style="margin:0;min-height:100vh;background:#BFE1FF;color:#17183B;font:17px/1.55 system-ui,sans-serif;display:grid;place-items:center;padding:20px">
<main style="width:min(480px,100%);background:#fff;border:2px solid #17183B;border-radius:22px;padding:28px;box-shadow:6px 6px 0 #17183B">
<h1 style="margin:0 0 8px;font-size:28px">Thanks for telling me</h1>
<p style="margin:0 0 14px">You said: <strong>${valid ? esc(REASONS[reason]) : 'something else'}</strong>.</p>
<label for="n" style="display:block;font-weight:700;font-size:15px;margin:0 0 6px">Anything you'd like to add? (optional)</label>
<textarea id="n" maxlength="500" style="width:100%;box-sizing:border-box;min-height:90px;font:inherit;font-size:16px;border:2px solid #17183B;border-radius:12px;padding:10px 12px;margin:0 0 12px"></textarea>
<button id="s" style="font:inherit;font-weight:800;border:2px solid #17183B;border-radius:999px;background:#2E45F5;color:#FFFFFF;padding:10px 20px;cursor:pointer;box-shadow:3px 3px 0 #17183B">Send</button>
<p id="ok" style="display:none;margin:12px 0 0;font-weight:700">Got it. I'll read this myself.</p>
<p style="margin:18px 0 0;font-size:15px">Still keen? <a href="${back}" style="color:#2E45F5">Finish booking</a></p>
</main>
<script>
var body = ${JSON.stringify({ kind, ref, reason, via: 'email' })};
function save(note) { return fetch('/api/why', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(Object.assign({}, body, note ? { note: note } : {})) }); }
${valid ? 'save();' : ''}
document.getElementById('s').onclick = function () { var t = document.getElementById('n').value.trim(); if (!t) return; save(t).then(function () { document.getElementById('ok').style.display = 'block'; }); };
</script></body></html>`;
  return new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } });
}
