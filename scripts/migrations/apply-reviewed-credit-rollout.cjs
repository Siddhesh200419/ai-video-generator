// Run ONLY after reviewing credit-ledger-rollout.sql and explicitly approving it.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { Pool, neonConfig } = require('@neondatabase/serverless');
neonConfig.webSocketConstructor = require('ws');
require('dotenv').config({ path: '.env.local', quiet: true });
require('dotenv').config({ path: '.env', quiet: true });
const hash = source => crypto.createHash('sha256').update(source).digest('hex');
async function main() {
  if (process.argv[2] !== '--apply-reviewed') throw new Error('Review the SQL first. Execution requires --apply-reviewed.');
  const manifest = JSON.parse(fs.readFileSync(path.join(__dirname,'credit-ledger-rollout-manifest.json')));
  const source = fs.readFileSync(path.join(__dirname,'credit-ledger-rollout.sql'),'utf8');
  const target = new URL(process.env.DATABASE_URL);
  if (hash(target.host + target.pathname) !== manifest.connectionTargetSha256) throw new Error('Database target differs from the inspected target');
  if (hash(source) !== manifest.sqlSha256) throw new Error('Rollout SQL changed since review preparation');
  const journal = JSON.parse(fs.readFileSync('drizzle/meta/_journal.json'));
  if (journal.entries.length !== manifest.migrations.length) throw new Error('Migration journal changed');
  for (const [i,m] of manifest.migrations.entries()) {
    if (hash(fs.readFileSync(`drizzle/${m.tag}.sql`)) !== m.hash || journal.entries[i].tag !== m.tag || journal.entries[i].when !== m.created_at) {
      throw new Error(`Migration file/journal changed: ${m.tag}`);
    }
  }
  const pool = new Pool({ connectionString:process.env.DATABASE_URL, max:1 });
  const client = await pool.connect();
  try {
    await client.query(source);
    console.log('Committed: verified baseline 0000–0005, applied 0006, recorded all seven hashes.');
    const result = await client.query(`SELECT
      (SELECT count(*) FROM public.users) AS users,
      (SELECT count(*) FROM public.video_data) AS videos,
      (SELECT sum(credits) FROM public.users) AS total_credits,
      (SELECT count(*) FROM public.credit_ledger) AS ledger_entries,
      (SELECT count(*) FROM drizzle.__drizzle_migrations) AS tracked_migrations`);
    console.log(result.rows[0]);
  } catch (error) {
    await client.query('ROLLBACK').catch(()=>{});
    console.error('Execution/verification failed. If connectivity failed during COMMIT, inspect tracking before retrying.');
    throw error;
  } finally { client.release(); await pool.end(); }
}
main().catch(error => { console.error(error.message); process.exitCode=1; });
