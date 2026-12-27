import { parse } from 'node-html-parser';
import { open, safeUrl } from './seo-fetch.js';
import { searches, cover } from './seo-searches.js';

// Reads a website the way Google and AI tools first see it (the page's own text, before any scripts run)
// and works out what is stopping it from ranking.
const PAGES = 12;
const sq = (s) => String(s || '').replace(/\s+/g, ' ').trim();
const cut = (s, n) => (s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s);
const bare = (h) => String(h).toLowerCase().replace(/^www\./, '');
const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;

export function platformOf(html, headers = {}) {
  if (/cdn\.shopify\.com|Shopify\.theme|x-shopify/i.test(html) || headers['x-shopid']) return 'Shopify';
  if (/wp-content|wp-includes/i.test(html)) return /woocommerce/i.test(html) ? 'WooCommerce' : 'WordPress';
  if (/wixstatic\.com|wix\.com Website Builder/i.test(html)) return 'Wix';
  if (/squarespace\.com|squarespace-cdn/i.test(html)) return 'Squarespace';
  if (/assets\.website-files\.com|data-wf-page/i.test(html)) return 'Webflow';
  if (/getbumpa\.com|bumpa\.shop/i.test(html)) return 'Bumpa';
  if (/_next\/static/i.test(html)) return 'Custom (Next.js)';
  return '';
}

function ldTypes(root) {
  const out = new Set(); let broken = 0;
  const walk = (o) => {
    if (Array.isArray(o)) return o.forEach(walk);
    if (!o || typeof o !== 'object') return;
    [].concat(o['@type'] || []).forEach((t) => out.add(String(t)));
    Object.values(o).forEach(walk);
  };
  root.querySelectorAll('script').forEach((s) => {
    if (!/ld\+json/i.test(s.getAttribute('type') || '')) return;
    try { walk(JSON.parse(s.textContent)); } catch { broken++; }
  });
  root.querySelectorAll('[itemtype]').forEach((e) => { const m = /schema\.org\/(\w+)/i.exec(e.getAttribute('itemtype')); if (m) out.add(m[1]); });
  return { types: [...out], broken };
}

export function readPage(r) {
  const root = parse(r.body, { comment: false, blockTextElements: { script: true, style: true, noscript: true, pre: true } });
  const meta = (n) => { const m = root.querySelectorAll('meta').find((x) => (x.getAttribute('name') || x.getAttribute('property') || '').toLowerCase() === n); return m ? sq(m.getAttribute('content')) : ''; };
  const ld = ldTypes(root);
  const canon = root.querySelectorAll('link').find((l) => /(^|\s)canonical(\s|$)/i.test(l.getAttribute('rel') || ''));
  let canonical = ''; try { if (canon) canonical = new URL(canon.getAttribute('href'), r.url).href; } catch {}
  const links = [], social = new Set();
  root.querySelectorAll('a').forEach((a) => {
    const h = a.getAttribute('href'); if (!h || /^(#|mailto:|tel:|javascript:)/i.test(h)) return;
    let u; try { u = new URL(h, r.url); } catch { return; }
    if (/^https?:$/.test(u.protocol)) { u.hash = ''; links.push(u.href); }
    if (/(^|\.)(instagram|facebook|tiktok|linkedin|youtube|x|twitter)\.com$/i.test(u.hostname) && u.pathname.length > 1 && !/share|intent/.test(u.pathname)) social.add(u.origin + u.pathname);
  });
  const imgs = root.querySelectorAll('img');
  const noAlt = imgs.filter((i) => i.getAttribute('alt') == null).length;
  const title = sq(root.querySelector('title')?.text);
  const h1 = root.querySelectorAll('h1').map((h) => sq(h.text) || sq(h.querySelector('img')?.getAttribute('alt'))).filter(Boolean);
  const scripts = root.querySelectorAll('script').length;
  const viewport = !!meta('viewport');
  const robots = [meta('robots'), meta('googlebot'), String(r.headers['x-robots-tag'] || '')].join(',').toLowerCase();
  const desc = meta('description');
  const siteName = meta('og:site_name');
  const contact = /(\+?234[\s-]?\d{3}|\b0[789]\d{9}\b|tel:|mailto:|wa\.me|whatsapp)/i.test(r.body);
  root.querySelectorAll('script,style,noscript,svg,template').forEach((x) => x.remove());
  const bodyEl = root.querySelector('body') || root;
  // Menu links sit side by side on screen, so they count as separate words.
  bodyEl.querySelectorAll('a,button,li,td,option').forEach((x) => x.insertAdjacentHTML('afterend', ' '));
  bodyEl.querySelectorAll('span').forEach((x) => { if (x.text.trim().length > 3) x.insertAdjacentHTML('afterend', ' '); });
  const text = sq(bodyEl.structuredText);
  return { url: r.url, status: r.status, siteName, title, desc, h1, words: text ? text.split(' ').length : 0, noindex: /noindex|(^|,)\s*none\b/.test(robots), canonical, ld: ld.types, ldBroken: ld.broken,
    imgs: imgs.length, noAlt, viewport, scripts, ttfb: r.ttfb, kb: Math.round(r.body.length / 1024), contact, social: [...social].slice(0, 6), links: [...new Set(links)], text: text.slice(0, 1500), all: text.toLowerCase() };
}

// Is this path blocked for this robot? Longest matching rule wins, and Allow wins a tie, as Google does it.
export function robotsBlocks(txt, agent, path = '/') {
  const groups = []; let cur = null, lastUA = false;
  for (const line of String(txt || '').split(/\r?\n/)) {
    const m = /^\s*([a-z-]+)\s*:\s*(.*?)\s*(#.*)?$/i.exec(line); if (!m) continue;
    const k = m[1].toLowerCase(), v = m[2];
    if (k === 'user-agent') { if (!lastUA) { cur = { ua: [], rules: [] }; groups.push(cur); } cur.ua.push(v.toLowerCase()); lastUA = true; }
    else { lastUA = false; if (cur && (k === 'allow' || k === 'disallow') && v) cur.rules.push([k === 'allow', v]); }
  }
  const a = agent.toLowerCase();
  let hit = groups.filter((g) => g.ua.includes(a)); if (!hit.length) hit = groups.filter((g) => g.ua.includes('*'));
  let best = null;
  for (const [allow, p] of hit.flatMap((g) => g.rules)) {
    // Compared piece by piece rather than as a pattern, so an odd robots.txt can't slow this down.
    const end = p.endsWith('$'); const bits = (end ? p.slice(0, -1) : p).split('*'); let i = 0, ok = path.startsWith(bits[0]); i = bits[0].length;
    for (let b = 1; ok && b < bits.length; b++) { const at = path.indexOf(bits[b], i); if (at < 0) ok = false; else i = at + bits[b].length; }
    if (ok && end && i !== path.length && bits[bits.length - 1] !== '') ok = false;
    if (ok && (!best || p.length > best[1] || (p.length === best[1] && allow))) best = [allow, p.length];
  }
  return best ? !best[0] : false;
}

async function pool(items, n, fn) {
  const out = []; let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => { while (i < items.length) { const k = i++; out[k] = await fn(items[k]); } }));
  return out;
}
const quiet = (p) => p.catch(() => null);

async function sitemapUrls(origin, robotsTxt) {
  const named = [...String(robotsTxt || '').matchAll(/^\s*sitemap\s*:\s*(\S+)/gim)].map((m) => m[1]).filter(safeUrl).slice(0, 3);
  const tries = [...new Set([...named, origin + '/sitemap.xml', origin + '/sitemap_index.xml'])];
  const locs = (x) => [...x.matchAll(/<loc>\s*(?:<!\[CDATA\[)?\s*([^<\]\s]+)/gi)].map((m) => m[1].replace(/&amp;/g, '&'));
  for (const s of tries) {
    const r = await quiet(open(s, { timeout: 8000 }));
    if (!r || r.status !== 200 || !/<(urlset|sitemapindex)/i.test(r.body)) continue;
    let urls = locs(r.body);
    if (/<sitemapindex/i.test(r.body)) {
      const kids = await pool(urls.slice(0, 6), 3, (k) => quiet(open(k, { timeout: 8000 })));
      urls = kids.filter((k) => k && k.status === 200).flatMap((k) => locs(k.body));
    }
    return { found: true, urls: urls.slice(0, 3000) };
  }
  return { found: false, urls: [] };
}

const SKIP = /\.(jpe?g|png|gif|webp|svg|pdf|zip|mp4|css|js|xml|ico)$|\/(cart|checkout|account|login|register|wp-admin|wp-login|policies|privacy|terms|refund|cdn-cgi)\b/i;
const rank = (p) => (/\/(products?|shop|store|collections?|services?|menu|category|product-category)(\/|$)/i.test(p) ? 0 : /about|contact|location/i.test(p) ? 1 : /blog|journal|news|article/i.test(p) ? 2 : 3);

export async function crawl(input) {
  const start = safeUrl(input); if (!start) throw Object.assign(new Error('Please check your website link.'), { user: true });
  let home;
  try { home = await open(start.href, { timeout: 15000 }); }
  catch (e) {
    if (start.protocol === 'https:' && !['ENOTFOUND', 'ENOTPUBLIC', 'EBADURL'].includes(e.code)) home = await quiet(open(start.href.replace(/^https/, 'http'), { timeout: 15000 }));
    if (!home) throw Object.assign(new Error(e.code === 'ENOTFOUND' ? "We couldn't find that website. Check the spelling of the link." : "We couldn't open that website. Check that it loads, then try again."), { user: true, code: e.code });
  }
  if ([401, 403, 429, 503].includes(home.status)) throw Object.assign(new Error("Your website is blocking automatic checks, so we couldn't read it. If you use Cloudflare or a security plugin, that's usually the reason."), { user: true });
  if (home.status >= 400) throw Object.assign(new Error(`That link opened an error page (${home.status}). Check the link and try again.`), { user: true });
  const root = new URL(home.url), origin = root.origin, host = root.host;
  const alt = host.startsWith('www.') ? host.slice(4) : 'www.' + host;
  const [robotsR, plain, other] = await Promise.all([
    quiet(open(origin + '/robots.txt', { timeout: 7000 })),
    quiet(open(`http://${host}/`, { timeout: 7000, follow: false })),
    host.split('.').length <= 3 || host.startsWith('www.') ? quiet(open(`https://${alt}/`, { timeout: 7000, follow: false })) : null
  ]);
  const robotsTxt = robotsR && robotsR.status === 200 && !/<html/i.test(robotsR.body) ? robotsR.body.slice(0, 100000) : '';
  const map = await sitemapUrls(origin, robotsTxt);
  const first = readPage(home);
  const mine = (u) => { const s = safeUrl(u); return s && bare(s.host) === bare(host) && !SKIP.test(s.pathname) ? s : null; };
  const key = (u) => { const s = new URL(u); return bare(s.host) + (s.pathname.replace(/\/+$/, '') || '/') + s.search; };
  const seen = new Set([key(home.url)]), cand = [];
  for (const [list, linked] of [[first.links, 1], [map.urls, 0]]) for (const u of list) {
    const s = mine(u); if (!s || (s.search && linked)) continue;
    if (seen.has(key(s.href))) continue; seen.add(key(s.href)); cand.push({ u: s.href, r: rank(s.pathname), linked });
  }
  // A spread of page types: shop and service pages first, then about/contact, blog, and the rest.
  const buckets = [0, 1, 2, 3].map((r) => cand.filter((c) => c.r === r).sort((a, b) => b.linked - a.linked));
  const pick = [...buckets[0].slice(0, 5), ...buckets[1].slice(0, 2), ...buckets[2].slice(0, 2), ...buckets[3].slice(0, 2)];
  for (const c of [...buckets[0], ...buckets[3], ...buckets[2], ...buckets[1]]) if (pick.length < PAGES - 1 && !pick.includes(c)) pick.push(c);
  const got = await pool(pick.slice(0, PAGES - 1), 5, async (c) => {
    const r = await quiet(open(c.u, { timeout: 9000 })); if (!r) return null;
    if (!mine(r.url)) return null;
    if (r.status >= 400) return { url: c.u, status: r.status, dead: r.status === 404 || r.status === 410 || r.status >= 500 };
    return /html/i.test(r.headers['content-type'] || 'html') ? readPage(r) : null;
  });
  const uniq = new Set([key(first.url)]);
  const pages = [first];
  for (const p of got) { if (!p) continue; if (p.dead) { pages.push(p); continue; } if (p.title == null) continue; const k = key(p.url); if (uniq.has(k)) continue; uniq.add(k); pages.push(p); }
  return { origin, host, platform: platformOf(home.body, home.headers), https: root.protocol === 'https:',
    httpOpen: !!plain && plain.status === 200 && root.protocol === 'https:', twoSites: !!other && other.status === 200 && root.protocol === 'https:',
    robotsTxt, urls: map.urls.filter(mine), sitemap: { found: map.found, count: map.urls.length }, blog: cand.some((c) => c.r === 2), pages };
}

const TITLE_AT = {
  Shopify: 'Shopify admin: open the page or product, scroll to "Search engine listing" and tap the pencil. For the homepage, go to Online Store, then Preferences.',
  WooCommerce: 'WordPress: open the page or product and scroll to the Yoast SEO or Rank Math box. If you have neither, install Rank Math (free).',
  WordPress: 'WordPress: open the page and scroll to the Yoast SEO or Rank Math box. If you have neither, install Rank Math (free).',
  Wix: 'Wix editor: open Pages, tap the three dots next to the page, then "SEO basics".',
  Squarespace: 'Squarespace: open Pages, tap the gear next to the page, then "SEO".',
  Webflow: 'Webflow: open the page settings (the gear next to the page) and find "SEO Settings".'
};
const H1_AT = {
  Shopify: 'Shopify admin: Online Store, Themes, Customize. Tap the banner at the top of the page and edit its heading.',
  WooCommerce: 'WordPress: edit the page, tap the main heading and set its level to H1.', WordPress: 'WordPress: edit the page, tap the main heading and set its level to H1.',
  Wix: 'Wix editor: tap the main heading, then Edit Text, and set the style to "Heading 1".', Squarespace: 'Squarespace: edit the page, tap the heading and set it to "Heading 1".', Webflow: 'Webflow: tap the heading and set it to H1 in its settings.'
};
const dev = 'Send this to whoever built your website. It is a small job.';
const at = (m, p) => m[p] || dev;

export function findings(c, biz) {
  const F = []; const live = c.pages.filter((p) => !p.dead), home = live[0], n = live.length;
  const add = (id, level, title, why, fix, pages, seen) => F.push({ id, level, title, why, fix, pages: (pages || []).map((p) => p.url || p).slice(0, 12), seen: seen || '' });
  const P = c.platform;
  const sells = sq(biz.sell).toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 3 && !/^(with|from|that|this|and|the|for|your|products?|services?)$/.test(w));
  const stem = (w) => w.replace(/(ies|es|s)$/, '');
  const has = (t) => !sells.length || sells.some((w) => t.toLowerCase().includes(stem(w)));
  const town = sq(String(biz.place).split(',')[0]).toLowerCase();

  // 1. Can Google get in at all?
  if (robotsBlocks(c.robotsTxt, 'googlebot')) add('blocked', 1, 'Your website tells Google to stay out', "A small file on your site called robots.txt tells Google not to read it. While that's there, customers searching for you won't find these pages.", [P === 'Shopify' ? 'Shopify admin: Online Store, Themes, Edit code, then open robots.txt.liquid and remove the line that blocks Google.' : /Word|Woo/.test(P) ? 'WordPress: Settings, Reading. Untick "Discourage search engines from indexing this site" and save.' : dev, 'The line to remove is "Disallow: /" under "User-agent: *" or "User-agent: Googlebot".'], [home]);
  const hid = live.filter((p) => p.noindex);
  if (hid.length) add('noindex', hid.includes(home) ? 1 : 2, hid.includes(home) ? 'Your homepage is hidden from Google' : `${plural(hid.length, 'page is', 'pages are')} hidden from Google`, 'These pages carry a "noindex" tag, which tells Google not to show them. If you want customers to find them, the tag has to go.', [/Word|Woo/.test(P) ? 'WordPress: Settings, Reading. Untick "Discourage search engines from indexing this site". Then check the page in Yoast or Rank Math and set it to "Index".' : P === 'Wix' ? 'Wix: open the page\'s SEO basics and turn on "Let search engines index this page".' : dev, 'Leave it as it is for pages you want private, like thank-you pages.'], hid);
  const shell = live.filter((p) => p.words < 50 && p.scripts >= 3);
  if (shell.includes(home) || shell.length > n / 2) add('empty', 1, 'Google and AI open your site and find almost no words', "Your text only appears after extra code runs. Google can sometimes wait for it, but most AI tools don't, so they see a nearly blank page.", ['Ask your developer to turn on "server-side rendering" (or "pre-rendering") for your public pages.', 'To test it afterwards, run this check again. The word count should go up.'], shell, `${home.words} words found on your homepage`);
  if (!c.https) add('https', 1, 'Your website is not secure', 'Your site opens without the padlock. Browsers warn people about it and Google prefers secure sites.', ['Turn on the free SSL certificate with your website host. It is usually one switch in the settings.'], [home]);

  // 2. Does Google understand what you sell?
  const noT = live.filter((p) => !p.title);
  if (noT.length) add('title-missing', noT.includes(home) ? 1 : 2, `${plural(noT.length, 'page has', 'pages have')} no page title`, 'The page title is the blue line people tap on Google. It is one of the main ways Google works out what a page is about.', ['Write one title per page: what the page sells, then your business name. Keep it under 60 characters.', at(TITLE_AT, P)], noT);
  if (home.title && !has(home.title)) add('title-vague', 1, "Your homepage title doesn't say what you sell", `Someone searching for "${cut(biz.sell, 60)}" won't see those words in your title, and Google has less reason to match you to that search.`, [`Put what you sell first, then your name. For example: "${cut(sq(biz.sell).replace(/^./, (x) => x.toUpperCase()), 40)} in ${sq(biz.place.split(',')[0])} | ${cut(biz.business, 25)}".`, at(TITLE_AT, P)], [home], `Your title now: "${cut(home.title, 90)}"`);
  const tmap = {}; live.filter((p) => p.title).forEach((p) => (tmap[p.title.toLowerCase()] ||= []).push(p));
  const dup = Object.values(tmap).filter((g) => g.length > 1).flat();
  if (dup.length) add('title-same', 2, `${plural(dup.length, 'page')} share the same title`, 'When pages have the same title, Google struggles to tell them apart and may pick the wrong one, or none.', ['Give each page its own title that names the exact product or service on it.', at(TITLE_AT, P)], dup, `Repeated title: "${cut(dup[0].title, 90)}"`);
  if (!shell.includes(home) && !home.h1.length) add('h1', 2, 'Your homepage has no main heading', 'The main heading (called an H1) tells Google and visitors what the page is about in one line. Yours is missing.', ['Add one main heading that says what you sell and who it is for.', at(H1_AT, P)], [home]);
  else if (home.h1.length && !has(home.h1.join(' ')) && !F.some((f) => f.id === 'title-vague')) add('h1-vague', 3, "Your main heading doesn't say what you sell", 'A slogan is fine for people who already know you. Google and new visitors need the plain words.', ['Name what you sell in the main heading, or in the line right under it.', at(H1_AT, P)], [home], `Your heading now: "${cut(home.h1[0], 90)}"`);
  const thin = live.filter((p) => !shell.includes(p) && p.words < 150 && !/contact/i.test(p.url));
  if (thin.length) add('thin', thin.includes(home) || thin.length > n / 2 ? 1 : 2, `${plural(thin.length, 'page has', 'pages have')} very little to read`, "Google won't show a page for something the page barely talks about. A photo and a price isn't enough on its own.", ['Add 150 to 300 words to each one: what it is, who it is for, sizes or options, delivery time and price.', 'Answer the questions customers keep asking you in your DMs. Those are the same things people search.'], thin, `The shortest has ${Math.min(...thin.map((p) => p.words))} words`);
  if (town && town.length > 2 && !live.some((p) => (p.title + ' ' + p.desc + ' ' + (p.all || '')).toLowerCase().includes(town))) add('place', 2, `We couldn't find ${sq(biz.place.split(',')[0])} on your website`, `People search with their location, like "${cut(biz.sell, 40)} in ${sq(biz.place.split(',')[0])}". None of the pages I read say you serve that area.`, ['Say where you are and the areas you serve on your homepage, contact page and footer.', 'Use the same address and phone number everywhere, including your Google Business Profile.'], [home]);
  if (!c.blog && c.sitemap.count < 15) add('content', 2, 'You have no pages that answer what customers search', "We didn't find a blog or guides. Your main pages only catch people who are ready to buy. The people still comparing and asking questions land on someone else's site.", ['Start with one page a week that answers a real customer question in full.', 'Link each one to the product or service it is about.'], [home]);

  // 3. Can people and AI trust it and choose it?
  const noD = live.filter((p) => !p.desc);
  if (noD.length) add('desc', noD.includes(home) || noD.length > n / 2 ? 2 : 3, `${plural(noD.length, 'page has', 'pages have')} no description for Google`, "This is the short text under your title on Google. Without it, Google picks random words from the page, and fewer people tap.", ['Write two short sentences per page: what you sell and why to buy from you. Keep it under 155 characters.', at(TITLE_AT, P)], noD);
  const types = new Set(live.flatMap((p) => p.ld));
  if (![...types].some((t) => /Organization|LocalBusiness|Store|Restaurant|Corporation|ProfessionalService|Person|Brand$/i.test(t))) add('details', 2, "Google and AI can't confirm who you are", 'Your site has no business details in the format Google and AI read (called structured data). It lists your name, location and social pages in one place.', ['Copy the business details code from your full report.', P === 'Shopify' ? 'Shopify admin: Online Store, Themes, Edit code, theme.liquid. Paste it just above </head>.' : /Word|Woo/.test(P) ? 'WordPress: Rank Math or Yoast can add this for you. Look for "Local SEO" or "Site representation".' : 'Paste it just above </head> on your homepage, or send it to whoever built your site.'], [home]);
  const prod = live.filter((p) => /\/products?\//i.test(p.url));
  if (prod.length && !prod.some((p) => p.ld.some((t) => /Product/i.test(t)))) add('product-data', 2, "Your products don't show price or stock to Google", 'Your product pages are missing product data, so Google has nothing to show beside your link, like the price or whether it is in stock.', [/Woo|Word/.test(P) ? 'Install Rank Math (free) and turn on the Product schema for your products.' : 'Ask your developer to add "Product" structured data with name, price, currency and stock.'], prod);
  const bots = [['OAI-SearchBot', 'ChatGPT'], ['PerplexityBot', 'Perplexity'], ['ClaudeBot', 'Claude']].filter(([b]) => robotsBlocks(c.robotsTxt, b)).map((x) => x[1]);
  if (bots.length && !F.some((f) => f.id === 'blocked')) add('ai-blocked', 2, `You are blocking ${bots.join(' and ')}`, "Your robots.txt file tells these AI tools not to read your site, so they are less likely to mention or link to you.", [P === 'Shopify' ? 'Shopify admin: Online Store, Themes, Edit code, robots.txt.liquid. Remove the lines naming these AI tools.' : 'Open your robots.txt file (or your Cloudflare "AI bots" setting) and remove the lines naming these AI tools.'], [home]);
  if (!c.sitemap.found) add('sitemap', 2, 'Google has no list of your pages', 'A sitemap is a list of every page on your site. Without one, Google can miss pages, mostly on new sites.', [P === 'Shopify' || P === 'Wix' || P === 'Squarespace' ? `${P} makes one for you at /sitemap.xml. If yours isn't opening, check that the site isn't password protected.` : /Word|Woo/.test(P) ? 'WordPress: Rank Math or Yoast creates one when you turn on "Sitemap".' : dev, 'Then open Google Search Console (free), add your site and submit the sitemap link.'], [home]);
  const dead = c.pages.filter((p) => p.dead);
  if (dead.length) add('dead', 2, `${plural(dead.length, 'link leads', 'links lead')} to a broken page`, 'Visitors hit an error and leave, and Google stops trusting links that go nowhere.', ['Fix the link, or send the old address to the closest working page (a "301 redirect").', P === 'Shopify' ? 'Shopify admin: Content, Menus, then "URL Redirects".' : /Word|Woo/.test(P) ? 'WordPress: use the free "Redirection" plugin.' : dev], dead);
  const away = live.filter((p) => p.canonical && bare(new URL(p.canonical).host) !== bare(c.host));
  if (away.length) add('canonical', 1, 'Some pages tell Google the real one is on another website', 'These pages name a different website as the original, so Google may give that site the ranking instead of yours.', ['Change the "canonical" link on these pages so it uses your own web address.', dev], away, `Points to: ${new URL(away[0].canonical).host}`);
  if (c.twoSites && !home.canonical) add('two', 3, 'Your site opens at two addresses', 'It loads with www and without it, and neither sends people to the other. Google can treat them as two separate sites.', ['Pick one address and redirect the other to it. This is in your domain or hosting settings.'], [home]);
  if (c.httpOpen) add('http', 3, 'The old, insecure version of your site still opens', "Typing your address with http:// doesn't move people to the secure version.", ['Turn on "Always use HTTPS" or "Force SSL" with your website host.'], [home]);
  const slow = live.map((p) => p.ttfb).sort((a, b) => a - b)[Math.floor(n / 2)];
  if (slow > 1500) add('slow', slow > 3000 ? 1 : 2, 'Your website is slow to respond', 'Before anything shows on the screen, your server takes too long to reply. On mobile data it feels even slower, and people leave.', ['Remove apps and plugins you no longer use.', 'Ask your host about caching, or move to a faster plan.', 'Shrink large photos before you upload them.'], [home], `Around ${(slow / 1000).toFixed(1)} seconds before the page starts loading`);
  if (!home.viewport) add('mobile', 1, 'Your site is not set up for phones', 'Google judges your site by its phone version. Yours is missing the basic setting that makes pages fit a phone.', ['Add this line inside <head>: <meta name="viewport" content="width=device-width, initial-scale=1">', dev], [home]);
  const im = live.reduce((a, p) => a + p.imgs, 0), na = live.reduce((a, p) => a + p.noAlt, 0);
  if (na >= 5 && na / im > 0.3) add('alt', 3, `${na} photos have no description`, "Google can't be sure what's in a photo without a short written description, so you miss people searching in Google Images.", ['Describe each product photo in a few words, like "black leather tote bag with gold zip".', P === 'Shopify' ? 'Shopify admin: open the product, tap the photo, then "Add alt text".' : /Word|Woo/.test(P) ? 'WordPress: Media, open the photo and fill in "Alternative Text".' : 'Look for "alt text" when you tap the photo in your website editor.'], live.filter((p) => p.noAlt), `${na} of the ${im} photos we found`);
  if (!live.some((p) => p.contact)) add('contact', 3, 'We found no phone number, WhatsApp or email', 'Customers want to know there is a real business behind the site before they pay. Google looks for the same signs.', ['Put your phone or WhatsApp number and email in the footer of every page.'], [home]);

  const order = ['blocked', 'noindex', 'empty', 'https', 'canonical', 'mobile', 'title-missing', 'title-vague', 'thin', 'slow', 'content', 'place', 'title-same', 'h1', 'details', 'product-data', 'ai-blocked', 'desc', 'sitemap', 'dead'];
  const pos = (id) => { const i = order.indexOf(id); return i < 0 ? 99 : i; };
  F.sort((a, b) => a.level - b.level || pos(a.id) - pos(b.id));
  const off = new Set(F.map((f) => f.id)), good = [];
  if (!off.has('blocked') && !off.has('noindex')) good.push('Google is allowed to read your site');
  if (c.https) good.push('Your site is secure');
  if (!bots.length && !off.has('blocked')) good.push('ChatGPT, Perplexity and Claude are allowed in');
  if (c.sitemap.found) good.push('Google has a list of your pages');
  if (home.viewport) good.push('Set up for phones');
  if (!off.has('details')) good.push('Your business details are readable');
  if (!off.has('dead') && n > 2) good.push('No broken pages in the ones we read');
  if (!off.has('desc')) good.push('Every page we read has a description');
  // How many checks applied to this site, so the report can say how many it passed.
  const total = 19 + (sells.length ? 1 : 0) + (town.length > 2 ? 1 : 0) + (prod.length ? 1 : 0);
  return { found: F, good, total, passed: Math.max(0, total - F.length) };
}

const ENGINES = [['Google', 'googlebot'], ['Bing', 'bingbot'], ['ChatGPT', 'OAI-SearchBot'], ['Perplexity', 'PerplexityBot'], ['Claude', 'ClaudeBot']];
// The business name, from the site itself: its own site name, else the short end of the homepage title, else the address.
function nameOf(home, host) {
  if (home.siteName) return cut(home.siteName.split(/\s*\|\s*|\s+[–—-]\s+/).filter(Boolean)[0] || home.siteName, 60);
  const bits = home.title.split(/\s+[|–—·-]\s+|\s*\|\s*/).filter(Boolean), h = bare(host).split('.')[0].replace(/[^a-z0-9]/g, '');
  const hit = bits.find((b) => { const x = b.toLowerCase().replace(/[^a-z0-9]/g, ''); return x.length > 2 && (h.includes(x) || x.includes(h)); });
  return cut(hit && hit.length < 40 ? hit : h.replace(/^./, (x) => x.toUpperCase()), 60);
}

export async function audit(biz) {
  // A competitor is measured against the same searches, so those are passed in.
  const [c, list] = await Promise.all([crawl(biz.url), biz.searches || (biz.sell ? searches(biz.sell, biz.place).catch(() => []) : [])]);
  const f = findings(c, { ...biz, business: biz.business || nameOf(c.pages[0], c.host) });
  const live = c.pages.filter((p) => !p.dead);
  const access = ENGINES.map(([name, bot]) => ({ name, ok: !robotsBlocks(c.robotsTxt, bot) })), ld = live.flatMap((p) => p.ld);
  const stats = { pages: c.sitemap.count || null, words: Math.round(live.reduce((a, p) => a + p.words, 0) / live.length), desc: [live.filter((p) => p.desc).length, live.length],
    details: ld.some((t) => /Organization|LocalBusiness|Store|Restaurant|Corporation|ProfessionalService|Person|Brand$/i.test(t)), blog: c.blog,
    reply: live.map((p) => p.ttfb).sort((a, b) => a - b)[Math.floor(live.length / 2)], ai: access.filter((x) => x.ok).length };
  return { searches: cover(list, c), access, stats, name: nameOf(live[0], c.host), at: new Date().toISOString(), host: c.host, origin: c.origin, platform: c.platform, read: live.length, sitemap: c.sitemap, ...f,
    social: [...new Set(live.flatMap((p) => p.social))].slice(0, 6),
    pages: live.map((p) => ({ url: p.url, title: p.title, desc: p.desc, h1: p.h1[0] || '', words: p.words, text: p.text })) };
}
