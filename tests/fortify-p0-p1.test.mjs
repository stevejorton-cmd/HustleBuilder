import test from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { gearExportSize, gearRasterSize } from '../assets/gear-studio.mjs';
import { stripeSignatureOk } from '../host/lib/router.mjs';
import { postgresStore } from '../host/lib/postgres-store.mjs';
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
