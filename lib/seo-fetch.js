import http from 'node:http';
import https from 'node:https';
import dns from 'node:dns';
import net from 'node:net';
import zlib from 'node:zlib';

// Opens pages on other people's websites safely: public addresses only, small files only, short waits only.
const UA = 'Mozilla/5.0 (compatible; KokoSiteCheck/1.0; +https://www.kokochidozie.com/seo-check)';
const MAX = 3 * 1024 * 1024;

const blocked = new net.BlockList();
[['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16], ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.0.2.0', 24],
  ['192.168.0.0', 16], ['198.18.0.0', 15], ['198.51.100.0', 24], ['203.0.113.0', 24], ['224.0.0.0', 4], ['240.0.0.0', 4]].forEach(([a, p]) => blocked.addSubnet(a, p, 'ipv4'));
export function publicIp(ip) {
  if (net.isIPv4(ip)) return !blocked.check(ip, 'ipv4');
  // Only normal public IPv6 (2000::/3), and none of the ranges that wrap an IPv4 address.
  return net.isIPv6(ip) && /^[23]/.test(ip) && !/^(2002:|2001:0{0,4}:|2001:db8:)/i.test(ip);
}
// The address is checked at the moment of connecting, so a site can't swap it afterwards.
function lookup(host, opts, cb) {
  dns.lookup(host, { all: true, verbatim: false }, (err, list) => {
    if (err) return cb(err);
    const ok = list.filter((x) => publicIp(x.address));
    if (!ok.length || ok.length !== list.length) return cb(Object.assign(new Error('That address is not a public website'), { code: 'ENOTPUBLIC' }));
    if (opts.all) return cb(null, ok);
    cb(null, ok[0].address, ok[0].family);
  });
}

export function safeUrl(raw) {
  let u; try { u = new URL(raw); } catch { return null; }
  if (!/^https?:$/.test(u.protocol) || u.port || u.username || u.password) return null;
  const h = u.hostname.toLowerCase();
  if (net.isIP(h) || h.startsWith('[') || !h.includes('.') || /\.(local|internal|localhost|test|invalid|onion)$/.test(h)) return null;
  u.hash = ''; return u;
}

function once(u, timeout) {
  return new Promise((resolve, reject) => {
    const t0 = Date.now(); let done = false, req;
    const fail = (e) => { if (done) return; done = true; clearTimeout(timer); req?.destroy(); reject(e); };
    const timer = setTimeout(() => fail(Object.assign(new Error('Took too long to open'), { code: 'ETIMEDOUT' })), timeout);
    req = (u.protocol === 'https:' ? https : http).get(u, { lookup, headers: { 'user-agent': UA, accept: 'text/html,application/xhtml+xml,application/xml,text/plain;q=0.9,*/*;q=0.5', 'accept-language': 'en', 'accept-encoding': 'gzip, deflate, br' } }, (res) => {
      const ttfb = Date.now() - t0;
      const finish = (body) => { if (done) return; done = true; clearTimeout(timer); resolve({ status: res.statusCode, headers: res.headers, body, ttfb }); };
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) { res.destroy(); return finish(''); }
      const enc = String(res.headers['content-encoding'] || '').toLowerCase();
      const dec = enc === 'gzip' ? zlib.createGunzip() : enc === 'br' ? zlib.createBrotliDecompress() : enc === 'deflate' ? zlib.createInflate() : null;
      const out = dec ? res.pipe(dec) : res;
      const parts = []; let n = 0;
      out.on('data', (c) => { if (done) return; n += c.length; parts.push(c); if (n > MAX) { finish(Buffer.concat(parts).toString('utf8')); res.destroy(); } });
      out.on('end', () => finish(Buffer.concat(parts).toString('utf8')));
      out.on('error', fail); res.on('error', fail);
    });
    req.on('error', fail);
  });
}

// Follows up to 5 redirects, checking each new address before going there.
export async function open(raw, { timeout = 10000, follow = true } = {}) {
  let u = safeUrl(raw); if (!u) throw Object.assign(new Error('Not a website address'), { code: 'EBADURL' });
  let hops = 0;
  for (;;) {
    const r = await once(u, timeout);
    const loc = r.status >= 300 && r.status < 400 && r.headers.location;
    if (!loc || !follow) return { ...r, url: u.href, hops, location: loc ? new URL(loc, u).href : null };
    if (++hops > 5) throw Object.assign(new Error('Too many redirects'), { code: 'EREDIRECT' });
    u = safeUrl(new URL(loc, u).href);
    if (!u) throw Object.assign(new Error('Redirects somewhere that is not a website'), { code: 'EBADURL' });
  }
}
