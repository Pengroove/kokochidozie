import { sql, ensureTables, json } from '../lib/db.js';
import { allowed } from '../lib/auth.js';
import { emailsOn } from '../lib/email.js';

// The Automations tab: is each automatic job running, what each flow has sent, and each paying client's journey.
export async function GET(request) {
  if (!allowed(request)) return json({ error: 'Wrong password' }, 401);
  const days = Math.min(Math.max(parseInt(new URL(request.url).searchParams.get('days') || '30', 10) || 30, 1), 90);
  await ensureTables();
  const [meta, steps, lastBk, lastLd, recent, journeys] = await Promise.all([
    sql`SELECT key, value, at FROM kc_meta WHERE key IN ('cron_hourly','cron_quick','cal_last','cal_unmatched','bachs_last','email_fail','checkout_ok','checkout_error')`,
    sql`SELECT kind, count(*) FILTER (WHERE sent_at > now() - make_interval(days => ${days}))::int AS sent,
          count(opened_at) FILTER (WHERE sent_at > now() - make_interval(days => ${days}))::int AS opened,
          count(clicked_at) FILTER (WHERE sent_at > now() - make_interval(days => ${days}))::int AS clicked,
          max(sent_at) AS last_at
        FROM kc_email_log GROUP BY kind`,
    sql`SELECT e.key AS kind, max(e.value::timestamptz) AS last_at FROM kc_bookings b, jsonb_each_text(b.emails) e WHERE e.value ~ '^[0-9]{4}-' GROUP BY e.key`,
    sql`SELECT e.key AS kind, max(e.value::timestamptz) AS last_at FROM kc_leads l, jsonb_each_text(l.emails) e WHERE e.value ~ '^[0-9]{4}-' GROUP BY e.key`,
    sql`SELECT g.sent_at, g.to_email, g.kind, g.subject, g.opened_at, g.clicked_at, g.bounced_at,
          COALESCE(b.name, l.name) AS name
        FROM kc_email_log g
        LEFT JOIN kc_bookings b ON b.id = g.ref
        LEFT JOIN kc_leads l ON l.vid = g.ref
        ORDER BY g.sent_at DESC LIMIT 40`,
    sql`SELECT id, name, email, product, paid_at, call_at, call_done_at, stage, emails FROM kc_bookings
        WHERE status = 'paid' AND paid_at > now() - make_interval(days => ${Math.max(days, 45)})
        ORDER BY paid_at DESC LIMIT 30`
  ]);
  const last = {};
  for (const r of [...lastBk, ...lastLd, ...steps]) {
    if (r.last_at && (!last[r.kind] || new Date(r.last_at) > new Date(last[r.kind]))) last[r.kind] = r.last_at;
  }
  return json({
    days, emailsOn: emailsOn(),
    meta: Object.fromEntries(meta.map((m) => [m.key, { value: m.value, at: m.at }])),
    steps: Object.fromEntries(steps.map((s) => [s.kind, s])), last, recent, journeys
  });
}
