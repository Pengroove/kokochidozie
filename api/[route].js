// One function for every /api route, so the site fits Vercel's free plan (12 functions per deploy).
// Each route still lives in its own file, api/_<name>.js; files starting with _ don't become functions.
import * as m0 from './_admin.js';
import * as m1 from './_admin-auto.js';
import * as m2 from './_admin-booking.js';
import * as m3 from './_admin-followup.js';
import * as m4 from './_admin-letter.js';
import * as m5 from './_admin-live.js';
import * as m6 from './_admin-paycheck.js';
import * as m7 from './_admin-review.js';
import * as m8 from './_admin-seo.js';
import * as m9 from './_admin-test-email.js';
import * as m10 from './_admin-thoughts.js';
import * as m11 from './_admin-welcome.js';
import * as m12 from './_apply.js';
import * as m13 from './_bachs-webhook.js';
import * as m14 from './_brand.js';
import * as m15 from './_cal-webhook.js';
import * as m16 from './_checkout.js';
import * as m17 from './_code.js';
import * as m18 from './_confirm.js';
import * as m19 from './_cron.js';
import * as m20 from './_cron-quick.js';
import * as m21 from './_engage.js';
import * as m22 from './_inquiry.js';
import * as m23 from './_lead.js';
import * as m24 from './_live.js';
import * as m25 from './_popup.js';
import * as m26 from './_resend-webhook.js';
import * as m27 from './_resume.js';
import * as m28 from './_reviews.js';
import * as m29 from './_seo-ai.js';
import * as m30 from './_seo-check.js';
import * as m31 from './_seo-pay.js';
import * as m32 from './_seo-report.js';
import * as m33 from './_sitemap.js';
import * as m34 from './_slots.js';
import * as m35 from './_thought-image.js';
import * as m36 from './_thoughts.js';
import * as m37 from './_track.js';
import * as m38 from './_unsubscribe.js';
import * as m39 from './_why.js';
import * as m40 from './_work.js';

const ROUTES = {
  'admin': m0,
  'admin-auto': m1,
  'admin-booking': m2,
  'admin-followup': m3,
  'admin-letter': m4,
  'admin-live': m5,
  'admin-paycheck': m6,
  'admin-review': m7,
  'admin-seo': m8,
  'admin-test-email': m9,
  'admin-thoughts': m10,
  'admin-welcome': m11,
  'apply': m12,
  'bachs-webhook': m13,
  'brand': m14,
  'cal-webhook': m15,
  'checkout': m16,
  'code': m17,
  'confirm': m18,
  'cron': m19,
  'cron-quick': m20,
  'engage': m21,
  'inquiry': m22,
  'lead': m23,
  'live': m24,
  'popup': m25,
  'resend-webhook': m26,
  'resume': m27,
  'reviews': m28,
  'seo-ai': m29,
  'seo-check': m30,
  'seo-pay': m31,
  'seo-report': m32,
  'sitemap': m33,
  'slots': m34,
  'thought-image': m35,
  'thoughts': m36,
  'track': m37,
  'unsubscribe': m38,
  'why': m39,
  'work': m40
};

export const config = { maxDuration: 300 };

async function handle(request) {
  const name = new URL(request.url).pathname.replace(/^\/api\//, '').replace(/\/+$/, '');
  const mod = ROUTES[name];
  if (!mod) return new Response(JSON.stringify({ error: 'not found' }), { status: 404, headers: { 'content-type': 'application/json' } });
  const method = request.method === 'HEAD' ? 'GET' : request.method;
  const fn = mod[method];
  if (typeof fn !== 'function') return new Response(JSON.stringify({ error: 'method not allowed' }), { status: 405, headers: { 'content-type': 'application/json', allow: ['GET','POST','PUT','DELETE','PATCH'].filter((m) => typeof mod[m] === 'function').join(', ') } });
  return fn(request);
}

export const GET = handle, POST = handle, PUT = handle, DELETE = handle, PATCH = handle, OPTIONS = handle, HEAD = handle;
