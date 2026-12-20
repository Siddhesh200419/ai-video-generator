const assert = require("node:assert/strict");
const { readFile } = require("node:fs/promises");
const { test } = require("node:test");
const vm = require("node:vm");

const id = "f61b98b4-3ba2-44e9-9d92-98010fac69f2";

async function sharingHarness(row) {
  let queries = 0;
  const mocks = {
    "@/configs/schema": { videoData: { id: "id", title: "title", downloadUrl: "downloadUrl", status: "status" } },
    "drizzle-orm": {
      eq: (key, value) => (record) => record[key] === value,
      and: (...checks) => (record) => checks.every((check) => check(record)),
    },
    "@/configs/db": { db: { select: (columns) => {
      queries++;
      return { from: () => ({ where: (matches) => ({ limit: async () =>
        row && matches(row) ? [Object.fromEntries(Object.entries(columns).map(([name, column]) => [name, row[column]]))] : [],
      }) }) };
    } } },
  };
  const modules = new Map();
  async function load(name) {
    if (modules.has(name)) return modules.get(name);
    const exports = mocks[name];
    const mod = exports
      ? new vm.SyntheticModule(Object.keys(exports), function () {
          for (const [key, value] of Object.entries(exports)) this.setExport(key, value);
        })
      : new vm.SourceTextModule(await readFile(`${name.replace("@/", "")}.js`, "utf8"));
    modules.set(name, mod);
    await mod.link(load);
    return mod;
  }
  const mod = await load("@/lib/sharedVideo");
  await mod.evaluate();
  return { get: mod.namespace.getSharedVideo, queries: () => queries, urls: modules.get("@/lib/shareVideo").namespace };
}

test("shared links use the app origin and never invent a production domain", async () => {
  const { urls } = await sharingHarness();
  assert.equal(urls.videoShareUrl(id, "https://videos.example.com"), `https://videos.example.com/share/${id}`);
  assert.equal(urls.videoShareUrl(id, ""), `/share/${id}`);
  assert.equal(urls.videoShareUrl(null, "https://videos.example.com"), "");
});

test("public shares expose only completed video title and media URL", async () => {
  const h = await sharingHarness({ id, title: "A short", downloadUrl: "https://assets.example.com/out.mp4", status: "completed", uid: "private-owner", createdBy: "private@example.com", script: "Private script" });
  const video = await h.get(id);
  assert.deepEqual(Object.keys(video).sort(), ["downloadUrl", "title"]);
  assert.equal(video.title, "A short");
  assert.equal(await h.get("not-a-uuid"), null);
  assert.equal(h.queries(), 1);
  assert.equal(await h.get("00000000-0000-0000-0000-000000000000"), null);
});

test("pending, failed, missing, and invalid media cannot be shared", async () => {
  for (const row of [
    undefined,
    { id, status: "pending", downloadUrl: "https://assets.example.com/out.mp4" },
    { id, status: "failed", downloadUrl: "https://assets.example.com/out.mp4" },
    { id, status: "completed", downloadUrl: null },
    { id, status: "completed", downloadUrl: "javascript:alert(1)" },
  ]) {
    const h = await sharingHarness(row);
    assert.equal(await h.get(id), null);
  }
});

test("versioned routes delegate to the same protected handlers as legacy routes", async () => {
  const cases = {
    videos: { GET: "@/app/api/videos/route", POST: "@/app/api/generate-video-data/route" },
    "videos/[id]": { GET: "@/app/api/video/[id]/route", DELETE: "@/app/api/video/[id]/route" },
    "videos/[id]/download": { GET: "@/app/api/video/[id]/download/route" },
    scripts: { POST: "@/app/api/generate-script/route" },
    audio: { POST: "@/app/api/generate-audio/route" },
    voices: { GET: "@/app/api/voices/route" },
    "users/me": { GET: "@/app/api/user/route", POST: "@/app/api/user/route", PATCH: "@/app/api/user/route" },
    "users/me/credits": { GET: "@/app/api/credits/route" },
    payments: { GET: "@/app/api/payments/route" },
    "payments/checkout": { POST: "@/app/api/payments/checkout/route" },
    "payments/verify": { POST: "@/app/api/payments/verify/route" },
  };
  for (const [route, methods] of Object.entries(cases)) {
    const mod = new vm.SourceTextModule(await readFile(`app/api/v1/${route}/route.js`, "utf8"));
    await mod.link((source) => new vm.SyntheticModule(["GET", "POST", "PATCH", "DELETE"], function () {
      for (const method of ["GET", "POST", "PATCH", "DELETE"]) this.setExport(method, () => `${method} ${source}`);
    }));
    await mod.evaluate();
    for (const [method, source] of Object.entries(methods)) {
      assert.equal(mod.namespace[method](), `${method} ${source}`);
    }
  }
});
