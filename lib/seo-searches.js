import { open } from './seo-fetch.js';

// What people really type into Google around the thing a business sells (Google's own search suggestions),
// and whether the website has a page for each one.
const sq = (s) => String(s || '').replace(/\s+/g, ' ').trim();
const COUNTRY = [['nigeria', 'ng'], ['ghana', 'gh'], ['kenya', 'ke'], ['south africa', 'za'], ['united kingdom', 'gb'], ['england', 'gb'], ['uk', 'gb'], ['london', 'gb'], ['united states', 'us'], ['usa', 'us'], ['canada', 'ca'], ['uae', 'ae'], ['dubai', 'ae']];
const NG = /\b(nigeria|lagos|abuja|port harcourt|ibadan)\b/;
// Places a phrase can name. One is only kept when it is where the customers are.
const PLACES = /\b(india|uk|usa|us|america|canada|australia|south korea|korea|japan|thailand|ghana|accra|kenya|nairobi|south africa|durban|cape town|johannesburg|pretoria|dubai|uae|qatar|pakistan|philippines|malaysia|singapore|china|turkey|ireland|dublin|sri lanka|bangladesh|nepal|uganda|zambia|zimbabwe|tanzania|ethiopia|new zealand|germany|france|italy|spain|mexico|new york|nyc|california|texas|london|manchester|nigeria|lagos|abuja|port harcourt|ibadan)\b/g;
const NOT_BUYING = /\b(jobs?|vacanc\w+|salary|meaning|definition|reddit|pdf|images?|pictures?|pics|drawing|logo|clipart|png|wallpaper|near me|amazon|jumia|konga|temu|shein|aliexpress|alibaba|ebay|etsy|walmart|tiktok|youtube|wikipedia|quizlet|crossword|minecraft|roblox|sims|repair|used)\b/i;
const SMALL = new Set(['for', 'in', 'the', 'a', 'an', 'to', 'of', 'is', 'are', 'and', 'with', 'on', 'at', 'do', 'does', 'i', 'my', 'you']);
const words = (s) => sq(s).toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
const stem = (w) => (w.length > 4 ? w.replace(/(ies|es|s|y)$/, '') : w.length === 4 ? w.replace(/s$/, '') : w);
const keys = (s) => words(s).filter((w) => !SMALL.has(w)).map(stem);
// Whole words only, compared without plurals.
const bag = (s) => new Set(words(s).map(stem));
const within = (need, have) => need.every((k) => have.has(k));

export function cover(list, site) {
  const pages = site.pages.filter((p) => !p.dead).map((p) => { let path = ''; try { path = decodeURIComponent(new URL(p.url).pathname); } catch {} return { url: p.url, top: bag([p.title, ...(p.h1 || []), path].join(' ')), all: bag(p.all) }; });
  const slugs = (site.urls || []).map((u) => { try { return { url: u, top: bag(decodeURIComponent(new URL(u).pathname)) }; } catch { return null; } }).filter(Boolean);
  return list.map((q) => {
    const k = keys(q), hit = pages.find((p) => within(k, p.top)) || slugs.find((s) => within(k, s.top));
    return { q, has: hit ? 'page' : pages.some((p) => within(k, p.all)) ? 'mention' : 'no' };
  });
}

export async function searches(sell, place) {
  const at = sq(place).toLowerCase(), gl = (COUNTRY.find(([n]) => new RegExp(`\\b${n}\\b`).test(at)) || [, 'ng'])[1], city = sq(String(place).split(',')[0]).toLowerCase();
  // "Bags, shoes and belts" is searched one at a time, so the first thing named is used.
  let s = sq(sell).toLowerCase().replace(/^(i|we)\s+(sell|make|offer|do)\s+/, '').split(/\s*[,;/&]\s*|\s+and\s+/)[0].replace(/[.?!]+$/, '');
  const ask = async (q) => {
    try { const r = await open(`https://suggestqueries.google.com/complete/search?client=firefox&hl=en&gl=${gl}&q=${encodeURIComponent(q)}`, { timeout: 5000 }); const j = JSON.parse(r.body); return Array.isArray(j?.[1]) ? j[1].map((x) => sq(x).toLowerCase()) : []; } catch { return []; }
  };
  let first = await ask(s);
  // Nobody types a long description, so shorten it until Google recognises it.
  for (let n = words(s).length - 1; first.length < 3 && n >= 2; n--) { const t = words(s).slice(0, n).join(' ').replace(/\s+(for|in|with|and|of|to)$/, ''); const r = await ask(t); if (r.length > first.length) { first = r; s = t; } }
  if (!first.length) return [];
  const more = await Promise.all([`${s} in ${city}`, `${s} price`, `best ${s}`, `how much is ${s}`, `where to buy ${s}`, `${s} for`].map(ask));
  const need = keys(s), lists = [first, ...more], out = [], seen = new Set();
  const ok = (q) => {
    if (q.length > 60 || NOT_BUYING.test(q) || /\b20(1\d|2[0-5])\b/.test(q)) return false;
    const have = bag(q); if (need.filter((k) => have.has(k)).length < Math.ceil(need.length / 2)) return false;
    return (q.match(PLACES) || []).every((p) => at.includes(p) || (gl === 'ng' && NG.test(p)));
  };
  // A few from each kind of search, so the list isn't ten versions of one phrase.
  for (let i = 0; i < 10 && out.length < 12; i++) for (const l of lists) {
    const q = l[i]; if (!q || out.length >= 12 || !ok(q)) continue;
    const id = keys(q).sort().join(' '); if (seen.has(id)) continue; seen.add(id); out.push(q);
  }
  return out;
}
