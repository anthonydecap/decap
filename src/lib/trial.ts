import "server-only";
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { issueSignedToken, presignUrl } from "@vercel/blob";

/**
 * Trial download (Virtual Orchestrion, free demo) for the website, without a shop account.
 * A visitor leaves an email address, gets a mail with a link to /api/trial/download?t=<token>,
 * and that route redirects to a short-lived URL of the installer in a PRIVATE Vercel Blob store.
 * The installer is never in git, never in public/ and never a mail attachment.
 *
 * Env:
 *  - TRIAL_BLOB_STORE_ID (or TRIAL_BLOB_READ_WRITE_TOKEN_STORE_ID)  the website's private Blob store (Vercel, via OIDC)
 *  - TRIAL_BLOB_READ_WRITE_TOKEN  alternatively a read-write token for that store (local development)
 *  - TRIAL_BLOB_PATHNAME          path in that store (default DecapPlayer-Free-Setup-1.2.exe, in the root)
 *  - TRIAL_TOKEN_SECRET           random secret that signs the download links (32+ characters)
 */

export const TRIAL_LINK_DAYS = 7;
const BLOB_URL_SECONDS = 15 * 60;

export const TRIAL_FILE_NAME = "DecapPlayer-Free-Setup-1.2.exe";

function secret(): string {
  const s = process.env.TRIAL_TOKEN_SECRET;
  if (s && s.length >= 32) return s;
  if (process.env.NODE_ENV === "production") throw new Error("TRIAL_TOKEN_SECRET is missing or shorter than 32 characters");
  return "development-only-trial-secret-not-for-production";
}

function sign(payload: string): string {
  return createHmac("sha256", secret()).update(payload).digest("base64url");
}

/** A download token: expiry, language (for the "expired" page) and a nonce, signed with HMAC. */
export function createTrialToken(lang: string, now = Date.now()): string {
  const payload = Buffer.from(
    JSON.stringify({ x: now + TRIAL_LINK_DAYS * 24 * 3600 * 1000, l: lang, n: randomBytes(6).toString("base64url") }),
  ).toString("base64url");
  return `${payload}.${sign(payload)}`;
}

export type TrialTokenCheck = { ok: true; lang: string } | { ok: false; reason: "invalid" | "expired"; lang: string };

export function verifyTrialToken(token: string | null, now = Date.now()): TrialTokenCheck {
  const [payload, mac] = (token ?? "").split(".");
  if (!payload || !mac) return { ok: false, reason: "invalid", lang: "en" };
  const expected = Buffer.from(sign(payload));
  const given = Buffer.from(mac);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return { ok: false, reason: "invalid", lang: "en" };
  let data: { x?: number; l?: string };
  try {
    data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
  } catch {
    return { ok: false, reason: "invalid", lang: "en" };
  }
  const lang = typeof data.l === "string" && /^[a-z]{2}$/.test(data.l) ? data.l : "en";
  if (typeof data.x !== "number" || data.x < now) return { ok: false, reason: "expired", lang };
  return { ok: true, lang };
}

/**
 * The website store's credentials. On Vercel: its store ID with the runtime's OIDC login (no secret
 * in env). Locally: a read-write token. Connecting the store in Vercel with the prefix
 * "TRIAL_BLOB_READ_WRITE_TOKEN" names the ID TRIAL_BLOB_READ_WRITE_TOKEN_STORE_ID; both names work.
 */
function trialBlobCredentials(): { token: string } | { storeId: string } {
  const storeId = process.env.TRIAL_BLOB_STORE_ID || process.env.TRIAL_BLOB_READ_WRITE_TOKEN_STORE_ID;
  const token = process.env.TRIAL_BLOB_READ_WRITE_TOKEN;
  if (process.env.VERCEL_OIDC_TOKEN && storeId) return { storeId };
  if (token) return { token };
  if (storeId) return { storeId };
  throw new Error("The trial Blob store is not configured (TRIAL_BLOB_STORE_ID or TRIAL_BLOB_READ_WRITE_TOKEN)");
}

/** A URL of the installer in the private Blob store, valid for 15 minutes. */
export async function trialBlobUrl(): Promise<string> {
  const pathname = process.env.TRIAL_BLOB_PATHNAME || TRIAL_FILE_NAME;
  const validUntil = Date.now() + BLOB_URL_SECONDS * 1000;
  const signed = await issueSignedToken({ ...trialBlobCredentials(), pathname, operations: ["get"], validUntil });
  const { presignedUrl } = await presignUrl(signed, { operation: "get", pathname, validUntil, access: "private" });
  return presignedUrl;
}
