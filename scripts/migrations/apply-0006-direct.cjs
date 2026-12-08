// Direct application of migration 0006 + baseline recording.
// Uses neon Pool (client.query executes raw SQL strings).
const fs = require("node:fs");
const crypto = require("node:crypto");
const { Pool, neonConfig } = require("@neondatabase/serverless");
neonConfig.webSocketConstructor = require("ws");
require("dotenv").config({ path: ".env", quiet: true });

const hash = (s) => crypto.createHash("sha256").update(s).digest("hex");

async function main() {
  const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 1 });
  const client = await pool.connect();

  try {
    // 1. Read and split migration 0006
    const migration = fs.readFileSync("drizzle/0006_credit_ledger.sql", "utf8");
    const statements = migration
      .split("--> statement-breakpoint")
      .map((s) => s.trim())
      .filter(Boolean);

    console.log(`Migration 0006 has ${statements.length} statements`);

    // 2. Execute each statement
    for (let i = 0; i < statements.length; i++) {
      const stmt = statements[i];
      try {
        await client.query(stmt);
        console.log(`  [${i + 1}/${statements.length}] OK`);
      } catch (err) {
        if (
          err.code === "42P07" || err.code === "42710" ||
          err.code === "42P06" || err.code === "42723" ||
          err.code === "23505"
        ) {
          console.log(`  [${i + 1}/${statements.length}] skipped (${err.code})`);
        } else {
          console.error(`  [${i + 1}/${statements.length}] FAILED:`, err.message);
          throw err;
        }
      }
    }

    // 3. Record all 7 migrations in drizzle tracking
    const journal = JSON.parse(fs.readFileSync("drizzle/meta/_journal.json"));
    for (const entry of journal.entries) {
      const fileHash = hash(fs.readFileSync(`drizzle/${entry.tag}.sql`));
      await client.query(
        `INSERT INTO drizzle.__drizzle_migrations (hash, created_at) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
        [fileHash, entry.when],
      );
    }
    console.log("Recorded all migration hashes in drizzle.__drizzle_migrations");

    // 4. Verify
    const result = await client.query(`
      SELECT
        (SELECT count(*) FROM public.users) AS users,
        (SELECT count(*) FROM public.video_data) AS videos,
        (SELECT sum(credits) FROM public.users) AS total_credits,
        (SELECT count(*) FROM public.credit_ledger) AS ledger_entries,
        (SELECT count(*) FROM drizzle.__drizzle_migrations) AS tracked_migrations
    `);
    console.log("Verification:", result.rows[0]);
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((e) => {
  console.error("FATAL:", e.message);
  process.exit(1);
});
