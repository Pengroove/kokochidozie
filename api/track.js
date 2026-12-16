import { sql, ensureTables, json, classify, clean, geo } from '../lib/db.js';
import { botKind } from '../lib/bots.js';

// Records one page visit with where it came from.
export async function POST(request) {
  let b = {};
  try { b = await request.json(); } catch { return json({ ok: false }, 400); }
  const ua = request.headers.get('user-agent') || '';
  const bot = botKind(ua, { wd: b.wd });
  if (bot) {
    // Bots never count as visitors. We just log them so the admin can show how many came.
    try {
      await ensureTables();
      await sql`INSERT INTO kc_bots (kind, name, path, country) VALUES (${bot.kind}, ${clean(bot.name, 40)}, ${clean(b.path, 120)}, ${geo(request).country})`;
      if (Math.random() < 0.02) await sql`DELETE FROM kc_bots WHERE ts < now() - interval '90 days'`;
    } catch (e) { console.error('bot log failed', e?.message); }
    return json({ ok: true, skipped: true });
  }
  const source = classify(b.utm_source, b.ref);
  try {
    await ensureTables();
    const g = geo(request);
    const device = /iPad|Tablet/i.test(ua) ? 'Tablet' : /Mobi|Android|iPhone/i.test(ua) ? 'Mobile' : 'Desktop';
    await sql`INSERT INTO kc_visits (vid, source, campaign, path, country, city, device)
              VALUES (${clean(b.vid, 40)}, ${source}, ${clean(b.utm_campaign, 80) || null}, ${clean(b.path, 120)}, ${g.country}, ${g.city}, ${device})`;
    if (Math.random() < 0.02) {
      await sql`DELETE FROM kc_visits WHERE ts < now() - interval '90 days'`;
      await sql`DELETE FROM kc_events WHERE ts < now() - interval '90 days'`;
      await sql`DELETE FROM kc_engage WHERE ts < now() - interval '90 days'`;
      await sql`DELETE FROM kc_human WHERE ts < now() - interval '90 days'`;
      await sql`DELETE FROM kc_live WHERE last_seen < now() - interval '1 day'`;
    }
  } catch (e) {
    console.error('track failed', e);
    return json({ ok: false, source }, 500);
  }
  return json({ ok: true, source });
}
