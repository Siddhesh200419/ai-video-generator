-- REVIEW REQUIRED. Prepared from the read-only inspection at 2026-12-08T06:19:30.185Z.
-- Pause all app/worker writes and take a Neon snapshot before executing.
-- Historical files 0000–0005 are NOT executed. No existing tables are dropped.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';
SET LOCAL search_path = public, pg_catalog;
LOCK TABLE public.users, public.video_data, drizzle.__drizzle_migrations IN ACCESS EXCLUSIVE MODE;

DO $preflight$
BEGIN
  IF EXISTS (SELECT 1 FROM drizzle.__drizzle_migrations) THEN
    RAISE EXCEPTION 'Migration tracking is no longer empty; stop and inspect';
  END IF;
  IF to_regclass('public.credit_ledger') IS NOT NULL THEN
    RAISE EXCEPTION 'credit_ledger already exists; stop and inspect';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
    WHERE n.nspname='public' AND p.proname IN ('record_welcome_credits','reject_credit_ledger_mutation')) THEN
    RAISE EXCEPTION 'Ledger function name collision';
  END IF;
  IF (SELECT schema FROM (SELECT jsonb_build_object(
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
) AS schema) inspected) IS DISTINCT FROM
    $expected${"tables":[{"name":"users","relkind":"r","relrowsecurity":false,"relforcerowsecurity":false},{"name":"video_data","relkind":"r","relrowsecurity":false,"relforcerowsecurity":false}],"columns":[{"name":"created_at","type":"timestamp with time zone","attnotnull":true,"table_name":"users","attidentity":"","attgenerated":"","default_value":"now()"},{"name":"credits","type":"integer","attnotnull":true,"table_name":"users","attidentity":"","attgenerated":"","default_value":"3"},{"name":"email","type":"character varying(255)","attnotnull":true,"table_name":"users","attidentity":"","attgenerated":"","default_value":null},{"name":"firebase_uid","type":"character varying(255)","attnotnull":false,"table_name":"users","attidentity":"","attgenerated":"","default_value":null},{"name":"id","type":"uuid","attnotnull":true,"table_name":"users","attidentity":"","attgenerated":"","default_value":"gen_random_uuid()"},{"name":"name","type":"character varying(255)","attnotnull":true,"table_name":"users","attidentity":"","attgenerated":"","default_value":null},{"name":"picture_url","type":"text","attnotnull":true,"table_name":"users","attidentity":"","attgenerated":"","default_value":null},{"name":"audio_url","type":"text","attnotnull":false,"table_name":"video_data","attidentity":"","attgenerated":"","default_value":null},{"name":"caption","type":"jsonb","attnotnull":false,"table_name":"video_data","attidentity":"","attgenerated":"","default_value":null},{"name":"caption_json","type":"jsonb","attnotnull":false,"table_name":"video_data","attidentity":"","attgenerated":"","default_value":null},{"name":"created_at","type":"timestamp with time zone","attnotnull":true,"table_name":"video_data","attidentity":"","attgenerated":"","default_value":"now()"},{"name":"created_by","type":"character varying(255)","attnotnull":true,"table_name":"video_data","attidentity":"","attgenerated":"","default_value":null},{"name":"credits_cost","type":"integer","attnotnull":true,"table_name":"video_data","attidentity":"","attgenerated":"","default_value":"0"},{"name":"credits_refunded","type":"boolean","attnotnull":true,"table_name":"video_data","attidentity":"","attgenerated":"","default_value":"false"},{"name":"current_step","type":"character varying(50)","attnotnull":true,"table_name":"video_data","attidentity":"","attgenerated":"","default_value":"'queued'::character varying"},{"name":"download_url","type":"text","attnotnull":false,"table_name":"video_data","attidentity":"","attgenerated":"","default_value":null},{"name":"error_message","type":"text","attnotnull":false,"table_name":"video_data","attidentity":"","attgenerated":"","default_value":null},{"name":"id","type":"uuid","attnotnull":true,"table_name":"video_data","attidentity":"","attgenerated":"","default_value":"gen_random_uuid()"},{"name":"images","type":"jsonb","attnotnull":false,"table_name":"video_data","attidentity":"","attgenerated":"","default_value":null},{"name":"language","type":"character varying(50)","attnotnull":true,"table_name":"video_data","attidentity":"","attgenerated":"","default_value":"'english'::character varying"},{"name":"progress","type":"integer","attnotnull":true,"table_name":"video_data","attidentity":"","attgenerated":"","default_value":"0"},{"name":"script","type":"text","attnotnull":true,"table_name":"video_data","attidentity":"","attgenerated":"","default_value":null},{"name":"status","type":"character varying(50)","attnotnull":true,"table_name":"video_data","attidentity":"","attgenerated":"","default_value":"'pending'::character varying"},{"name":"title","type":"character varying(255)","attnotnull":true,"table_name":"video_data","attidentity":"","attgenerated":"","default_value":null},{"name":"topic","type":"text","attnotnull":true,"table_name":"video_data","attidentity":"","attgenerated":"","default_value":null},{"name":"uid","type":"uuid","attnotnull":true,"table_name":"video_data","attidentity":"","attgenerated":"","default_value":null},{"name":"video_style","type":"character varying(100)","attnotnull":true,"table_name":"video_data","attidentity":"","attgenerated":"","default_value":null},{"name":"voice","type":"character varying(100)","attnotnull":true,"table_name":"video_data","attidentity":"","attgenerated":"","default_value":null}],"indexes":[{"name":"users_email_unique","definition":"CREATE UNIQUE INDEX users_email_unique ON public.users USING btree (email)","indisready":true,"indisvalid":true,"table_name":"users"},{"name":"users_firebase_uid_unique","definition":"CREATE UNIQUE INDEX users_firebase_uid_unique ON public.users USING btree (firebase_uid)","indisready":true,"indisvalid":true,"table_name":"users"},{"name":"users_pkey","definition":"CREATE UNIQUE INDEX users_pkey ON public.users USING btree (id)","indisready":true,"indisvalid":true,"table_name":"users"},{"name":"video_data_pkey","definition":"CREATE UNIQUE INDEX video_data_pkey ON public.video_data USING btree (id)","indisready":true,"indisvalid":true,"table_name":"video_data"},{"name":"video_data_uid_created_at_idx","definition":"CREATE INDEX video_data_uid_created_at_idx ON public.video_data USING btree (uid, created_at)","indisready":true,"indisvalid":true,"table_name":"video_data"}],"policies":null,"triggers":null,"constraints":[{"name":"users_created_at_not_null","contype":"n","definition":"NOT NULL created_at","table_name":"users","convalidated":true},{"name":"users_credits_not_null","contype":"n","definition":"NOT NULL credits","table_name":"users","convalidated":true},{"name":"users_email_not_null","contype":"n","definition":"NOT NULL email","table_name":"users","convalidated":true},{"name":"users_email_unique","contype":"u","definition":"UNIQUE (email)","table_name":"users","convalidated":true},{"name":"users_firebase_uid_unique","contype":"u","definition":"UNIQUE (firebase_uid)","table_name":"users","convalidated":true},{"name":"users_id_not_null","contype":"n","definition":"NOT NULL id","table_name":"users","convalidated":true},{"name":"users_name_not_null","contype":"n","definition":"NOT NULL name","table_name":"users","convalidated":true},{"name":"users_picture_url_not_null","contype":"n","definition":"NOT NULL picture_url","table_name":"users","convalidated":true},{"name":"users_pkey","contype":"p","definition":"PRIMARY KEY (id)","table_name":"users","convalidated":true},{"name":"video_data_created_at_not_null","contype":"n","definition":"NOT NULL created_at","table_name":"video_data","convalidated":true},{"name":"video_data_created_by_not_null","contype":"n","definition":"NOT NULL created_by","table_name":"video_data","convalidated":true},{"name":"video_data_credits_cost_not_null","contype":"n","definition":"NOT NULL credits_cost","table_name":"video_data","convalidated":true},{"name":"video_data_credits_refunded_not_null","contype":"n","definition":"NOT NULL credits_refunded","table_name":"video_data","convalidated":true},{"name":"video_data_current_step_not_null","contype":"n","definition":"NOT NULL current_step","table_name":"video_data","convalidated":true},{"name":"video_data_id_not_null","contype":"n","definition":"NOT NULL id","table_name":"video_data","convalidated":true},{"name":"video_data_language_not_null","contype":"n","definition":"NOT NULL language","table_name":"video_data","convalidated":true},{"name":"video_data_pkey","contype":"p","definition":"PRIMARY KEY (id)","table_name":"video_data","convalidated":true},{"name":"video_data_progress_not_null","contype":"n","definition":"NOT NULL progress","table_name":"video_data","convalidated":true},{"name":"video_data_script_not_null","contype":"n","definition":"NOT NULL script","table_name":"video_data","convalidated":true},{"name":"video_data_status_not_null","contype":"n","definition":"NOT NULL status","table_name":"video_data","convalidated":true},{"name":"video_data_title_not_null","contype":"n","definition":"NOT NULL title","table_name":"video_data","convalidated":true},{"name":"video_data_topic_not_null","contype":"n","definition":"NOT NULL topic","table_name":"video_data","convalidated":true},{"name":"video_data_uid_not_null","contype":"n","definition":"NOT NULL uid","table_name":"video_data","convalidated":true},{"name":"video_data_uid_users_id_fk","contype":"f","definition":"FOREIGN KEY (uid) REFERENCES users(id) ON DELETE CASCADE","table_name":"video_data","convalidated":true},{"name":"video_data_video_style_not_null","contype":"n","definition":"NOT NULL video_style","table_name":"video_data","convalidated":true},{"name":"video_data_voice_not_null","contype":"n","definition":"NOT NULL voice","table_name":"video_data","convalidated":true}]}$expected$::jsonb THEN
    RAISE EXCEPTION 'Live schema no longer matches the verified 0005 baseline';
  END IF;
  IF EXISTS (SELECT 1 FROM public.users WHERE credits<0)
    OR EXISTS (SELECT 1 FROM public.video_data WHERE credits_cost<0
      OR (status='failed' AND credits_cost>0 AND NOT credits_refunded)
      OR status IN ('pending','generating')) THEN
    RAISE EXCEPTION 'Balance/job preflight failed; inspect before proceeding';
  END IF;
END;
$preflight$;

-- Transaction-local fingerprints, containing no raw user/video data.
SELECT set_config('reelforge.before_users', (SELECT md5(COALESCE(jsonb_agg(to_jsonb(t) ORDER BY t.id)::text, '[]')) FROM public.users t), true);
SELECT set_config('reelforge.before_videos', (SELECT md5(COALESCE(jsonb_agg(to_jsonb(t) ORDER BY t.id)::text, '[]')) FROM public.video_data t), true);

-- Baseline only: these exact file hashes were verified against the live schema.
INSERT INTO drizzle.__drizzle_migrations (hash, created_at) VALUES
  ('3a755e035faee7837001d6490a6c17e3e92e59155e169387e9642233953bab7e', 1792802337670),
  ('d160e1059873313272461d586855ba5ac24be2d8e953c52fe638924c3d06cbae', 1794194780944),
  ('64b5704f1d3dfa76cc87a4c2c6bbe1b4789927f80d8b064ae602a6abe1cc329e', 1794365905248),
  ('251d0e958ce0a9cb1fc27f9598868e8a11b634c3df82a0f3aa1b23f0cfaca801', 1794740850895),
  ('257392c11bb3f6ae040c1645cc2b32c9402e503fbd5c8fabf767e169e55f2a75', 1796649045389),
  ('073cba953507c6cbcf6d4c62f34e05df439e707b74e31f3d934c2d5a4b76239e', 1796650919017);

-- BEGIN unchanged 0006_credit_ledger.sql
CREATE TABLE "credit_ledger" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"amount" integer NOT NULL,
	"balance_after" integer NOT NULL,
	"reason" varchar(50) NOT NULL,
	"video_id" uuid,
	"operation_key" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "credit_ledger_operation_key_unique" UNIQUE("operation_key"),
	CONSTRAINT "ledger_balance_nonnegative" CHECK ("credit_ledger"."balance_after" >= 0),
	CONSTRAINT "ledger_reason_amount" CHECK (
    ("credit_ledger"."reason" IN ('opening_balance', 'welcome_grant') AND "credit_ledger"."amount" >= 0 AND "credit_ledger"."video_id" IS NULL)
    OR ("credit_ledger"."reason" = 'video_spend' AND "credit_ledger"."amount" < 0 AND "credit_ledger"."video_id" IS NOT NULL)
    OR ("credit_ledger"."reason" = 'video_refund' AND "credit_ledger"."amount" > 0 AND "credit_ledger"."video_id" IS NOT NULL)
  )
);
--> statement-breakpoint
ALTER TABLE "credit_ledger" ADD CONSTRAINT "credit_ledger_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "credit_ledger_user_created_at_idx" ON "credit_ledger" USING btree ("user_id","created_at");--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_credits_nonnegative" CHECK ("users"."credits" >= 0);--> statement-breakpoint
ALTER TABLE "video_data" ADD CONSTRAINT "video_credits_cost_nonnegative" CHECK ("video_data"."credits_cost" >= 0);--> statement-breakpoint
-- Run with generation/account writes paused. This snapshot starts the ledger;
-- it does not invent historical spends or repair pre-existing missing refunds.
INSERT INTO credit_ledger (user_id, amount, balance_after, reason, operation_key)
SELECT id, credits, credits, 'opening_balance', 'opening_balance:' || id::text
FROM users;
--> statement-breakpoint
-- New-user creation and its welcome grant are the same transaction, including
-- account creation through /api/user. Failure to log the grant aborts signup.
CREATE FUNCTION record_welcome_credits() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO credit_ledger (user_id, amount, balance_after, reason, operation_key)
  VALUES (NEW.id, NEW.credits, NEW.credits, 'welcome_grant', 'welcome_grant:' || NEW.id::text);
  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER users_welcome_credits AFTER INSERT ON users
FOR EACH ROW EXECUTE FUNCTION record_welcome_credits();
--> statement-breakpoint
-- Corrections must be new entries, never edits to the audit trail.
CREATE FUNCTION reject_credit_ledger_mutation() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'credit_ledger is append-only';
END;
$$;
--> statement-breakpoint
CREATE TRIGGER credit_ledger_immutable BEFORE UPDATE OR DELETE ON credit_ledger
FOR EACH ROW EXECUTE FUNCTION reject_credit_ledger_mutation();
--> statement-breakpoint
CREATE TRIGGER credit_ledger_no_truncate BEFORE TRUNCATE ON credit_ledger
FOR EACH STATEMENT EXECUTE FUNCTION reject_credit_ledger_mutation();

-- END unchanged 0006_credit_ledger.sql

-- Record 0006 only after its DDL, opening balances, and triggers succeed.
INSERT INTO drizzle.__drizzle_migrations (hash, created_at) VALUES
  ('a60d128228db8fd633b39928524c221c55c76d6c854f2f68ce930bb5d5562756', 1796708741387);

DO $verify$
BEGIN
  IF current_setting('reelforge.before_users') IS DISTINCT FROM (SELECT md5(COALESCE(jsonb_agg(to_jsonb(t) ORDER BY t.id)::text, '[]')) FROM public.users t)
    OR current_setting('reelforge.before_videos') IS DISTINCT FROM (SELECT md5(COALESCE(jsonb_agg(to_jsonb(t) ORDER BY t.id)::text, '[]')) FROM public.video_data t) THEN
    RAISE EXCEPTION 'Existing users/videos/balances changed; rolling back';
  END IF;
  IF (SELECT count(*) FROM public.credit_ledger) <> (SELECT count(*) FROM public.users)
    OR EXISTS (SELECT 1 FROM public.users u LEFT JOIN public.credit_ledger l ON l.user_id=u.id
      WHERE l.id IS NULL OR l.reason <> 'opening_balance' OR l.amount <> u.credits
        OR l.balance_after <> u.credits OR l.operation_key <> 'opening_balance:' || u.id::text)
    OR (SELECT count(*) FROM drizzle.__drizzle_migrations) <> 7
    OR (SELECT max(created_at) FROM drizzle.__drizzle_migrations) <> 1796708741387 THEN
    RAISE EXCEPTION 'Ledger/tracking verification failed; rolling back';
  END IF;
END;
$verify$;
COMMIT;
