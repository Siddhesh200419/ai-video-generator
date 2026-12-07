import { config } from "dotenv";
import { defineConfig } from "drizzle-kit";

// Next.js-style env precedence: .env.local overrides .env. dotenv does not
// overwrite already-set vars, so loading .env.local first makes it win.
// (DATABASE_URL lives in .env in this project.)
config({ path: ".env.local" });
config({ path: ".env" });

export default defineConfig({
  schema: "./configs/schema.js",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: {
    url: process.env.DATABASE_URL,
  },
});
