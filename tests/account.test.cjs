const assert = require("node:assert/strict");
const nodeCrypto = require("node:crypto");
const { readFile, readdir } = require("node:fs/promises");
const path = require("node:path");
const { test } = require("node:test");
const vm = require("node:vm");
const { PGlite } = require("@electric-sql/pglite");
const { sql } = require("drizzle-orm");
const { PgDialect } = require("drizzle-orm/pg-core");

const root = path.join(__dirname, "..");

function synthetic(context, exports) {
  return new vm.SyntheticModule(Object.keys(exports), function () {
    for (const [key, value] of Object.entries(exports)) this.setExport(key, value);
  }, { context });
}

async function loadAccountModule(db) {
  const context = vm.createContext({ process, Buffer });
  const module = new vm.SourceTextModule(
    await readFile(path.join(root, "lib/account.js"), "utf8"),
    { context },
  );
  await module.link(async (id) => {
    if (id === "drizzle-orm") return synthetic(context, { sql });
    if (id === "@/configs/db") return synthetic(context, { db });
    throw new Error(`No mock provided for '${id}'`);
  });
  await module.evaluate();
  return module.namespace;
}

const plain = (value) => JSON.parse(JSON.stringify(value));

test("validateDisplayName and toPublicProfile enforce safe bounds", async () => {
  const { DISPLAY_NAME_MAX_LENGTH, validateDisplayName, toPublicProfile } =
    await loadAccountModule({ execute: async () => ({ rows: [] }) });

  assert.deepEqual(plain(validateDisplayName("  Siddhesh Gite  ")), {
    ok: true,
    name: "Siddhesh Gite",
  });
  assert.equal(validateDisplayName("   ").ok, false);
  assert.equal(validateDisplayName(null).ok, false);
  assert.equal(validateDisplayName("Bad\nName").ok, false);
  assert.equal(
    validateDisplayName("a".repeat(DISPLAY_NAME_MAX_LENGTH + 1)).ok,
    false,
  );
  assert.equal(
    validateDisplayName("a".repeat(DISPLAY_NAME_MAX_LENGTH)).ok,
    true,
  );

  const profile = toPublicProfile({
    id: "u1",
    name: "Test",
    email: "test@example.com",
    firebaseUid: "secret-uid",
    pictureURL: "https://example.com/a.png",
    credits: 7,
    createdAt: "2026-01-01T00:00:00.000Z",
  });
  assert.equal("firebaseUid" in profile, false);
  assert.deepEqual(plain(profile), {
    id: "u1",
    name: "Test",
    email: "test@example.com",
    pictureURL: "https://example.com/a.png",
    credits: 7,
    createdAt: "2026-01-01T00:00:00.000Z",
  });
});

test("getAccountSummary aggregates per-user videos, credits, and payments", async (t) => {
  const pg = new PGlite();
  t.after(() => pg.close());

  const dialect = new PgDialect();
  const db = {
    execute: (query) => {
      const compiled = dialect.sqlToQuery(query);
      return pg.query(compiled.sql, compiled.params);
    },
  };

  const { getAccountSummary } = await loadAccountModule(db);

  const migrations = (await readdir(path.join(root, "drizzle")))
    .filter((name) => /^\d+.*\.sql$/.test(name))
    .sort();
  for (const file of migrations) {
    let source = await readFile(path.join(root, "drizzle", file), "utf8");
    if (file.startsWith("0000")) {
      source = source.replace(/^\/\*$/m, "").replace(/^\*\/$/m, "");
    }
    await pg.exec(source);
  }

  const insertUser = async (email, credits = 3) =>
    (
      await pg.query(
        "INSERT INTO users(name,email,picture_url,credits) VALUES ('Creator', $1, '', $2) RETURNING *",
        [email, credits],
      )
    ).rows[0];

  const userA = await insertUser("a@test.local", 11);
  const userB = await insertUser("b@test.local", 5);

  const insertVideo = async (user, overrides = {}) =>
    (
      await pg.query(
        `INSERT INTO video_data
          (title, topic, script, video_style, voice, language, status, uid, created_by, credits_cost, created_at)
         VALUES ($1, $2, 'script', $3, 'voice', $4, $5, $6, $7, 1, $8)
         RETURNING *`,
        [
          overrides.title ?? "Video",
          overrides.topic ?? "Topic",
          overrides.style ?? "Realistic",
          overrides.language ?? "english",
          overrides.status ?? "completed",
          user.id,
          user.email,
          overrides.createdAt ?? new Date().toISOString(),
        ],
      )
    ).rows[0];

  const oldDate = new Date(Date.now() - 45 * 24 * 60 * 60 * 1000).toISOString();
  const v1 = await insertVideo(userA, {
    title: "Space Facts",
    style: "Realistic",
    language: "english",
    status: "completed",
  });
  await insertVideo(userA, {
    title: "Monsoon Story",
    style: "cartoon",
    language: "marathi",
    status: "completed",
    createdAt: oldDate,
  });
  await insertVideo(userA, {
    title: "In Progress Clip",
    style: "Cartoon",
    language: "hindi",
    status: "generating",
  });
  const vFailed = await insertVideo(userA, {
    title: "Failed Clip",
    style: "GTA",
    language: "english",
    status: "failed",
  });
  // Another user's video must never leak into userA's summary.
  await insertVideo(userB, {
    title: "Secret Video",
    style: "Anime",
    language: "hindi",
    status: "completed",
  });

  // Paid + unpaid payments for userA, plus one paid payment for userB.
  const paidPaymentId = (
    await pg.query(
      `INSERT INTO payments (user_id, provider_order_id, provider_payment_id, pack_id, amount_minor, currency, credits_granted, status)
       VALUES ($1, 'order_a_paid', 'pay_a_paid', 'starter', 9900, 'INR', 10, 'paid')
       RETURNING id`,
      [userA.id],
    )
  ).rows[0].id;
  await pg.query(
    `INSERT INTO payments (user_id, provider_order_id, pack_id, amount_minor, currency, credits_granted, status)
     VALUES ($1, 'order_a_created', 'creator', 39900, 'INR', 50, 'created')`,
    [userA.id],
  );
  await pg.query(
    `INSERT INTO payments (user_id, provider_order_id, provider_payment_id, pack_id, amount_minor, currency, credits_granted, status)
     VALUES ($1, 'order_b_paid', 'pay_b_paid', 'studio', 69900, 'INR', 100, 'paid')`,
    [userB.id],
  );

  // Ledger entries for userA (including a deleted video spend).
  const deletedVideoId = nodeCrypto.randomUUID();
  await pg.query(
    `INSERT INTO credit_ledger (user_id, amount, balance_after, reason, payment_id, operation_key)
     VALUES ($1, 10, 21, 'purchase', $2, 'purchase:pay_a_paid')`,
    [userA.id, paidPaymentId],
  );
  await pg.query(
    `INSERT INTO credit_ledger (user_id, amount, balance_after, reason, video_id, operation_key)
     VALUES ($1, -1, 20, 'video_spend', $2, $3)`,
    [userA.id, v1.id, `video_spend:${v1.id}`],
  );
  await pg.query(
    `INSERT INTO credit_ledger (user_id, amount, balance_after, reason, video_id, operation_key)
     VALUES ($1, -1, 19, 'video_spend', $2, $3)`,
    [userA.id, deletedVideoId, `video_spend:${deletedVideoId}`],
  );
  await pg.query(
    `INSERT INTO credit_ledger (user_id, amount, balance_after, reason, video_id, operation_key)
     VALUES ($1, -1, 18, 'video_spend', $2, $3)`,
    [userA.id, vFailed.id, `video_spend:${vFailed.id}`],
  );
  await pg.query(
    `INSERT INTO credit_ledger (user_id, amount, balance_after, reason, video_id, operation_key)
     VALUES ($1, 1, 19, 'video_refund', $2, $3)`,
    [userA.id, vFailed.id, `video_refund:${vFailed.id}`],
  );

  const summary = await getAccountSummary(userA.id);

  assert.equal(summary.stats.totalVideos, 4);
  assert.equal(summary.stats.completedVideos, 2);
  assert.equal(summary.stats.renderingVideos, 1);
  assert.equal(summary.stats.failedVideos, 1);
  assert.equal(summary.stats.videosLast30Days, 3);
  assert.equal(summary.stats.creditsSpent, 3);
  assert.equal(summary.stats.creditsRefunded, 1);
  assert.equal(summary.stats.netCreditsSpent, 2);
  assert.equal(summary.stats.creditsPurchased, 10);
  assert.deepEqual(plain(summary.stats.paymentsByCurrency), [
    { currency: "INR", paidOrders: 1, totalPaidMinor: 9900 },
  ]);

  assert.deepEqual(plain(summary.byLanguage), [
    { language: "english", count: 2 },
    { language: "hindi", count: 1 },
    { language: "marathi", count: 1 },
  ]);

  // "cartoon" and "Cartoon" collapse into a single bucket.
  const cartoonBucket = summary.byStyle.find(
    (entry) => entry.style.toLowerCase() === "cartoon",
  );
  assert.equal(cartoonBucket?.count, 2);
  assert.equal(summary.byStyle.length, 3);

  // Recent activity links existing videos, keeps deleted video rows, and exposes packId.
  assert.ok(summary.recentActivity.length >= 5);
  assert.ok(summary.recentActivity.length <= 8);
  const purchaseRow = summary.recentActivity.find((r) => r.reason === "purchase");
  assert.equal(purchaseRow?.packId, "starter");
  const spendRow = summary.recentActivity.find((r) => r.videoId === v1.id);
  assert.equal(spendRow?.videoTitle, "Space Facts");
  const deletedRow = summary.recentActivity.find((r) => r.videoId === deletedVideoId);
  assert.equal(deletedRow?.videoTitle, null);
  assert.equal(
    summary.recentActivity.some((r) => r.videoTitle === "Secret Video"),
    false,
  );
});
