# Deploy Hustle Builder on Cloudflare Workers

This app is a custom Node host (`api/handler.js` + `host/lib/`), not Next.js. It is adapted to run as one Cloudflare Worker with static assets. The existing Vercel project, `vercel.json`, and `api/handler.js` stay in place so production can keep serving from Vercel until DNS is cut over.

Do not deploy or change DNS until you are ready. Local checks:

```bash
npm ci
npm run build:cloudflare
npx wrangler deploy --dry-run
npx wrangler dev
```

## What Steve needs

1. A Cloudflare account on the **Workers Free** plan (commercial use is allowed).
2. A Cloudflare API token that can edit Workers, or `npx wrangler login`.
3. The same Neon Postgres database (`DATABASE_URL`) the Vercel app uses.
4. The same production secrets currently set on Vercel.
5. Access to the Vercel dashboard for `hustlebuilder.org` so nameservers can be changed later. The domain can stay registered at Vercel; a registrar transfer is not required.

Workers Free limits that matter here:

- 100,000 Worker requests per day. Static asset requests are free and unlimited when they do not invoke the Worker.
- **10 ms CPU time per request**, including Cron Triggers. Waiting on Neon, Stripe, or Resend does not count as CPU. PNG cards, QR codes, and HTML generation do. If live traffic or the daily renewal job returns Cloudflare error 1102 (`Worker exceeded resource limits`), upgrade to **Workers Paid ($5/month)**. That is still far below Vercel Pro, and it is the likely production plan if CPU is tight.
- 5 Cron Triggers per account. This app uses 2.
- Hyperdrive is optional. Direct `DATABASE_URL` connections from Workers work; Hyperdrive is recommended so many isolates do not open too many Neon connections. If you add Hyperdrive, **disable query caching**. This app reads session, booking, and billing rows immediately after writes.

## Environment variables and secrets

Set these on the Worker (dashboard: Workers & Pages → hustlebuilder → Settings → Variables and Secrets, or `npx wrangler secret put NAME`). Non-secret values can also live in `wrangler.jsonc` `vars`.

### Required in production

| Name | Notes |
| --- | --- |
| `DATABASE_URL` | Same pooled Neon URL Vercel uses, TLS on. Store as a secret. |
| `STRIPE_SECRET_KEY` | `sk_live_...` |
| `STRIPE_WEBHOOK_SECRET` | `whsec_...` for `/api/stripe/webhook` |
| `RESEND_API_KEY` | |
| `BOOKING_FROM` | e.g. `Hustle Builder <bookings@hustlebuilder.org>` |
| `ADMIN_SECRET` | `/admin` password |
| `CRON_SECRET` | Cloudflare Cron Triggers call the Worker `scheduled()` handler, which sends this as `Authorization: Bearer …` to the same cron routes Vercel used |
| `PUBLIC_ORIGIN` | `https://hustlebuilder.org` with no trailing slash. Already set in `wrangler.jsonc` `vars` |
| `PUBLISH_TEST_MODE` | `0` in production. Already set in `vars` |
| `PAYWALL_MODE` | `stripe` in production. Already set in `vars` |

### Optional

| Name | Notes |
| --- | --- |
| `REPLY_TO` | Mailbox a person reads |
| `ALLOWED_ORIGINS` | Extra browser origins, comma separated |
| `TRIAL_DAYS` | Default 14 |
| `HB_MAINTENANCE_MODE` | `1` makes every request answer 503 |
| `BLOB_READ_WRITE_TOKEN` | Only needed to read the old Vercel Blob store. Leave unset on Cloudflare |

`HB_BACKUP_KEY` and `HB_TEST_DATABASE_URL` stay on the machine that runs backup and Postgres tests. They are not Worker secrets.

Local `wrangler dev` reads `.dev.vars` (gitignored). Example for a no-mail local smoke test:

```
PUBLISH_TEST_MODE=1
PAYWALL_MODE=test
ADMIN_SECRET=dev-admin-secret
CRON_SECRET=dev-cron-secret
PUBLIC_ORIGIN=http://127.0.0.1:8787
```

Add `DATABASE_URL` to `.dev.vars` when you want local Worker requests to hit Postgres.

## First deploy (no DNS change)

```bash
npx wrangler login
npm run build:cloudflare
npx wrangler deploy
```

Then set every secret above. `wrangler secret put` publishes a new Worker version immediately.

Open the `*.workers.dev` URL and check `/`, `/parents`, `/api/plans`, and a known kid page. Keep Vercel as the live origin for `hustlebuilder.org` until that preview looks right.

Optional Hyperdrive, with caching off:

```bash
npx wrangler hyperdrive create hustlebuilder-db --connection-string="$DATABASE_URL" --caching-disabled
```

Put the returned id in `wrangler.jsonc`:

```jsonc
"hyperdrive": [{ "binding": "HYPERDRIVE", "id": "<HYPERDRIVE_ID>" }]
```

The Worker prefers `HYPERDRIVE.connectionString` when that binding exists.

After the Worker is deployed, point Stripe webhooks at `https://hustlebuilder.org/api/stripe/webhook` only after DNS cutover. Until then, leave the Vercel webhook URL in place. You can add a second Stripe endpoint for the `workers.dev` URL while testing.

## DNS: point hustlebuilder.org at Cloudflare

The domain was bought through Vercel. Keep the registration at Vercel. Do **not** transfer the domain unless you want Cloudflare to be the registrar.

Workers Custom Domains only work when the domain is a Cloudflare zone, so this is a **nameserver change**, not a single A/CNAME edit at Vercel DNS.

1. In Cloudflare, add `hustlebuilder.org` as a zone (Free plan is enough).
2. Review imported DNS records. Copy any mail records Resend or the mailbox needs (MX, SPF, DKIM, DMARC). Leave those records **DNS only** (grey cloud).
3. If DNSSEC is on at Vercel, turn it off before changing nameservers.
4. In the Vercel dashboard, open the domain and replace Vercel’s nameservers with the two Cloudflare nameservers. Do not delete the Vercel project yet.
5. Wait until the Cloudflare zone is Active.
6. Attach the Worker Custom Domains `hustlebuilder.org` and, if you use it, `www.hustlebuilder.org`. Cloudflare will write the records and issue certificates.
7. Confirm `https://hustlebuilder.org` is served by the Worker. Then update Stripe’s webhook URL if it still points at a Vercel hostname.
8. After a quiet period, remove the domain from the Vercel project. Keep the Vercel project until you are sure you will not roll back.

To roll back before removing Vercel: point the domain’s nameservers back to Vercel, or reattach the domain on the Vercel project if nameservers never changed.

Lower TTLs a day ahead if the registrar allows it. Nameserver changes can take up to 24 hours.

## Behavior differences on Cloudflare

- Hosting moves from Vercel Functions to one Worker. App routes, Neon storage, Stripe, and Resend stay the same.
- Cron jobs are Worker Cron Triggers, not Vercel Cron. Schedules stay `0 14 * * *` (renewals) and `0 * * * *` (mail), UTC.
- Vercel Firewall / WAF rules in `docs/WAF-SETUP.md` do not apply. Cloudflare’s free WAF is separate and is not configured in this change.
- `@vercel/blob` is unused in production after the November 2026 Postgres cutover. Do not set `BLOB_READ_WRITE_TOKEN` unless you still need a one-off legacy read.
- In-memory burst limits (`BURST_HITS`) were already per Vercel isolate; they stay per Worker isolate.
- `nodejs_compat` is on by default for this compatibility date. The Worker uses `pg` over TCP, same as Vercel.
- Free-plan CPU and request caps are the main operational risk; see above.
