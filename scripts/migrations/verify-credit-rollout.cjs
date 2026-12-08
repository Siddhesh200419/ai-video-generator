// Entire rehearsal is local/in-memory. Does not read DATABASE_URL or contact Neon.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { PGlite } = require('@electric-sql/pglite');
const { drizzle } = require('drizzle-orm/pglite');
const { migrate } = require('drizzle-orm/pglite/migrator');
async function main() {
  const pg = new PGlite();
  try {
    const journal = JSON.parse(fs.readFileSync('drizzle/meta/_journal.json'));
    for (const entry of journal.entries.slice(0,6)) {
      let source=fs.readFileSync(`drizzle/${entry.tag}.sql`,'utf8');
      if(entry.idx===0) source=source.replace(/^\/\*$/m,'').replace(/^\*\/$/m,'');
      await pg.exec(source);
    }
    await pg.exec(`CREATE SCHEMA drizzle;
      CREATE TABLE drizzle.__drizzle_migrations(id serial PRIMARY KEY, hash text NOT NULL, created_at bigint);
      INSERT INTO users(name,email,picture_url,credits) VALUES ('Test','test@example.invalid','',3);
      INSERT INTO video_data(title,topic,script,video_style,voice,uid,created_by,status)
        SELECT 'Test','Test','Test','Test','Test',id,email,'completed' FROM users;`);
    const sql=fs.readFileSync(path.join(__dirname,'credit-ledger-rollout.sql'),'utf8');
    // Schema drift must abort before any baseline rows or ledger DDL commit.
    await pg.exec('ALTER TABLE users ADD COLUMN unexpected_column text');
    await assert.rejects(pg.exec(sql), /schema no longer matches/);
    await pg.exec('ROLLBACK');
    assert.equal((await pg.query('SELECT count(*)::int AS n FROM drizzle.__drizzle_migrations')).rows[0].n,0);
    assert.equal((await pg.query("SELECT to_regclass('public.credit_ledger') AS name")).rows[0].name,null);
    await pg.exec('ALTER TABLE users DROP COLUMN unexpected_column'); // Disposable local test only.
    await pg.exec(sql);
    const tracking=(await pg.query('SELECT hash,created_at::text FROM drizzle.__drizzle_migrations ORDER BY created_at')).rows;
    const manifest=JSON.parse(fs.readFileSync(path.join(__dirname,'credit-ledger-rollout-manifest.json')));
    assert.deepEqual(tracking,manifest.migrations.map(m=>({hash:m.hash,created_at:String(m.created_at)})));
    assert.equal((await pg.query('SELECT credits FROM users')).rows[0].credits,3);
    assert.equal((await pg.query('SELECT amount FROM credit_ledger')).rows[0].amount,3);
    // Same PgDialect migration algorithm used by drizzle-kit migrate: no replay.
    await migrate(drizzle(pg), { migrationsFolder:'./drizzle' });
    assert.deepEqual((await pg.query('SELECT hash,created_at::text FROM drizzle.__drizzle_migrations ORDER BY created_at')).rows,tracking);
    await assert.rejects(pg.exec(sql), /tracking is no longer empty/);
    await pg.exec('ROLLBACK');
    console.log('PASS: schema-drift abort, exact rollout, preserved balances, all seven hashes, future migrate is a no-op, repeat rollout aborts. No Neon writes.');
  } finally { await pg.close(); }
}
main().catch(error=>{console.error(error.message);process.exitCode=1;});
