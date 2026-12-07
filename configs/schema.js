import {
  pgTable,
  uuid,
  varchar,
  text,
  integer,
  boolean,
  jsonb,
  timestamp,
  index,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

// ─── Users Table ──────────────────────────────────────────────────────────────
export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: varchar("name", { length: 255 }).notNull(),
  email: varchar("email", { length: 255 }).notNull().unique(),
  // Firebase UID (`sub` from the verified ID token). Nullable so pre-existing
  // email-keyed rows can be backfilled on the user's next login; unique so one
  // Firebase identity resolves to exactly one DB row.
  firebaseUid: varchar("firebase_uid", { length: 255 }).unique(),
  pictureURL: text("picture_url").notNull(),
  credits: integer("credits").notNull().default(3),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .default(sql`now()`),
});

// ─── Video Data Table ─────────────────────────────────────────────────────────
export const videoData = pgTable("video_data", {
  id: uuid("id").primaryKey().defaultRandom(),

  // Content fields
  title: varchar("title", { length: 255 }).notNull(),
  topic: text("topic").notNull(),
  script: text("script").notNull(),
  videoStyle: varchar("video_style", { length: 100 }).notNull(),
  voice: varchar("voice", { length: 100 }).notNull(),
  caption: jsonb("caption"),
  // "english" | "hindi" | "marathi"  — defaults to "english" for all existing rows
  language: varchar("language", { length: 50 }).notNull().default("english"),

  // Generated assets (filled in by Inngest pipeline)
  images: jsonb("images"),            // string[] of image URLs
  audioUrl: text("audio_url"),
  captionJson: jsonb("caption_json"), // Deepgram word-level timestamps

  // Render output
  downloadUrl: text("download_url"),

  // Status tracking
  // 'pending' | 'generating' | 'completed' | 'failed'
  status: varchar("status", { length: 50 }).notNull().default("pending"),
  errorMessage: text("error_message"), // populated when status = 'failed'

  // Credit ledger. `creditsCost` is the amount charged when the job was
  // dispatched (0 = never charged, e.g. legacy rows). `creditsRefunded` is the
  // idempotency guard: it flips to true exactly once on the first refund so a
  // retried failure handler cannot credit the same job twice.
  creditsCost: integer("credits_cost").notNull().default(0),
  creditsRefunded: boolean("credits_refunded").notNull().default(false),

  // Live pipeline progress, driven by the Inngest function so the UI can
  // mirror the real execution instead of simulating it.
  // currentStep: 'queued' | 'audio' | 'scenes' | 'captions' | 'render'
  currentStep: varchar("current_step", { length: 50 }).notNull().default("queued"),
  progress: integer("progress").notNull().default(0), // 0-100

  // Relations & ownership
  uid: uuid("uid")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  createdBy: varchar("created_by", { length: 255 }).notNull(), // email

  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .default(sql`now()`),
}, (table) => [
  // Composite index serves the dashboard query — filter by uid, order by
  // createdAt DESC — and still covers uid-only lookups via its leftmost prefix.
  index("video_data_uid_created_at_idx").on(table.uid, table.createdAt),
]);
