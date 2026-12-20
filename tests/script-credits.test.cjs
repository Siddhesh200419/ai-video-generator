const assert = require("node:assert/strict");
const { readFile } = require("node:fs/promises");
const path = require("node:path");
const { test } = require("node:test");
const vm = require("node:vm");

async function harness({ credits = 1, authStatus, limited = false } = {}) {
  let calls = 0;
  const user = { id: "verified-user", credits };
  const context = vm.createContext({ console, process: { env: {} } });
  const mocks = {
    "next/server": { NextResponse: { json: (body, init) => ({ body, status: init?.status || 200, headers: init?.headers }) } },
    "@/lib/auth": {
      requireUser: async () => {
        if (authStatus) throw { status: authStatus };
        return user;
      },
      authErrorResponse: (error) => ({ status: error.status }),
    },
    "@/lib/ratelimit": { rateLimit: async () => limited ? { status: 429 } : null },
    "@/config/AiModel": { generateScript: { sendMessage: async () => {
      calls++;
      return { response: { text: () => JSON.stringify({ scripts: [
        { content: Array(70).fill("first").join(" ") },
        { content: Array(70).fill("second").join(" ") },
      ] }) } };
    } } },
  };
  async function load(id) {
    let module;
    if (mocks[id]) {
      const exports = mocks[id];
      module = new vm.SyntheticModule(Object.keys(exports), function () {
        for (const [key, value] of Object.entries(exports)) this.setExport(key, value);
      }, { context });
    } else {
      const file = id === "@/lib/creditPolicy"
        ? "lib/creditPolicy.js"
        : id === "@/lib/scriptInputLimits"
          ? "lib/scriptInputLimits.js"
          : id;
      module = new vm.SourceTextModule(await readFile(path.join(__dirname, "..", file), "utf8"), { context });
    }
    await module.link(load);
    return module;
  }
  const scripts = await load("app/api/generate-script/route.jsx");
  await scripts.evaluate();
  const balance = await load("app/api/credits/route.js");
  await balance.evaluate();
  return {
    user,
    calls: () => calls,
    generate: (body = { topic: "Space" }) => scripts.namespace.POST({ json: async () => body }),
    balance: () => balance.namespace.GET({}),
  };
}

for (const credits of [0, -1, null, "3"]) {
  test(`script generation rejects balance ${JSON.stringify(credits)} without calling AI`, async () => {
    const h = await harness({ credits });
    const response = await h.generate({ topic: "Space", credits: 999, uid: "someone-else" });
    assert.equal(response.status, 402);
    assert.equal(response.body.code, "INSUFFICIENT_CREDITS");
    assert.equal(h.calls(), 0);
  });
}

test("scripts require a credit but never deduct one", async () => {
  const h = await harness();
  assert.equal((await h.generate()).status, 200);
  assert.equal(h.calls(), 1);
  assert.equal(h.user.credits, 1);
  h.user.credits = 0; // Another request spent the remaining balance.
  assert.equal((await h.generate()).status, 402);
  assert.equal(h.calls(), 1);
});

test("unauthenticated requests cannot generate scripts or read credits", async () => {
  const h = await harness({ authStatus: 401 });
  assert.equal((await h.generate()).status, 401);
  assert.equal((await h.balance()).status, 401);
  assert.equal(h.calls(), 0);
});

test("rate limiting still prevents script provider calls", async () => {
  const h = await harness({ limited: true });
  assert.equal((await h.generate()).status, 429);
  assert.equal((await h.balance()).status, 429);
  assert.equal(h.calls(), 0);
});

test("script generation accepts inputs at the configured character limits", async () => {
  const h = await harness();
  const response = await h.generate({
    title: "t".repeat(255),
    topic: "p".repeat(5000),
  });
  assert.equal(response.status, 200);
  assert.equal(h.calls(), 1);
});

test("script generation rejects inputs over the configured character limits", async () => {
  const h = await harness();
  const titleResponse = await h.generate({ title: "t".repeat(256) });
  const topicResponse = await h.generate({ topic: "p".repeat(5001) });
  assert.equal(titleResponse.status, 400);
  assert.match(titleResponse.body.error, /255 characters or fewer/);
  assert.equal(topicResponse.status, 400);
  assert.match(topicResponse.body.error, /5000 characters or fewer/);
  assert.equal(h.calls(), 0);
});

test("balance endpoint returns current authenticated balance without caching", async () => {
  const h = await harness({ credits: 0 });
  const response = await h.balance();
  assert.equal(response.status, 200);
  assert.equal(response.body.credits, 0);
  assert.equal(response.headers["Cache-Control"], "private, no-store");
  h.user.credits = 1;
  assert.equal((await h.balance()).body.credits, 1);
});
