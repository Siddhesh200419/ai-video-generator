ALTER TABLE "video_data" ADD COLUMN "credits_cost" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "video_data" ADD COLUMN "credits_refunded" boolean DEFAULT false NOT NULL;