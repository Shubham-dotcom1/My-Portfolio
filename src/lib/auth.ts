import crypto from "crypto";
import { cookies } from "next/headers";

export const SESSION_COOKIE_NAME = "obs_admin_session";
export const GATE_COOKIE_NAME = "obs_admin_gate";

function getSecret(): string {
  return process.env.ADMIN_SESSION_SECRET || "";
}

function timingSafeEqualText(a: string, b: string): boolean {
  const hashA = crypto.createHash("sha256").update(a).digest();
  const hashB = crypto.createHash("sha256").update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function signToken(payload: string) {
  const secret = getSecret();
  if (!secret) {
    throw new Error("ADMIN_SESSION_SECRET environment variable is not configured.");
  }
  const hmac = crypto.createHmac("sha256", secret).update(payload).digest("hex");
  return `${payload}.${hmac}`;
}

function verifySignedToken(raw: string | undefined): boolean {
  const secret = getSecret();
  if (!secret || !raw || !raw.includes(".")) return false;
  const [payload, sig] = raw.split(".");
  if (!payload || !sig) return false;
  const expected = signToken(payload).split(".")[1];
  if (sig.length !== expected.length) return false;
  return crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected));
}

export function verifyCredentials(username: string, password: string): boolean {
  const expectedUser = process.env.ADMIN_USERNAME;
  const expectedPass = process.env.ADMIN_PASSWORD;
  if (!expectedUser || !expectedPass) return false;
  return timingSafeEqualText(username, expectedUser) && timingSafeEqualText(password, expectedPass);
}

export async function createAdminSession(username: string, isSecure = false) {
  const payload = Buffer.from(JSON.stringify({ u: username, t: Date.now() })).toString("base64url");
  const token = signToken(payload);
  const store = await cookies();
  store.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: isSecure,
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
}

export async function createAdminGateCookie(isSecure = false) {
  const payload = Buffer.from(JSON.stringify({ g: 1, t: Date.now() })).toString("base64url");
  const token = signToken(payload);
  const store = await cookies();
  store.set(GATE_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: isSecure,
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
}

export async function clearAdminSession() {
  const store = await cookies();
  store.delete(SESSION_COOKIE_NAME);
}

export async function clearAdminGateCookie() {
  const store = await cookies();
  store.delete(GATE_COOKIE_NAME);
}

export async function isAdminAuthenticated(): Promise<boolean> {
  const store = await cookies();
  return verifySignedToken(store.get(SESSION_COOKIE_NAME)?.value);
}

export async function isAdminGateUnlocked(): Promise<boolean> {
  const store = await cookies();
  const hasSession = verifySignedToken(store.get(SESSION_COOKIE_NAME)?.value);
  if (hasSession) return true;
  return verifySignedToken(store.get(GATE_COOKIE_NAME)?.value);
}
