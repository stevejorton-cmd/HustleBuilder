import test from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { gearExportSize, gearRasterSize } from '../assets/gear-studio.mjs';
import { stripeSignatureOk } from '../host/lib/router.mjs';
import { postgresStore } from '../host/lib/postgres-store.mjs';
import { visibleText } from '../host/lib/moderate.mjs';
import { handleRequest } from '../host/lib/router.mjs';
import { fileStore, setStore, store } from '../host/lib/store.mjs';
import { flushMail, queueMail } from '../host/lib/mail.mjs';

test('gearRasterSize caps PNG canvas below iOS Safari 16.7 MP limit while keeping SVG export size intact', () => {
  assert.deepEqual(gearExportSize('shirt'), { width: 4500, height: 4500 });
  const shirtPng = gearRasterSize(gearExportSize('shirt'));
  assert.ok(shirtPng.width <= 4000 && shirtPng.height <= 4000);
  assert.ok(shirtPng.width * shirtPng.height <= 16_000_000);
  const capPng = gearRasterSize(gearExportSize('cap'));
  assert.equal(capPng.width, 4000);
  assert.equal(capPng.height, 2000);
});

test('stripeSignatureOk accepts any matching v1 signature during secret rotation', () => {
  const payload = JSON.stringify({ id: 'evt_1' });
  const secret = 'whsec_test_rotate';
  const now = Date.now();
  const t = String(Math.floor(now / 1000));
  const good = createHmac('sha256', secret).update(t + '.' + payload).digest('hex');
  const stale = '0'.repeat(64);
  assert.equal(stripeSignatureOk(payload, `t=${t},v1=${stale},v1=${good}`, secret, now), true);
  assert.equal(stripeSignatureOk(payload, `t=${t},v1=${stale},v1=${'f'.repeat(64)}`, secret, now), false);
});

test('postgres-store dueMail and sweep survive malformed JSON, bad expiresAt, and invalid timezone', async () => {
  const db = new PGlite();
  const pgPool = {
    async query(sql, params) { return db.query(sql, params); },
    async connect() {
      return {
        async query(sql, params) { return db.query(sql, params); },
        release() {}
      };
    },
    async end() { await db.close(); },
    on() {}
  };
  const s = postgresStore('postgres://unused', pgPool);
  try {
    await s.put('mailqueue/bad.json', '{not json');
    await s.put('mailqueue/good.json', JSON.stringify({ id: 'good', nextAttemptAt: 0, lastAttemptAt: 0 }));
    await s.put('mailqueue/weirdnum.json', JSON.stringify({ id: 'weirdnum', nextAttemptAt: 'soon' }));
    const due = await s.dueMail(10, Date.now());
    assert.ok(due.includes('mailqueue/good.json'));
    await s.put('cancels/bad1.json', '{bad');
    await s.put('cancels/bad2.json', JSON.stringify({ retentionVersion: '2', expiresAt: 'not-a-number' }));
    await s.put('cancels/expired.json', JSON.stringify({ retentionVersion: '2', expiresAt: 1000 }));
    await s.put('events/badtz.json', JSON.stringify({ start: '2020-01-01T10:00', tz: 'Mars/Olympus_Mons' }));
    await db.query("UPDATE hb_kv SET updated_at = now() - interval '61 days' WHERE key = 'events/badtz.json'");
    const deleted = await s.sweep({ keepFrom: '2026-01-01' });
    assert.ok(deleted >= 1);
  } finally {
    await s.close();
  }
});

test('flushMail runs outbound Resend fetch outside DB transactions and writes PII-free maildead entry', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'hb-mail-p0-'));
  const prevTestMode = process.env.PUBLISH_TEST_MODE;
  const prevKey = process.env.RESEND_API_KEY;
  const prevFrom = process.env.BOOKING_FROM;
  const prevFetch = globalThis.fetch;
  let inTxDepth = 0;
  let fetchSawTx = false;
  const base = fileStore(dir);
  const tracked = {
    ...base,
    async transaction(fn) {
      inTxDepth++;
      try { return await fn(base); }
      finally { inTxDepth--; }
    }
  };
  setStore(tracked);
  process.env.PUBLISH_TEST_MODE = '0';
  process.env.RESEND_API_KEY = 're_test_123';
  process.env.BOOKING_FROM = 'noreply@example.com';
  globalThis.fetch = async () => {
    if (inTxDepth > 0) fetchSawTx = true;
    return new Response('{}', { status: 422 });
  };
  try {
    await queueMail({ to: 'secret-parent@example.com', subject: 'Private Subject', text: 'Private Body' });
    const keys = await (await store()).list('mailqueue/');
    assert.equal(keys.length, 1);
    const id = keys[0].slice(10, -5);
    for (let i = 0; i < 3; i++) {
      // Clear backoff so we can run 3 attempts immediately.
      const raw = await (await store()).get(keys[0]);
      if (raw) {
        const m = JSON.parse(raw);
        m.nextAttemptAt = 0;
        await (await store()).put(keys[0], JSON.stringify(m));
      }
      await flushMail([id]);
    }
    assert.equal(fetchSawTx, false, 'Resend fetch must run outside every DB transaction');
    assert.equal(await (await store()).get(keys[0]), null, 'Queue row dropped after 3 permanent 422s');
    const dead = await (await store()).get('maildead/' + id + '.json');
    assert.ok(dead, 'maildead metadata entry written');
    assert.doesNotMatch(dead, /secret-parent|Private Subject|Private Body/);
  } finally {
    globalThis.fetch = prevFetch;
    setStore(null);
    if (prevTestMode === undefined) delete process.env.PUBLISH_TEST_MODE; else process.env.PUBLISH_TEST_MODE = prevTestMode;
    if (prevKey === undefined) delete process.env.RESEND_API_KEY; else process.env.RESEND_API_KEY = prevKey;
    if (prevFrom === undefined) delete process.env.BOOKING_FROM; else process.env.BOOKING_FROM = prevFrom;
    await rm(dir, { recursive: true, force: true });
  }
});

test('phase 2: visibleText scans alt/title/placeholder/aria-label attributes', () => {
  const out = visibleText('<img alt="badword1" title="badword2"><input placeholder="badword3" aria-label="badword4"><script>badscript</script>');
  assert.match(out, /badword1/);
  assert.match(out, /badword2/);
  assert.match(out, /badword3/);
  assert.match(out, /badword4/);
  assert.doesNotMatch(out, /badscript/);
});

test('phase 2: /admin HTML sends strict CSP and cross-site cookie mutations are rejected without Origin', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'hb-p2-'));
  setStore(fileStore(dir));
  try {
    const admin = await handleRequest({ method: 'GET', path: '/admin', headers: {}, origin: 'https://hustlebuilder.org' });
    const csp = admin.headers['content-security-policy'] || '';
    assert.match(csp, /script-src 'none'/);
    assert.match(csp, /frame-ancestors 'none'/);

    const csrf = await handleRequest({
      method: 'POST',
      path: '/api/publish',
      headers: { cookie: 'hb_session=abc123def456', 'sec-fetch-site': 'cross-site' },
      origin: 'https://hustlebuilder.org',
      body: '{}'
    });
    assert.equal(csrf.status, 403);
  } finally {
    setStore(null);
    await rm(dir, { recursive: true, force: true });
  }
});

test('phase 2: CSS contrast, 100dvh, webkit backdrop-filter, and suggestSlug 24-char cap', async () => {
  const [idx, par, gearCss] = await Promise.all([
    readFile(new URL('../index.html', import.meta.url), 'utf8'),
    readFile(new URL('../parents.html', import.meta.url), 'utf8'),
    readFile(new URL('../assets/gear-studio.css', import.meta.url), 'utf8')
  ]);
  assert.match(idx, /\.chip\.paid\{background:#257247;/);
  assert.match(idx, /\.venmo-pay\{[^}]*background:#1C6CA8;/);
  assert.match(idx, /100dvh/);
  assert.match(idx, /-webkit-backdrop-filter:/);
  assert.match(idx, /shortFirst=first\.slice\(0,24\)/);
  assert.match(par, /background:#BF3E32;/);
  assert.match(gearCss, /--gear-accent:\s*#BF3E32;/);
  assert.match(gearCss, /--gear-icon:\s*#FF9F96;/);
  assert.match(gearCss, /-webkit-backdrop-filter:\s*blur\(8px\);/);
});

test('phase 3: /parents has zero inline scripts/handlers and strict script-src self CSP', async () => {
  const [par, vc] = await Promise.all([
    readFile(new URL('../parents.html', import.meta.url), 'utf8'),
    readFile(new URL('../vercel.json', import.meta.url), 'utf8')
  ]);
  assert.doesNotMatch(par, /<script(?![^>]*\bsrc=)/i);
  assert.doesNotMatch(par, /\son(?:load|click|change|submit)=/i);
  assert.match(par, /<script src="\/assets\/parents\.js" defer><\/script>/);
  const cfg = JSON.parse(vc);
  for (const src of ['/parents', '/parents.html']) {
    const rule = cfg.headers.find(h => h.source === src);
    const csp = rule.headers.find(x => x.key === 'Content-Security-Policy').value;
    assert.match(csp, /script-src 'self'(?:;|$)/);
  }
});

test('phase 3: Stripe fetch runs outside DB transactions and raw body.html is rejected in prod mode', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'hb-p3-'));
  const baseStore = fileStore(dir);
  let activeTx = false;
  const trackedStore = {
    ...baseStore,
    async transaction(fn) {
      activeTx = true;
      try { return await fn(); } finally { activeTx = false; }
    }
  };
  setStore(trackedStore);
  const prevTest = process.env.PUBLISH_TEST_MODE;
  const prevPay = process.env.PAYWALL_MODE;
  const prevKey = process.env.STRIPE_SECRET_KEY;
  const prevFetch = globalThis.fetch;
  let stripeSawTx = null;
  globalThis.fetch = async (url) => {
    if (String(url).startsWith('https://api.stripe.com/')) {
      stripeSawTx = activeTx;
      return new Response(JSON.stringify({ id: 'cs_test_123', url: 'https://checkout.stripe.com/pay/cs_test_123' }), { status: 200, headers: { 'content-type': 'application/json' } });
    }
    return prevFetch(url);
  };
  try {
    process.env.PUBLISH_TEST_MODE = '1';
    process.env.PAYWALL_MODE = 'stripe';
    process.env.STRIPE_SECRET_KEY = 'sk_test_dummy';
    // Seed a verified parent account with v2 session token
    const token = 'a'.repeat(64);
    const { createHash } = await import('node:crypto');
    const tokHash = createHash('sha256').update(token).digest('hex');
    const acct = { id: '0123456789abcdef', email: 'p3@example.com', emailVerifiedAt: new Date().toISOString(), consentAt: new Date().toISOString(), consentMethod: 'card_charge', consentRefundedAt: new Date().toISOString(), sessionVersion: 2, sessions: [{ h: tokHash, exp: Date.now() + 86400000, at: new Date().toISOString() }], slug: '', slugs: [] };
    await baseStore.put('accounts/' + acct.id + '.json', JSON.stringify(acct));
    await baseStore.put('tokens/' + tokHash, acct.id);
    const res = await handleRequest({
      method: 'POST', path: '/api/checkout',
      headers: { authorization: 'Bearer ' + token, 'content-type': 'application/json' },
      origin: 'https://hustlebuilder.org',
      body: JSON.stringify({ plan: 'season' })
    });
    assert.equal(res.status, 200);
    assert.equal(stripeSawTx, false, 'Stripe checkout fetch must run outside every DB transaction');

    // Now simulate production mode (!testMode): raw body.html without body.cfg must be rejected with 400 cfg-required
    process.env.PUBLISH_TEST_MODE = '0';
    const pub = await handleRequest({
      method: 'POST', path: '/api/publish',
      headers: { authorization: 'Bearer ' + token, 'content-type': 'application/json' },
      origin: 'https://hustlebuilder.org',
      body: JSON.stringify({ slug: 'p3-raw-html', html: '<!-- hb-public --><script>alert(1)</script>' })
    });
    assert.equal(pub.status, 400);
    assert.equal(JSON.parse(pub.body).error, 'cfg-required');
  } finally {
    globalThis.fetch = prevFetch;
    setStore(null);
    if (prevTest === undefined) delete process.env.PUBLISH_TEST_MODE; else process.env.PUBLISH_TEST_MODE = prevTest;
    if (prevPay === undefined) delete process.env.PAYWALL_MODE; else process.env.PAYWALL_MODE = prevPay;
    if (prevKey === undefined) delete process.env.STRIPE_SECRET_KEY; else process.env.STRIPE_SECRET_KEY = prevKey;
    await rm(dir, { recursive: true, force: true });
  }
});
