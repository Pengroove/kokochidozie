import { ensureThoughts, liveThoughts, esc, SITE } from '../lib/thoughts.js';

// The list of pages for Google. New thoughts are added by themselves.
export async function GET() {
  let posts = [], ok = true;
  try { await ensureThoughts(); posts = await liveThoughts(); } catch (e) { ok = false; console.error('sitemap failed', e?.message); }
  const row = (p, mod) => `  <url><loc>${esc(SITE + p)}</loc>${mod ? `<lastmod>${new Date(mod).toISOString()}</lastmod>` : ''}</url>`;
  const rows = ['/', '/letstalk', '/chat'].map((p) => row(p));
  if (posts.length) rows.push(row('/thoughts', posts[0].publish_at), ...posts.map((t) => row('/thoughts/' + t.slug, Math.max(new Date(t.updated_at), new Date(t.publish_at)))));
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${rows.join('\n')}\n</urlset>\n`,
    { headers: { 'content-type': 'application/xml; charset=utf-8', 'cache-control': ok ? 'public, max-age=0, s-maxage=600' : 'no-store' } });
}
