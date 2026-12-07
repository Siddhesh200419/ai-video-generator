import { auth } from "@/config/firebaseConfig";

// Returns the current user's ID token as an Authorization header (for axios).
export async function getAuthHeader() {
  const token = await auth.currentUser?.getIdToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

// Drop-in fetch wrapper that attaches the verified Firebase ID token.
export async function authedFetch(url, options = {}) {
  const headers = new Headers(options.headers || {});
  const token = await auth.currentUser?.getIdToken();
  if (token) headers.set("Authorization", `Bearer ${token}`);
  if (options.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  return fetch(url, { ...options, headers });
}
