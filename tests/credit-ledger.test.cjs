const assert = require("node:assert/strict");
const { readFile, readdir } = require("node:fs/promises");
const path = require("node:path");
const { test } = require("node:test");
const vm = require("node:vm");
const { PGlite } = require("@electric-sql/pglite");
const { sql } = require("drizzle-orm");
const { PgDialect } = require("drizzle-orm/pg-core");

const root = path.join(__dirname, "..");
const data = { title: "Space", topic: "Stars", script: "A short script", videoStyle: "Cinematic", voice: "Kore", language: "english" };

// Run the actual parameterized SQL against embedded PostgreSQL, not a mocked
// balance. PGlite serializes connections; this tests rollback and retry behavior,
// not multi-connection contention on a deployed Neon instance.
test("credit ledger PostgreSQL integration", async (t) => {
  const pg = new PGlite();
  t.after(() => pg.close());
  const dialect = new PgDialect();
  const db = { execute: (query) => {
    const compiled = dialect.sqlToQuery(query);
    return pg.query(compiled.sql, compiled.params);
  } };
  const context = vm.createContext({});
  const mocks = { "drizzle-orm": { sql }, "@/configs/db": { db }, "@/lib/creditPolicy": { CREDITS_PER_VIDEO: 1 } };
  const module = new vm.SourceTextModule(await readFile(path.join(root, "lib/credits.js"), "utf8"), { context });
  await module.link(async (id) => {
    const exports = mocks[id];
    return new vm.SyntheticModule(Object.keys(exports), function () {
      for (const [key, value] of Object.entries(exports)) this.setExport(key, value);
    }, { context });
  });
  await module.evaluate();
  const { createChargedVideo, failAndRefundVideoJobs } = module.namespace;

  // 0000 is an introspected baseline, commented out in the repository.
  // 0006/0007 are applied in order below (0007 alters a table 0006 creates).
  const migrations = (await readdir(path.join(root, "drizzle"))).filter((name) => /^\d+.*\.sql$/.test(name)).sort();
  for (const file of migrations.filter((name) => !name.startsWith("0006") && !name.startsWith("0007"))) {
    let source = await readFile(path.join(root, "drizzle", file), "utf8");
    if (file.startsWith("0000")) source = source.replace(/^\/\*$/m, "").replace(/^\*\/$/m, "");
    await pg.exec(source);
  }
  const insertUser = async (credits = 3) => (await pg.query(
    "INSERT INTO users(name,email,picture_url,credits) VALUES ('Test', gen_random_uuid()::text || '@test.local', '', $1) RETURNING *", [credits],
  )).rows[0];
  const oldUser = await insertUser(2);
  await pg.exec(await readFile(path.join(root, "drizzle/0006_credit_ledger.sql"), "utf8"));
  await pg.exec(await readFile(path.join(root, "drizzle/0007_razorpay_payments.sql"), "utf8"));
  const balance = async (user) => (await pg.query("SELECT credits FROM users WHERE id = $1", [user.id])).rows[0].credits;
  const ledger = async (user) => (await pg.query("SELECT * FROM credit_ledger WHERE user_id = $1", [user.id])).rows;
  const fail = (video) => failAndRefundVideoJobs(sql`video_data.id = ${video.id}::uuid`, "Test failure");
  const reconcile = async (user) => assert.equal((await ledger(user)).reduce((sum, row) => sum + row.amount, 0), await balance(user));

  await t.test("migration snapshots existing balances and signup logs one grant", async () => {
    assert.equal((await ledger(oldUser))[0].reason, "opening_balance");
    assert.equal((await ledger(oldUser))[0].balance_after, 2);
    const user = await insertUser();
    assert.equal((await ledger(user)).length, 1);
    assert.equal((await ledger(user))[0].reason, "welcome_grant");
    await pg.query("UPDATE users SET name = 'Updated' WHERE id = $1", [user.id]);
    assert.equal((await ledger(user)).length, 1);
    await reconcile(user);
  });

  await t.test("one remaining credit accepts only one of two submissions", async () => {
    const user = await insertUser(1);
    const results = await Promise.all([createChargedVideo(user, data), createChargedVideo(user, data)]);
    assert.equal(results.filter(Boolean).length, 1);
    assert.equal(await balance(user), 0);
    const video = results.find(Boolean);
    assert.equal(video.creditsCost, 1);
    assert.equal(video.uid, user.id);
    assert.equal(video.status, "pending");
    assert.equal((await ledger(user)).filter((row) => row.reason === "video_spend").length, 1);
    await reconcile(user);
  });

  await t.test("welcome ledger failure rolls back new account creation", async () => {
    const before = (await pg.query("SELECT count(*)::integer AS count FROM users")).rows[0].count;
    await pg.exec(`CREATE FUNCTION test_reject_welcome() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN IF NEW.reason = 'welcome_grant' THEN RAISE EXCEPTION 'injected welcome failure'; END IF; RETURN NEW; END $$;
      CREATE TRIGGER test_reject_welcome BEFORE INSERT ON credit_ledger FOR EACH ROW EXECUTE FUNCTION test_reject_welcome();`);
    try {
      await assert.rejects(insertUser(), /injected welcome failure/);
      assert.equal((await pg.query("SELECT count(*)::integer AS count FROM users")).rows[0].count, before);
    } finally { await pg.exec("DROP TRIGGER test_reject_welcome ON credit_ledger; DROP FUNCTION test_reject_welcome();"); }
  });

  await t.test("video insertion failure rolls the charge back", async () => {
    const user = await insertUser(1);
    await assert.rejects(createChargedVideo(user, { ...data, title: "x".repeat(256) }), /value too long/);
    assert.equal(await balance(user), 1);
    assert.equal((await ledger(user)).length, 1);
    assert.equal((await pg.query("SELECT * FROM video_data WHERE uid = $1", [user.id])).rows.length, 0);
  });

  await t.test("ledger failure rolls back both spend and video insertion", async () => {
    const user = await insertUser(1);
    await pg.exec(`CREATE FUNCTION test_reject_spend() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN IF NEW.reason = 'video_spend' THEN RAISE EXCEPTION 'injected ledger failure'; END IF; RETURN NEW; END $$;
      CREATE TRIGGER test_reject_spend BEFORE INSERT ON credit_ledger FOR EACH ROW EXECUTE FUNCTION test_reject_spend();`);
    try {
      await assert.rejects(createChargedVideo(user, data), /injected ledger failure/);
      assert.equal(await balance(user), 1);
      assert.equal((await ledger(user)).length, 1);
      assert.equal((await pg.query("SELECT * FROM video_data WHERE uid = $1", [user.id])).rows.length, 0);
    } finally { await pg.exec("DROP TRIGGER test_reject_spend ON credit_ledger; DROP FUNCTION test_reject_spend();"); }
  });

  await t.test("refund failure rolls back status, flag, balance and ledger; retry succeeds once", async () => {
    const user = await insertUser(1);
    const video = await createChargedVideo(user, data);
    await pg.exec(`CREATE FUNCTION test_reject_refund() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN IF NEW.reason = 'video_refund' THEN RAISE EXCEPTION 'injected refund failure'; END IF; RETURN NEW; END $$;
      CREATE TRIGGER test_reject_refund BEFORE INSERT ON credit_ledger FOR EACH ROW EXECUTE FUNCTION test_reject_refund();`);
    try {
      await assert.rejects(fail(video), /injected refund failure/);
      assert.equal(await balance(user), 0);
      const row = (await pg.query("SELECT * FROM video_data WHERE id = $1", [video.id])).rows[0];
      assert.equal(row.status, "pending");
      assert.equal(row.credits_refunded, false);
      assert.equal((await ledger(user)).length, 2);
    } finally { await pg.exec("DROP TRIGGER test_reject_refund ON credit_ledger; DROP FUNCTION test_reject_refund();"); }
    assert.equal((await fail(video)).length, 1);
    assert.equal((await fail(video)).length, 0);
    assert.equal(await balance(user), 1);
    assert.equal((await ledger(user)).filter((row) => row.reason === "video_refund").length, 1);
    await reconcile(user);
  });

  await t.test("bulk recovery records one refund per video with intermediate balances", async () => {
    const user = await insertUser(3);
    const other = await insertUser(1);
    await createChargedVideo(user, data);
    await createChargedVideo(user, data);
    await createChargedVideo(other, data);
    await failAndRefundVideoJobs(sql`video_data.uid IN (${user.id}::uuid, ${other.id}::uuid)`, "Expired");
    assert.equal(await balance(user), 3);
    assert.equal(await balance(other), 1);
    assert.deepEqual((await ledger(user)).filter((row) => row.reason === "video_refund").map((row) => row.balance_after).sort(), [2, 3]);
    await reconcile(user);
    await reconcile(other);
  });

  await t.test("completed videos do not get refunded and deleting them preserves history", async () => {
    const user = await insertUser(1);
    const video = await createChargedVideo(user, data);
    await pg.query("UPDATE video_data SET status = 'completed' WHERE id = $1", [video.id]);
    assert.equal((await fail(video)).length, 0);
    await pg.query("DELETE FROM video_data WHERE id = $1", [video.id]);
    assert.equal((await ledger(user)).length, 2);
    await reconcile(user);
  });

  await t.test("uncharged legacy jobs fail without a refund", async () => {
    const video = (await pg.query(`INSERT INTO video_data (title, topic, script, video_style, voice, uid, created_by)
      VALUES ('Old','Old','Old','Old','Kore',$1,$2) RETURNING id`, [oldUser.id, oldUser.email])).rows[0];
    await fail(video);
    assert.equal(await balance(oldUser), 2);
    assert.equal((await ledger(oldUser)).length, 1);
  });

  await t.test("ledger rejects mutations and duplicate operations", async () => {
    const entry = (await ledger(oldUser))[0];
    await assert.rejects(pg.query("UPDATE credit_ledger SET amount = 9 WHERE id = $1", [entry.id]), /append-only/);
    await assert.rejects(pg.query("DELETE FROM credit_ledger WHERE id = $1", [entry.id]), /append-only/);
    await assert.rejects(pg.exec("TRUNCATE credit_ledger"), /append-only/);
    await assert.rejects(pg.query(`INSERT INTO credit_ledger(user_id,amount,balance_after,reason,operation_key)
      VALUES ($1,2,2,'opening_balance',$2)`, [oldUser.id, entry.operation_key]), /unique/);
    await assert.rejects(pg.query("UPDATE users SET credits = -1 WHERE id = $1", [oldUser.id]), /users_credits_nonnegative/);
  });
});
