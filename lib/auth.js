import { createRemoteJWKSet, jwtVerify } from "jose";
import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/configs/db";
import { users } from "@/configs/schema";

// Firebase project id — mirrors config/firebaseConfig.jsx. Env override lets the
// same code target another project without editing this file.
const FIREBASE_PROJECT_ID =
  process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || "ai--short-generator-15492";

// Firebase ID tokens are RS256-signed by Google. Verifying against Google's
// published JWKS needs no service-account key and no firebase-admin install.
const JWKS = createRemoteJWKSet(
  new URL(
    "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com",
  ),
);

export class AuthError extends Error {
  constructor(message, status = 401) {
    super(message);
    this.status = status;
  }
}

// Reads the Bearer token, verifies signature/issuer/audience/expiry, and
// returns the verified Firebase identity. Never trust uid/email from the body.
export async function verifyIdToken(req) {
  const header = req.headers?.get?.("authorization") || "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  if (!token) throw new AuthError("Missing authentication token");

  try {
    const { payload } = await jwtVerify(token, JWKS, {
      issuer: `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`,
      audience: FIREBASE_PROJECT_ID,
    });
    if (!payload?.sub) throw new AuthError("Invalid token subject");
    return { uid: payload.sub, email: payload.email || null };
  } catch (error) {
    if (error instanceof AuthError) throw error;
    throw new AuthError("Invalid or expired session");
  }
}

// Resolves a verified token to the DB user. Backfills firebase_uid onto the
// row that was previously created by email, so existing users keep working.
export async function requireUser(req) {
  const { uid, email } = await verifyIdToken(req);

  const [byUid] = await db
    .select()
    .from(users)
    .where(eq(users.firebaseUid, uid))
    .limit(1);
  if (byUid) return byUid;

  if (email) {
    const [byEmail] = await db
      .select()
      .from(users)
      .where(eq(users.email, email))
      .limit(1);
    if (byEmail) {
      await db
        .update(users)
        .set({ firebaseUid: uid })
        .where(eq(users.id, byEmail.id));
      return { ...byEmail, firebaseUid: uid };
    }
  }

  // Valid token but no account row yet — the client must provision via /api/user.
  throw new AuthError("Account not provisioned", 403);
}

// Turns an AuthError into a JSON response; anything else is a 500.
export function authErrorResponse(error) {
  const status = error instanceof AuthError ? error.status : 500;
  return NextResponse.json(
    { error: status === 500 ? "Internal server error" : error.message },
    { status },
  );
}
