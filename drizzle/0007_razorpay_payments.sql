CREATE TABLE "payments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"provider" varchar(50) DEFAULT 'razorpay' NOT NULL,
	"provider_order_id" varchar(255) NOT NULL,
	"provider_payment_id" varchar(255),
	"pack_id" varchar(100) NOT NULL,
	"amount_minor" integer NOT NULL,
	"currency" varchar(10) DEFAULT 'INR' NOT NULL,
	"credits_granted" integer NOT NULL,
	"status" varchar(50) DEFAULT 'created' NOT NULL,
	"raw_event" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "payments_provider_order_id_unique" UNIQUE("provider_order_id"),
	CONSTRAINT "payments_provider_payment_id_unique" UNIQUE("provider_payment_id"),
	CONSTRAINT "payments_amount_nonnegative" CHECK ("payments"."amount_minor" >= 0),
	CONSTRAINT "payments_credits_positive" CHECK ("payments"."credits_granted" > 0)
);
--> statement-breakpoint
ALTER TABLE "credit_ledger" DROP CONSTRAINT "ledger_reason_amount";--> statement-breakpoint
ALTER TABLE "credit_ledger" ADD COLUMN "payment_id" uuid;--> statement-breakpoint
ALTER TABLE "payments" ADD CONSTRAINT "payments_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "payments_user_created_at_idx" ON "payments" USING btree ("user_id","created_at");--> statement-breakpoint
ALTER TABLE "credit_ledger" ADD CONSTRAINT "ledger_reason_amount" CHECK (
    ("credit_ledger"."reason" IN ('opening_balance', 'welcome_grant', 'purchase') AND "credit_ledger"."amount" >= 0 AND "credit_ledger"."video_id" IS NULL)
    OR ("credit_ledger"."reason" = 'video_spend' AND "credit_ledger"."amount" < 0 AND "credit_ledger"."video_id" IS NOT NULL)
    OR ("credit_ledger"."reason" = 'video_refund' AND "credit_ledger"."amount" > 0 AND "credit_ledger"."video_id" IS NOT NULL)
  );