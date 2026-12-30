import { ensureThoughts, liveThoughts, listPage, thoughtPage, missingPage, nameOf, summary } from '../lib/thoughts.js';

// Kept at the edge for a minute, so a scheduled thought shows up within about a minute of its time.
const LIVE = 'public, max-age=0, s-maxage=60';
const html = (body, status, cache) => new Response(body, { status, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': cache } });
const data = (b, cache) => new Response(JSON.stringify(b), { headers: { 'content-type': 'application/json', 'cache-control': cache } });

// /thoughts, /thoughts/<slug>, and ?latest=1 for the homepage.
export async function GET(request) {
  const url = new URL(request.url), latest = url.searchParams.get('latest');
  let slug = url.searchParams.get('slug') || (/^\/thoughts\/([^/]+)/.exec(url.pathname) || [])[1] || '';
  try { slug = decodeURIComponent(slug); } catch {}
  try {
    await ensureThoughts();
    const posts = await liveThoughts();
    if (latest) return data({ posts: posts.slice(0, 3).map((t) => ({ slug: t.slug, name: nameOf(t), text: summary(t, 120), at: t.publish_at, titled: !!t.title })) }, LIVE);
    if (!slug) return html(listPage(posts), 200, LIVE);
    const t = posts.find((p) => p.slug === slug);
    return t ? html(thoughtPage(t, posts.filter((p) => p !== t)), 200, LIVE) : html(missingPage(), 404, 'no-store');
  } catch (e) {
    console.error('thoughts failed', e?.message);
    if (latest) return data({ posts: [] }, 'no-store');
    return html('<!DOCTYPE html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Back in a minute</title><p style="font:18px system-ui;padding:40px">This page didn\'t load. Please try again in a minute.</p>', 503, 'no-store');
  }
}
