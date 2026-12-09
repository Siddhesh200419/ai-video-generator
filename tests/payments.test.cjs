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

async function loadModule(file, mocks) {
  const context = vm.createContext({ process, Buffer });
  const module = new vm.SourceTextModule(await readFile(path.join(root, file), "utf8"), { context });
  await module.link(async (id) => {
    const exports = mocks[id];
    if (!exports) throw new Error(`No mock provided for '${id}'`);
    return synthetic(context, exports);
  });
  await module.evaluate();
  return module.namespace;
}

// Purchase grants run against embedded PostgreSQL so the ledger's unique
// operation_key and CHECK constraints are the things under test, not a mock.
test("purchase grants are idempotent and reconcile with the ledger", async (t) => {
  const pg = new PGlite();
  t.after(() => pg.close());

  const dialect = new PgDialect();
  const db = { execute: (query) => {
    const compiled = dialect.sqlToQuery(query);
    return pg.query(compiled.sql, compiled.params);
  } };

  const { grantPurchaseCredits } = await loadModule("lib/credits.js", {
    "drizzle-orm": { sql },
    "@/configs/db": { db },
    "@/lib/creditPolicy": { CREDITS_PER_VIDEO: 1 },
  });

  const migrations = (await readdir(path.join(root, "drizzle"))).filter((name) => /^\d+.*\.sql$/.test(name)).sort();
  for (const file of migrations) {
    let source = await readFile(path.join(root, "drizzle", file), "utf8");
    if (file.startsWith("0000")) source = source.replace(/^\/\*$/m, "").replace(/^\*\/$/m, "");
    await pg.exec(source);
  }

  const insertUser = async (credits = 0) => (await pg.query(
    "INSERT INTO users(name,email,picture_url,credits) VALUES ('Test', gen_random_uuid()::text || '@test.local', '', $1) RETURNING *", [credits],
  )).rows[0];
  const balance = async (user) => (await pg.query("SELECT credits FROM users WHERE id = $1", [user.id])).rows[0].credits;
  const ledger = async (user) => (await pg.query("SELECT * FROM credit_ledger WHERE user_id = $1", [user.id])).rows;
  const reconcile = async (user) => assert.equal((await ledger(user)).reduce((sum, row) => sum + row.amount, 0), await balance(user));

  await t.test("a purchase credits the balance and logs one purchase row", async () => {
    const user = await insertUser();
    const result = await grantPurchaseCredits({
      userId: user.id, credits: 10, providerPaymentId: "pay_1", paymentId: nodeCrypto.randomUUID(),
    });
    assert.equal(result.inserted, true);
    assert.equal(result.balance, 10);
    const purchase = (await ledger(user)).filter((row) => row.reason === "purchase");
    assert.equal(purchase.length, 1);
    assert.equal(purchase[0].amount, 10);
    assert.equal(purchase[0].balance_after, 10);
    assert.equal(purchase[0].operation_key, "purchase:pay_1");
    await reconcile(user);
  });

  await t.test("a replayed webhook credits nothing extra", async () => {
    const user = await insertUser();
    await grantPurchaseCredits({ userId: user.id, credits: 25, providerPaymentId: "pay_2", paymentId: nodeCrypto.randomUUID() });
    const replay = await grantPurchaseCredits({ userId: user.id, credits: 25, providerPaymentId: "pay_2", paymentId: nodeCrypto.randomUUID() });
    assert.equal(replay.inserted, false);
    assert.equal(replay.balance, 25);
    assert.equal(await balance(user), 25);
    assert.equal((await ledger(user)).filter((row) => row.reason === "purchase").length, 1);
    await reconcile(user);
  });

  await t.test("concurrent duplicate deliveries credit exactly once", async () => {
    const user = await insertUser();
    const results = await Promise.all([
      grantPurchaseCredits({ userId: user.id, credits: 5, providerPaymentId: "pay_3", paymentId: nodeCrypto.randomUUID() }),
      grantPurchaseCredits({ userId: user.id, credits: 5, providerPaymentId: "pay_3", paymentId: nodeCrypto.randomUUID() }),
    ]);
    assert.equal(results.filter((r) => r.inserted).length, 1);
    assert.equal(await balance(user), 5);
    await reconcile(user);
  });

  await t.test("a negative purchase is rejected by the ledger constraint", async () => {
    const user = await insertUser();
    await assert.rejects(
      grantPurchaseCredits({ userId: user.id, credits: -5, providerPaymentId: "pay_4", paymentId: nodeCrypto.randomUUID() }),
      /check constraint/,
    );
    assert.equal(await balance(user), 0);
    assert.equal((await ledger(user)).filter((row) => row.reason === "purchase").length, 0);
  });
});

// Signature verification is pure crypto: no database needed.
test("razorpay webhook signature verification", async () => {
  process.env.RAZORPAY_WEBHOOK_SECRET = "whsec_test_secret";
  const { verifyRazorpaySignature } = await loadModule("lib/razorpay.js", {
    "node:crypto": { default: nodeCrypto, ...nodeCrypto },
  });

  const body = JSON.stringify({ event: "payment.captured" });
  const good = nodeCrypto.createHmac("sha256", "whsec_test_secret").update(body).digest("hex");
  const bad = nodeCrypto.createHmac("sha256", "wrong_secret").update(body).digest("hex");

  assert.equal(verifyRazorpaySignature(body, good), true);
  assert.equal(verifyRazorpaySignature(body, bad), false);
  assert.equal(verifyRazorpaySignature(body, undefined), false);
  assert.equal(verifyRazorpaySignature(body + " ", good), false);

  delete process.env.RAZORPAY_WEBHOOK_SECRET;
  assert.equal(verifyRazorpaySignature(body, good), false);
});

// Checkout signature: HMAC over "<order_id>|<payment_id>" keyed by the API
// secret. This is the path that works without a webhook.
test("razorpay checkout signature verification", async () => {
  process.env.RAZORPAY_KEY_SECRET = "key_secret_test";
  const { verifyCheckoutSignature } = await loadModule("lib/razorpay.js", {
    "node:crypto": { default: nodeCrypto, ...nodeCrypto },
  });

  const orderId = "order_ABC123";
  const paymentId = "pay_XYZ789";
  const good = nodeCrypto
    .createHmac("sha256", "key_secret_test")
    .update(`${orderId}|${paymentId}`)
    .digest("hex");

  assert.equal(verifyCheckoutSignature({ orderId, paymentId, signature: good }), true);
  assert.equal(
    verifyCheckoutSignature({ orderId, paymentId: "pay_other", signature: good }),
    false,
  );
  assert.equal(verifyCheckoutSignature({ orderId, paymentId, signature: undefined }), false);

  delete process.env.RAZORPAY_KEY_SECRET;
  assert.equal(verifyCheckoutSignature({ orderId, paymentId, signature: good }), false);
});
