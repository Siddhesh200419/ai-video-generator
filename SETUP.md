# ReelForge — Setup & Installation Guide

This guide covers running ReelForge locally and deploying it to production.

ReelForge is a **Next.js 15 app** that orchestrates several managed services. Only
the Next.js app runs on your machine — the database, background jobs, video
renderer, and asset storage are cloud services you configure once.

---

## 📋 Prerequisites

1. **Node.js 18+** (Node 20+ recommended) — [download](https://nodejs.org/)
2. **npm** (bundled with Node)
3. **Git** — [download](https://git-scm.com/)

You will also need accounts and credentials for:

| Service | Used for | Where to get it |
|---|---|---|
| **Neon** (PostgreSQL) | Users + video records | [neon.tech](https://neon.tech) |
| **Groq** | Script + storyboard generation | [console.groq.com](https://console.groq.com) |
| **Google Gemini** | Text-to-speech voiceover | [ai.google.dev](https://ai.google.dev) |
| **Cloudflare Workers AI** | FLUX scene image generation | [dash.cloudflare.com](https://dash.cloudflare.com) |
| **Deepgram** | Word-level caption timestamps | [console.deepgram.com](https://console.deepgram.com) |
| **Firebase** | Authentication (email + Google) | [console.firebase.google.com](https://console.firebase.google.com) |
| **AWS** | Remotion Lambda rendering + S3 assets | [aws.amazon.com](https://aws.amazon.com) |
| **Inngest** | Background pipeline orchestration | [inngest.com](https://www.inngest.com) |

> **AWS is the heaviest prerequisite.** You need an S3 bucket, an IAM role for
> Remotion Lambda, and permission to deploy Lambda functions in `us-east-1`.

---

## 🚀 Local Setup

### 1. Clone and install

```bash
git clone <repository-url>
cd ai-video-generator
npm install
```

### 2. Create `.env.local`

Create the file in the project root:

```bash
touch .env.local
```

Fill it in using the reference below. Every variable is read by the code — the
"Required for" column tells you which feature breaks without it.

#### Database

| Variable | Required for |
|---|---|
| `DATABASE_URL` | All data access (Neon connection string, keep `?sslmode=require`) |

#### AI — script, storyboard, voice, images, captions

| Variable | Required for |
|---|---|
| `GROQ_API_KEY` | Script + scene-prompt generation |
| `GEMINI_API_KEY` | Voiceover synthesis (server-side TTS) |
| `CLOUDFLARE_ACCOUNT_ID` | FLUX scene image generation |
| `CLOUDFLARE_API_TOKEN` | FLUX scene image generation |
| `DEEPGRAM_API_KEY` | Caption alignment |

Optional model / throughput tuning:

| Variable | Default | Purpose |
|---|---|---|
| `GROQ_SCRIPT_MODEL` | `openai/gpt-oss-120b` | Creative script model |
| `GROQ_PROMPT_MODEL` | `openai/gpt-oss-20b` | Cheaper model for structured scene prompts |
| `IMAGE_CONCURRENCY` | `3` | Max FLUX requests in flight |
| `RENDER_CONCURRENCY` | `8` | Remotion Lambda parallel render threads (bounded by your AWS Lambda concurrency quota) |

> **Security note:** variables prefixed with `NEXT_PUBLIC_` are embedded in the
> browser bundle. Only `NEXT_PUBLIC_FIREBASE_API_KEY` genuinely needs that prefix
> (the Firebase client SDK runs in the browser). The Gemini and Deepgram keys are
> used only server-side and must use the non-prefixed names.

#### Authentication

| Variable | Required for |
|---|---|
| `NEXT_PUBLIC_FIREBASE_API_KEY` | Firebase Auth client SDK |

Other Firebase values (project id, auth domain, app id) are already hard-coded in
[config/firebaseConfig.jsx](../config/firebaseConfig.jsx).

#### Storage & rendering

| Variable | Required for |
|---|---|
| `REMOTION_AWS_ACCESS_KEY_ID` | S3 uploads + Remotion Lambda |
| `REMOTION_AWS_SECRET_ACCESS_KEY` | S3 uploads + Remotion Lambda |
| `AWS_SERVE_URL` | URL of the deployed Remotion bundle (see step 4) |
| `AWS_FUNCTION_NAME` | Deployed Remotion Lambda function name; required by the render workflow |
| `ASSET_BUCKET` | S3 bucket for audio/images (falls back to the `AWS_SERVE_URL` hostname) |
| `ASSET_REGION` | S3 region (defaults to `us-east-1`) |

#### Background jobs

| Variable | Required for |
|---|---|
| `INNGEST_EVENT_KEY` | Production event sending |
| `INNGEST_SIGNING_KEY` | Production webhook verification |

Both are only needed in production. Locally, the Inngest dev server handles this.

#### Rate limiting

| Variable | Required for |
|---|---|
| `UPSTASH_REDIS_REST_URL` | Per-user API rate limiting |
| `UPSTASH_REDIS_REST_TOKEN` | Per-user API rate limiting |

Rate limiting is **optional**: if these are unset the app runs normally with the
limiter disabled (useful for local dev and CI). To enable it, create a free
Upstash Redis database and copy its REST URL and token. Paid endpoints (script,
TTS, video dispatch) allow ~10/min and ~100/day per user; read endpoints ~60/min.

### 3. Push the database schema

```bash
npx drizzle-kit push
```

This creates the `users` and `video_data` tables (including the
`(uid, created_at)` index used by the dashboard). To browse the data afterwards:

```bash
npx drizzle-kit studio
```

### 4. Deploy the Remotion composition to AWS Lambda

The app renders finished MP4s with **Remotion Lambda**, which is deployed
separately from the Next.js app. Run these once per AWS account:

```bash
npx remotion lambda policies role        # create the IAM role Remotion needs
npx remotion lambda functions deploy     # deploy the render Lambda function
npx remotion lambda sites create remotion/index.js --site-name=ai-youtube-video-gen
```

After changing the video composition, caption styles, or fonts, rerun the
`sites create` command above with the same site name. Deploying only Next.js
does not update the renderer at `AWS_SERVE_URL`. Redeploy the application as
well when changing generation prompts. Existing MP4s retain their original
appearance; verify with a newly generated video.

The last command prints a **Serve URL**. Set it as `AWS_SERVE_URL`:

```env
AWS_SERVE_URL=https://<your-bucket>.s3.us-east-1.amazonaws.com/sites/ai-youtube-video-gen/index.html
```

Make sure the bucket allows public reads (the app uploads assets with
`public-read` and falls back gracefully if ACLs are disabled on the bucket).

### 5. Start the dev servers

Terminal 1 — Next.js:

```bash
npm run dev
```

Terminal 2 — Inngest dev agent (required for any video generation to run):

```bash
npx inngest-cli@latest dev
```

- App: <http://localhost:3000>
- Inngest dashboard: <http://localhost:8288>

### 6. Verify

Sign in, create a video, then watch the run in the Inngest dashboard. A healthy
run walks through: `audio` → `scenes` → `captions` → `render` → `done`, and the
record's `status` flips `pending` → `generating` → `completed`.

Exhausted pipeline retries set `status = failed` and save the error while keeping
the last progress milestone. Render polling uses durable five-second waits and
a persisted 15-minute deadline, including render submission retries.

The `recover-video-jobs` function runs every minute. Pending records are a durable
outbox: after one minute it resends the same event ID, so a failed or ambiguous
dispatch can recover without creating a second video. The create endpoint returns
HTTP 202 with the existing `recordId` when dispatch is deferred. Pending records
expire after 30 minutes; generating records expire two hours after creation as a
safety net for interrupted runs and failed failure callbacks. Terminal records
are protected from late writes. Recovery also covers existing stuck records and
requires no schema migration. These checks resume when Inngest and the database
are available again after an outage.

---

## ☁️ Production Deployment

The app is built for **Vercel** + managed services.

1. **Push to GitHub** and import the repository in Vercel (Next.js is auto-detected).
2. **Add every environment variable above**, plus `INNGEST_EVENT_KEY` and
   `INNGEST_SIGNING_KEY` from your Inngest app.
3. **Deploy.**
4. **Register the Inngest app URL** in the Inngest dashboard:
   `https://<your-domain>/api/inngest`.
5. **Verify function registration.** Confirm both `generate-video-data` and
   `recover-video-jobs` are registered after deployment. Render waits release the
   serverless request; individual AI calls still need adequate request timeouts.

### Build commands

```bash
npm run build
npm start
```

### Release checks before public launch

- Upgrade the pinned Next.js `15.2.0` and matching tooling to a currently
  supported patched release, then rerun tests and the production build. The
  [Next.js security advisory](https://nextjs.org/blog/security-update-2025-12-11)
  already identifies fixes newer than this project's version; do not treat an
  older advisory's minimum version as the latest safe version.
- Run `npm ci`, `npm test`, `npm run lint`, and `npm run build` in staging.
  Existing hook-dependency warnings should be reviewed before launch.
- Back up the database and reconcile its migration history before applying
  changes. Confirm the credit-ledger rollout below and payment migration `0007`
  are applied. Do not blindly run `drizzle-kit push` against production: it does
  not install the credit ledger triggers and backfills.
- Use separate staging and production service credentials. Configure all AI,
  database, AWS, Inngest, Firebase, and Upstash variables above. Upstash being
  absent currently disables rate limiting; an outage also fails open.
- For billing, set `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, and
  `RAZORPAY_WEBHOOK_SECRET`. Configure `/api/payments/webhook` and verify a test
  payment grants credits exactly once before switching to live credentials.
- Confirm Firebase client configuration and server token verification use the
  same project. The client values are mostly hard-coded. Add the deployed app
  domain to Firebase authorized domains. Review legacy email-to-account linking:
  it currently matches email without requiring the token's `email_verified`
  claim before attaching a Firebase UID.
- Deploy the Remotion site **as well as** the web app. Match the deployed Lambda
  version to the installed Remotion version and keep AWS region settings
  consistent (`us-east-1` is currently hard-coded for rendering).
- Register `/api/inngest` with Inngest Cloud and confirm generation and recovery
  functions are present. Check hosting request-duration limits against the
  longest individual AI step, including retries; durable sleeps do not extend
  an individual HTTP invocation's limit.
- Run one real staging video for each supported language. Check the selected
  script against the spoken audio, image continuity, caption spelling/timing,
  selected fonts, first/last frames, full audio duration, and MP4 playback.
  Automated tests mock AI providers and do not establish content accuracy.
- Resolve these known flow gaps before claiming every editor control is applied:
  voice speed and mood are not submitted; scenes use equal durations instead of
  narration-aligned timing; empty caption results are not rejected; final
  duration uses the last caption rather than measured audio length. Hindi and
  Marathi captions may use Devanagari despite Romanized input. The result page
  also contains fixed "Bottom" and "Lo-fi" labels rather than saved values.
- Smoke-test sign-up/login, credits, payment replay, a failed generation and its
  refund, download, and opening a share link in a signed-out browser. Monitor
  provider failures, job age, spend, and render errors after release.

### Versioned application API

New application requests use the following routes. Legacy endpoints remain
available and delegate to the same handlers, preserving authentication, rate
limits, credit accounting, and response formats.

| Method | Preferred route | Legacy route |
|---|---|---|
| GET / POST | `/api/v1/videos` | `/api/videos` / `/api/generate-video-data` |
| GET / DELETE | `/api/v1/videos/:id` | `/api/video/:id` |
| POST | `/api/v1/scripts` | `/api/generate-script` |
| POST | `/api/v1/audio` | `/api/generate-audio` |
| GET | `/api/v1/voices` | `/api/voices` |
| POST | `/api/v1/users/me` | `/api/user` |
| GET | `/api/v1/users/me/credits` | `/api/credits` |
| GET | `/api/v1/payments` | `/api/payments` |
| POST | `/api/v1/payments/checkout` | `/api/payments/checkout` |
| POST | `/api/v1/payments/verify` | `/api/payments/verify` |

`/api/inngest` and `/api/payments/webhook` keep their existing integration URLs.
Versioning improves consistency; it does not by itself establish production
readiness. In particular, generation input validation still needs strict types,
length limits, and allowed settings before billing.

### Share links and custom domains

Share controls copy `https://<current-app-domain>/share/<video-uuid>`. Attach your
custom domain to the web deployment and open the app on that domain to produce
branded links. No hard-coded production hostname is required.

Shared pages are **unlisted, not private**: anyone with a completed video's UUID
can watch it without logging in. They expose only title and MP4 URL, exclude
owner/account data, and request no search indexing. Pending, failed, missing,
and deleted records are not served. Deleting a record removes the share page,
but an already-known public S3 MP4 can remain available until storage retention
removes it. No-index is not access control, and this implementation has no
per-link revocation or password protection.

The video still streams from the existing S3 URL. A branded **direct MP4 URL**
such as `https://media.example.com/...mp4` requires a separate CDN/custom media
domain configuration; changing the share page does not conceal the storage
address from browser network tools.

---

## 🐞 Troubleshooting

- **"Missing Cloudflare credentials"** — `CLOUDFLARE_ACCOUNT_ID` / `CLOUDFLARE_API_TOKEN` are unset.
  The pipeline refuses to start rather than silently produce broken scenes.
- **Stuck at `pending`** — the Inngest dev agent isn't running, or (in production)
  the app URL isn't registered in Inngest.
- **"AWS Concurrency limit reached"** — lower `RENDER_CONCURRENCY`, or raise the
  Lambda concurrent-executions quota in AWS Service Quotas before increasing it.
- **Auth works but no user row appears** — check `DATABASE_URL`; user sync happens
  in [app/provider.js](../app/provider.js) on every auth state change.
- **Captions never appear** — confirm the Deepgram key is valid and the audio URL
  is publicly reachable (Deepgram transcribes by URL, not by upload).

## Credit ledger rollout (migration 0006)

> **Status: Applied.** Migration 0006 has been applied to the production Neon
> database (2026-12-08). The `credit_ledger` table, opening balances, welcome
> grant trigger, and append-only triggers are in place. `drizzle-kit migrate`
> is now a no-op. The steps below are kept for reference / disaster recovery.

Credit changes now commit atomically with their job and ledger records. Script
creation only checks eligibility; submitting a video spends one credit. A failed
job refunds its recorded `credits_cost` once. Active videos cannot be deleted,
so recovery can still find them. Deleting terminal videos preserves ledger rows.

Apply `drizzle/0006_credit_ledger.sql` before running the updated app/workers.
This migration adds the ledger, nonnegative balance constraints, an opening
balance for every existing user, a welcome-grant trigger for new users, and
triggers that reject ledger updates, deletes, and truncation. The welcome trigger
is part of signup's transaction; a ledger failure also rolls back the account.
**Use the SQL migration, not `drizzle-kit push`: push does not install these
custom triggers or backfill balances.**

For an existing database with migrations through `0005` recorded in Drizzle:

1. Pause signup, generation requests, and Inngest/recovery workers; wait for
   in-flight database writes to finish. Keep them paused through the deployment.
   Old workers must not write balances after the opening snapshot.
2. Take a database snapshot and review existing negative balances or failed jobs
   with `credits_cost > 0 AND credits_refunded = false`. Reconcile historical
   discrepancies before taking the opening balance. The old code could also set
   `credits_refunded = true` before adding the balance; the flag alone cannot
   establish whether those historical refunds actually happened.
3. Run `npx drizzle-kit migrate` against the intended database. For databases
   managed manually, apply **only** `0006_credit_ledger.sql` inside one SQL
   transaction and reconcile migration tracking; do not replay the introspected
   `0000` baseline or older migrations against existing tables.
4. Deploy the updated app and workers together, then resume traffic.
5. Confirm that creating an account records a welcome grant, a submitted video
   records a spend, and a failed test job records exactly one refund.

Do not roll back to the old application after this migration without an explicit
reconciliation plan: old code changes balances without ledger entries. Never
edit balances directly or change an existing ledger row. Payment grants and
manual adjustment operations are not implemented yet.

This query should return no rows after the rollout:

```sql
SELECT u.id, u.credits, COALESCE(SUM(l.amount), 0) AS ledger_balance
FROM users u
LEFT JOIN credit_ledger l ON l.user_id = u.id
GROUP BY u.id, u.credits
HAVING u.credits <> COALESCE(SUM(l.amount), 0);
```

`npm test` runs the real credit SQL against disposable PGlite PostgreSQL databases
without credentials or paid provider calls. It covers migration backfills,
welcome grants, insufficient credits, rollback on video/ledger failure, repeat
refunds, bulk recovery, and immutable history. PGlite serializes its connections;
these tests do not substitute for a multi-connection concurrency test against a
staging PostgreSQL/Neon database. The production balance check uses a conditional
`UPDATE` under PostgreSQL row locks.
