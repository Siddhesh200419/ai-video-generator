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
