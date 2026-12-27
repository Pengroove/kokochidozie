import { sql } from './db.js';

// Koko's blog: short or long thoughts, written as plain text in the admin.
export const SITE = 'https://www.kokochidozie.com';
export const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

let ready;
export function ensureThoughts() {
  ready ||= (async () => {
    await sql`CREATE TABLE IF NOT EXISTS kc_thoughts (
      id TEXT PRIMARY KEY, slug TEXT UNIQUE NOT NULL, title TEXT NOT NULL DEFAULT '', body TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'draft', publish_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(), updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )`;
    await sql`CREATE TABLE IF NOT EXISTS kc_thought_images (id TEXT PRIMARY KEY, mime TEXT NOT NULL, data TEXT NOT NULL, at TIMESTAMPTZ NOT NULL DEFAULT now())`;
  })().catch((e) => { ready = undefined; throw e; });
  return ready;
}
// A scheduled thought is simply one whose time hasn't come yet, so nothing has to run for it to go out.
export const liveThoughts = () => sql`SELECT id, slug, title, body, publish_at, updated_at FROM kc_thoughts
  WHERE status = 'published' AND publish_at <= now() ORDER BY publish_at DESC LIMIT 300`;

const plainText = (b) => String(b).replace(/^!\[.*?\]\(.*?\)$/gm, '').replace(/^#+ |^[-*] |^> /gm, '').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/\*\*/g, '').replace(/\s+/g, ' ').trim();
const cut = (s, n) => (s.length <= n ? s : s.slice(0, n).replace(/\s+\S*$/, '') + '…');
// With no title, the first line of words stands in for one.
const plainFirst = (b) => String(b).split('\n').find((l) => plainText(l)) || '';
export const nameOf = (t) => t.title || cut(plainText(plainFirst(t.body)), 60) || 'A thought';
export const summary = (t, n = 155) => cut(plainText(t.body), n);
export const slugify = (s) => String(s).toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').slice(0, 70).replace(/^-+|-+$/g, '');

// The few things he can type: blank line = new paragraph, ## heading, - list, > quote, **bold**, [words](link), a photo.
// Everything is escaped first, so nothing typed or pasted can run as code.
const okLink = (u) => /^(https?:\/\/|\/(?!\/)|mailto:)/i.test(u);
function inline(s) {
  const keep = []; const hold = (h) => `\u0000${keep.push(h) - 1}\u0000`;
  const a = (u, t) => `<a href="${esc(u)}"${/^http/i.test(u) && !u.startsWith(SITE) ? ' target="_blank" rel="noopener"' : ''}>${t}</a>`;
  s = String(s).replace(/\u0000/g, '')
    .replace(/\[([^\]\n]{1,300})\]\(([^)\s]{1,600})\)/g, (m, t, u) => (okLink(u) ? hold(a(u, esc(t))) : m))
    .replace(/https?:\/\/[^\s<]{3,600}/g, (u) => { const e = /[.,!?;:)]+$/.exec(u); const c = e ? u.slice(0, -e[0].length) : u; return hold(a(c, esc(c.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '')))) + (e ? e[0] : ''); });
  return esc(s).replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>').replace(/\u0000(\d+)\u0000/g, (_, i) => keep[i]).replace(/\n/g, '<br>');
}
export function bodyHtml(body, h = 'h2') {
  return String(body || '').replace(/\r/g, '').trim().split(/\n\s*\n/).map((b) => {
    b = b.replace(/^\n+|\s+$/g, ''); if (!b) return '';
    const img = /^!\[([^\]\n]*)\]\((\/api\/thought-image\?id=[a-z0-9-]{8,60})\)$/.exec(b);
    if (img) return `<figure><img src="${esc(img[2])}" alt="${esc(img[1])}" loading="lazy"></figure>`;
    const hd = /^##? ([^\n]+)$/.exec(b); if (hd) return `<${h}>${inline(hd[1])}</${h}>`;
    const L = b.split('\n');
    if (L.every((l) => /^[-*] /.test(l))) return `<ul>${L.map((l) => `<li>${inline(l.slice(2))}</li>`).join('')}</ul>`;
    if (L.every((l) => /^>/.test(l))) return `<blockquote>${inline(L.map((l) => l.replace(/^> ?/, '')).join('\n'))}</blockquote>`;
    return `<p>${inline(b)}</p>`;
  }).join('\n');
}

const day = (d) => new Date(d).toLocaleDateString('en-GB', { timeZone: 'Africa/Lagos', day: 'numeric', month: 'long', year: 'numeric' });
function page({ title, desc, path, main, index = true, ld = '', image = '' }) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
${index ? '' : '<meta name="robots" content="noindex">\n'}<link rel="canonical" href="${esc(SITE + path)}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${esc(SITE + path)}">
<meta property="og:type" content="${ld ? 'article' : 'website'}">
<meta property="og:image" content="${esc(SITE + (image || '/og-home.png?v=2'))}">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#FFFFFF">
<link rel="icon" href="/favicon.ico" sizes="48x48">
<link rel="icon" type="image/png" sizes="192x192" href="/icon-192.png">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&amp;family=Figtree:wght@400;500;600;700;800&amp;display=swap" rel="stylesheet">
<link rel="stylesheet" href="/thoughts.css">
<link rel="stylesheet" href="/type.css">
${ld}</head>
<body>
<div class="wrap">
<header class="top"><a class="logo" href="/">koko.</a><a class="pillbtn" href="/letstalk">Book a call</a></header>
${main}
<footer class="end"><a href="/">Home</a><a href="/thoughts">All thoughts</a><a href="https://x.com/kokochidozie" target="_blank" rel="noopener">X</a></footer>
</div>
<script src="/t.js" defer></script>
</body>
</html>`;
}
const stamp = (t, link) => `<time datetime="${new Date(t.publish_at).toISOString()}">${link ? `<a href="/thoughts/${esc(t.slug)}">${day(t.publish_at)}</a>` : day(t.publish_at)}</time>`;
const LONG = 700;

export function listPage(posts) {
  const items = posts.map((t) => {
    const long = plainText(t.body).length > LONG, url = `/thoughts/${esc(t.slug)}`;
    return `<article class="th">${stamp(t, true)}
${t.title ? `<h2><a href="${url}">${esc(t.title)}</a></h2>` : ''}
<div class="txt">${long ? `<p>${esc(summary(t, 320))}</p>` : bodyHtml(t.body, 'h3')}</div>
${long ? `<a class="more" href="${url}" aria-label="Keep reading ${esc(nameOf(t))}">Keep reading</a>` : ''}</article>`;
  }).join('\n');
  return page({ title: 'Thoughts | Koko Chidozie', desc: "What's on my mind: business, marketing, the things I'm building and life in general.", path: '/thoughts', index: posts.length > 0,
    main: `<main><h1 class="serif">Thoughts</h1>
<p class="lede">What's on my mind. Business, marketing, the things I'm building and life in general.</p>
${items || '<p class="none">Nothing here yet. I\'m writing the first one.</p>'}</main>` });
}
export function thoughtPage(t, others = [], preview = false) {
  const name = nameOf(t), path = '/thoughts/' + t.slug, img = (/\/api\/thought-image\?id=[a-z0-9-]+/.exec(t.body) || [])[0] || '';
  const data = { '@context': 'https://schema.org', '@type': 'BlogPosting', headline: name, datePublished: new Date(t.publish_at).toISOString(), dateModified: new Date(Math.max(new Date(t.updated_at || t.publish_at), new Date(t.publish_at))).toISOString(),
    author: { '@type': 'Person', name: 'Koko Chidozie', url: SITE }, mainEntityOfPage: SITE + path, ...(img ? { image: SITE + img } : {}) };
  return page({ title: `${name} | Koko Chidozie`, desc: summary(t) || name, path, image: img, index: !preview,
    ld: `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>\n`,
    main: `<main><article class="th one">${stamp(t)}
<h1 class="serif${t.title ? '' : ' sr'}">${esc(name)}</h1>
<div class="txt">${bodyHtml(t.body)}</div></article>
${others.length ? `<section class="also" aria-label="More thoughts"><h2>More thoughts</h2>${others.slice(0, 3).map((o) => `<a class="row" href="/thoughts/${esc(o.slug)}"><b>${esc(nameOf(o))}</b><span>${day(o.publish_at)}</span></a>`).join('')}</section>` : ''}</main>` });
}
export const missingPage = () => page({ title: 'Not found | Koko Chidozie', desc: 'That thought is not here.', path: '/thoughts', index: false,
  main: '<main><h1 class="serif">That one isn\'t here</h1><p class="lede">It may have moved, or I took it down.</p><p><a class="more" href="/thoughts">See all thoughts</a></p></main>' });
