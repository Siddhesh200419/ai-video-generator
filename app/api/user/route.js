﻿import { db } from "@/configs/db";
import { users } from "@/configs/schema";
import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { requireUser, verifyIdToken, authErrorResponse } from "@/lib/auth";
import { rateLimit } from "@/lib/ratelimit";
import {
  DISPLAY_NAME_MAX_LENGTH,
  getAccountSummary,
  toPublicProfile,
  validateDisplayName,
} from "@/lib/account";
import { sanitizePictureURL } from "@/lib/validation";

// GET /api/user
// Returns the authenticated caller's public profile, video stats, breakdowns,
// and recent credit-ledger activity.
export async function GET(req) {
  let user;
  try {
    user = await requireUser(req);
  } catch (error) {
    return authErrorResponse(error);
  }

  const limited = await rateLimit(user.id, "read");
  if (limited) return limited;

  try {
    const summary = await getAccountSummary(user.id);
    return NextResponse.json(
      { profile: toPublicProfile(user), ...summary },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    console.error("[GET /api/user] Error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}

// PATCH /api/user
// Lets the authenticated caller update their display name.
export async function PATCH(req) {
  let user;
  try {
    user = await requireUser(req);
  } catch (error) {
    return authErrorResponse(error);
  }

  const limited = await rateLimit(user.id, "read");
  if (limited) return limited;

  let body;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const validation = validateDisplayName(body?.name);
  if (!validation.ok) {
    return NextResponse.json({ error: validation.error }, { status: 400 });
  }

  try {
    const [updated] = await db
      .update(users)
      .set({ name: validation.name })
      .where(eq(users.id, user.id))
      .returning();

    return NextResponse.json(toPublicProfile(updated), {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    console.error("[PATCH /api/user] Error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}

// POST /api/user
// Provisions/refreshes the caller using their VERIFIED Firebase ID token.
// The email is taken from the token, never from the request body.
export async function POST(req) {
  let identity;
  try {
    identity = await verifyIdToken(req);
  } catch (error) {
    return authErrorResponse(error);
  }

  const limited = await rateLimit(identity.uid, "read");
  if (limited) return limited;

  try {
    const body = await req.json().catch(() => ({}));
    const email = identity.email;
    if (!email) {
      return NextResponse.json(
        { error: "Account email unavailable" },
        { status: 400 },
      );
    }

    const rawName =
      typeof body?.name === "string" && body.name.trim()
        ? body.name.trim().slice(0, DISPLAY_NAME_MAX_LENGTH)
        : email.split("@")[0].slice(0, DISPLAY_NAME_MAX_LENGTH);
    const nameCheck = validateDisplayName(rawName);
    const name = nameCheck.ok
      ? nameCheck.name
      : email.split("@")[0].slice(0, DISPLAY_NAME_MAX_LENGTH);
    const pictureURL = sanitizePictureURL(body?.pictureURL);

    // Fast path: row already linked to this Firebase identity.
    const [existing] = await db
      .select()
      .from(users)
      .where(eq(users.firebaseUid, identity.uid))
      .limit(1);

    if (existing) {
      const updates = {};
      if (!existing.name?.trim() && name) updates.name = name;
      if (pictureURL && pictureURL !== existing.pictureURL)
        updates.pictureURL = pictureURL;
      if (Object.keys(updates).length > 0) {
        const [updated] = await db
          .update(users)
          .set(updates)
          .where(eq(users.id, existing.id))
          .returning();
        return NextResponse.json(toPublicProfile(updated));
      }
      // Return existing user (includes current credits balance)
      return NextResponse.json(toPublicProfile(existing));
    }

    // Backfill the UID onto a pre-existing email-keyed row so older accounts
    // (created before firebase_uid existed) keep their credits and videos.
    const [byEmail] = await db
      .select()
      .from(users)
      .where(eq(users.email, email))
      .limit(1);

    if (byEmail) {
      const [updated] = await db
        .update(users)
        .set({
          firebaseUid: identity.uid,
          name,
          pictureURL: pictureURL || sanitizePictureURL(byEmail.pictureURL),
        })
        .where(eq(users.id, byEmail.id))
        .returning();
      return NextResponse.json(toPublicProfile(updated));
    }

    // Brand-new account: 3 free credits.
    const [newUser] = await db
      .insert(users)
      .values({
        name,
        email,
        pictureURL,
        firebaseUid: identity.uid,
        credits: 3,
      })
      .returning();

    return NextResponse.json(toPublicProfile(newUser));
  } catch (error) {
    console.error("[POST /api/user] Error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
