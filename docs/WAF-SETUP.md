# Vercel Firewall & Bot Protection Setup (HustleBuilder)

The repository already enforces:
- `robots.txt` blocking 21 AI/scraper crawlers + `/api/` and `/admin`
- `X-Robots-Tag: noai, noimageai` in `vercel.json`
- Server-side `genSite()` in `host/lib/site-gen.mjs` (never served statically)
- App-level rate limits (`/api/preview` 180/min/IP, `/api/slug` 30/min/IP, `/api/card/*` & `/api/qr/*` 40/min/IP, `/api/site/*` 90/min/IP, `/api/render-site` 40/hr/account, plus existing auth/book/report/kid-edit limits)

Edge WAF rules stop abusive scrapers *before* hitting serverless functions (and Vercel does not bill for WAF-blocked traffic).

## Staged rollout (run from a linked checkout)

Start in `log` mode, check **Vercel Dashboard → Firewall → Traffic** for 24h to confirm real families and Google/Apple crawlers are unaffected, then promote to `deny` / `challenge`.

```bash
# 1. Inspect current config and link project
vercel link
vercel firewall overview

# 2. Managed rulesets (stage in log mode first)
vercel firewall managed-rulesets update bot-protection --action log --yes
vercel firewall managed-rulesets update ai-bots --group ai-crawlers --action log --yes

# 3. Rate limit rules (stage in log mode first; per-region counters)
vercel firewall rules add "Rate limit preview" \
  --condition '{"type":"path","op":"eq","value":"/api/preview"}' \
  --action rate_limit --rate-limit-window 60 --rate-limit-requests 180 \
  --rate-limit-keys ip --rate-limit-action log --yes

vercel firewall rules add "Rate limit slug lookups" \
  --condition '{"type":"path","op":"eq","value":"/api/slug"}' \
  --action rate_limit --rate-limit-window 60 --rate-limit-requests 30 \
  --rate-limit-keys ip --rate-limit-action log --yes

vercel firewall rules add "Rate limit card and QR PNGs" \
  --condition '{"type":"path","op":"pre","value":"/api/card/"}' \
  --or --condition '{"type":"path","op":"pre","value":"/api/qr/"}' \
  --action rate_limit --rate-limit-window 60 --rate-limit-requests 40 \
  --rate-limit-keys ip --rate-limit-action log --yes

vercel firewall rules add "Rate limit booking and auth POSTs" \
  --condition '{"type":"path","op":"eq","value":"/api/book"}' \
  --or --condition '{"type":"path","op":"pre","value":"/api/auth/"}' \
  --action rate_limit --rate-limit-window 60 --rate-limit-requests 20 \
  --rate-limit-keys ip --rate-limit-action log --yes

# 4. Review staged diff and publish when ready
vercel firewall diff
vercel firewall publish
```

## Promoting from `log` → enforce (after 24h review)
- Switch `bot-protection` to `--action challenge` (verified search bots are automatically exempt).
- Switch `ai-bots --group ai-crawlers` to `--action deny`.
- Switch `--rate-limit-action` from `log` to `rate_limit` (returns HTTP 429).

Note: `botid` (`initBotId`/`checkBotId`) is designed for framework apps (Next.js/Nuxt/SvelteKit), so for this plain HTML + `api/handler.js` app, Vercel Firewall Bot Protection + AI Bots + Rate Limits give the cleanest edge protection with zero added bundle weight.
