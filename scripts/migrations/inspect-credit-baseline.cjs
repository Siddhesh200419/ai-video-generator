// Read-only Neon inspection; historical SQL executes ONLY in disposable PGlite.
const fs = require('node:fs');
const path = require('node:path');
const { neon } = require('@neondatabase/serverless');
const { PGlite } = require('@electric-sql/pglite');
const { readMigrationFiles } = require('drizzle-orm/migrator');
require('dotenv').config({ path: '.env.local', quiet: true });
require('dotenv').config({ path: '.env', quiet: true });

const catalog = `SELECT jsonb_build_object(
  'tables', (SELECT jsonb_agg(to_jsonb(x) ORDER BY x.name) FROM (
    SELECT c.relname AS name, c.relkind, c.relrowsecurity, c.relforcerowsecurity
    FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
    WHERE n.nspname='public' AND c.relname IN ('users','video_data')
  ) x),
  'columns', (SELECT jsonb_agg(to_jsonb(x) ORDER BY x.table_name,x.name) FROM (
    SELECT c.relname AS table_name,a.attname AS name,format_type(a.atttypid,a.atttypmod) AS type,
      a.attnotnull, a.attidentity, a.attgenerated, pg_get_expr(d.adbin,d.adrelid) AS default_value
    FROM pg_attribute a JOIN pg_class c ON c.oid=a.attrelid JOIN pg_namespace n ON n.oid=c.relnamespace
    LEFT JOIN pg_attrdef d ON d.adrelid=a.attrelid AND d.adnum=a.attnum
    WHERE n.nspname='public' AND c.relname IN ('users','video_data') AND a.attnum>0 AND NOT a.attisdropped
  ) x),
  'constraints', (SELECT jsonb_agg(to_jsonb(x) ORDER BY x.table_name,x.name) FROM (
    SELECT c.relname AS table_name,k.conname AS name,k.contype,k.convalidated,
      pg_get_constraintdef(k.oid) AS definition FROM pg_constraint k
    JOIN pg_class c ON c.oid=k.conrelid JOIN pg_namespace n ON n.oid=c.relnamespace
    WHERE n.nspname='public' AND c.relname IN ('users','video_data')
  ) x),
  'indexes', (SELECT jsonb_agg(to_jsonb(x) ORDER BY x.table_name,x.name) FROM (
    SELECT c.relname AS table_name,ic.relname AS name,i.indisvalid,i.indisready,
      pg_get_indexdef(i.indexrelid) AS definition FROM pg_index i
    JOIN pg_class c ON c.oid=i.indrelid JOIN pg_class ic ON ic.oid=i.indexrelid
    JOIN pg_namespace n ON n.oid=c.relnamespace
    WHERE n.nspname='public' AND c.relname IN ('users','video_data')
  ) x),
  'triggers', (SELECT jsonb_agg(to_jsonb(x) ORDER BY x.table_name,x.name) FROM (
    SELECT c.relname AS table_name,t.tgname AS name,t.tgenabled,pg_get_triggerdef(t.oid) AS definition
    FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid JOIN pg_namespace n ON n.oid=c.relnamespace
    WHERE n.nspname='public' AND c.relname IN ('users','video_data') AND NOT t.tgisinternal
  ) x),
  'policies', (SELECT jsonb_agg(to_jsonb(x) ORDER BY x.tablename,x.policyname) FROM (
    SELECT tablename,policyname,permissive,roles,cmd,qual,with_check FROM pg_policies
    WHERE schemaname='public' AND tablename IN ('users','video_data')
  ) x)
) AS schema`;

async function main() {
  const migrations = readMigrationFiles({ migrationsFolder: './drizzle' });
  const journal = JSON.parse(fs.readFileSync('drizzle/meta/_journal.json'));
  if (journal.entries.length !== 7) throw new Error('Expected exactly migrations 0000–0006');
  const pg = new PGlite();
  let expected;
  try {
    for (const entry of journal.entries.slice(0,6)) {
      let source = fs.readFileSync(`drizzle/${entry.tag}.sql`, 'utf8');
      if (entry.idx === 0) source = source.replace(/^\/\*$/m,'').replace(/^\*\/$/m,'');
      await pg.exec(source);
    }
    expected = (await pg.query(catalog)).rows[0].schema;
  } finally { await pg.close(); }
  const connection = neon(process.env.DATABASE_URL);
  const queries = [catalog,
    `SELECT current_database() AS database, current_schema() AS schema,
      to_regclass('public.credit_ledger')::text AS ledger,
      to_regclass('drizzle.__drizzle_migrations')::text AS tracking`,
    `SELECT id,hash,created_at FROM drizzle.__drizzle_migrations ORDER BY created_at,id`,
    `SELECT column_name,data_type,is_nullable,column_default FROM information_schema.columns
     WHERE table_schema='drizzle' AND table_name='__drizzle_migrations' ORDER BY ordinal_position`,
    `SELECT conname,contype,pg_get_constraintdef(oid) AS definition FROM pg_constraint
     WHERE conrelid='drizzle.__drizzle_migrations'::regclass ORDER BY conname`,
    `SELECT (SELECT count(*) FROM users)::integer AS users,
      (SELECT count(*) FROM video_data)::integer AS videos,
      (SELECT coalesce(sum(credits),0)::text FROM users) AS total_credits,
      (SELECT count(*) FROM users WHERE credits<0)::integer AS negative_balances,
      (SELECT count(*) FROM video_data WHERE credits_cost<0)::integer AS negative_costs,
      (SELECT count(*) FROM video_data WHERE status='failed' AND credits_cost>0 AND NOT credits_refunded)::integer AS unrefunded_failed,
      (SELECT count(*) FROM video_data WHERE status IN ('pending','generating'))::integer AS active_jobs`,
    `SELECT n.nspname,p.proname,pg_get_function_identity_arguments(p.oid) AS arguments
     FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
     WHERE n.nspname='public' AND p.proname IN ('record_welcome_credits','reject_credit_ledger_mutation')`,
  ];
  const results = await connection.transaction(queries.map(q => connection.query(q)), {
    readOnly: true, isolationLevel: 'RepeatableRead',
  });
  const actual = results[0][0].schema;
  const differences = Object.keys(expected).filter(key => JSON.stringify(expected[key]) !== JSON.stringify(actual[key]));
  const report = { inspectedAt: new Date().toISOString(), matchesThrough0005: differences.length === 0,
    differences, target: results[1][0], trackingRows: results[2], trackingColumns: results[3],
    trackingConstraints: results[4], counts: results[5][0], conflictingFunctions: results[6],
    migrations: migrations.map((m,i) => ({ tag: journal.entries[i].tag, hash:m.hash, created_at:m.folderMillis })),
    expected, actual };
  fs.writeFileSync('/tmp/reelforge-credit-baseline-inspection.json', JSON.stringify(report,null,2));
  fs.writeFileSync('/tmp/reelforge-credit-schema-query.sql',catalog);
  const { expected: omitExpected, actual: omitActual, ...summary } = report;
  console.log(JSON.stringify(summary,null,2));
  if (differences.length) for (const key of differences) console.log(JSON.stringify({key,expected:expected[key],actual:actual[key]},null,2));
}
main().catch(error => { console.error(error.message); process.exitCode=1; });
