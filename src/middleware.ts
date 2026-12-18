import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const SESSION_COOKIE_NAME = "obs_admin_session";
const GATE_COOKIE_NAME = "obs_admin_gate";

function getSecret(): string {
  return process.env.ADMIN_SESSION_SECRET || "";
}

function getSecretPath(): string | null {
  const raw = process.env.ADMIN_SECRET_PATH?.trim();
  if (!raw) return null;
  const normalized = raw.startsWith("/") ? raw : `/${raw}`;
  return normalized.length > 1 ? normalized.replace(/\/+$/, "") : null;
}

function toHex(buffer: ArrayBuffer): string {
  return Array.from(new Uint8Array(buffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function constantTimeHexEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

async function signPayload(payload: string): Promise<string> {
  const secret = getSecret();
  if (!secret) return "";
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(payload));
  return toHex(sig);
}

async function verifySignedToken(raw: string | undefined): Promise<boolean> {
  const secret = getSecret();
  if (!secret || !raw || !raw.includes(".")) return false;
  const [payload, sig] = raw.split(".");
  if (!payload || !sig) return false;
  const expectedSig = await signPayload(payload);
  if (!expectedSig) return false;
  return constantTimeHexEqual(sig, expectedSig);
}

function encodeBase64Url(json: string): string {
  const bytes = new TextEncoder().encode(json);
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function applyNoIndexHeaders(res: NextResponse): NextResponse {
  res.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
  return res;
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const cleanPath = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  const secretPath = getSecretPath();

  const isSecretRoute = Boolean(secretPath && cleanPath === secretPath);
  const isAdminRoute = pathname.startsWith("/admin");

  if (!isSecretRoute && !isAdminRoute) {
    return NextResponse.next();
  }

  const hasValidSession = await verifySignedToken(
    request.cookies.get(SESSION_COOKIE_NAME)?.value
  );

  // Direct secret URL from env: goes directly to login (or /admin if already signed in)
  if (isSecretRoute) {
    if (hasValidSession) {
      return applyNoIndexHeaders(NextResponse.redirect(new URL("/admin", request.url)));
    }
    const payload = encodeBase64Url(JSON.stringify({ g: 1, t: Date.now() }));
    const sig = await signPayload(payload);
    if (!sig) {
      return NextResponse.rewrite(new URL("/__stealth_not_found__", request.url), { status: 404 });
    }
    const gateToken = `${payload}.${sig}`;
    const res = NextResponse.rewrite(new URL("/admin/login", request.url));
    const forwardedProto = request.headers.get("x-forwarded-proto");
    const isHttps = forwardedProto === "https" || request.url.startsWith("https://");
    res.cookies.set(GATE_COOKIE_NAME, gateToken, {
      httpOnly: true,
      sameSite: "lax",
      secure: isHttps,
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    });
    return applyNoIndexHeaders(res);
  }

  const hasValidGate = await verifySignedToken(
    request.cookies.get(GATE_COOKIE_NAME)?.value
  );

  // Signed-in owner can access /admin freely; bounce /admin/login -> /admin
  if (hasValidSession) {
    if (cleanPath === "/admin/login") {
      return applyNoIndexHeaders(NextResponse.redirect(new URL("/admin", request.url)));
    }
    return applyNoIndexHeaders(NextResponse.next());
  }

  // Browser opened via Ctrl+Shift+A or secret URL can render /admin/login directly
  if (hasValidGate) {
    if (cleanPath === "/admin/login") {
      return applyNoIndexHeaders(NextResponse.next());
    }
    return applyNoIndexHeaders(NextResponse.redirect(new URL("/admin/login", request.url)));
  }

  // Outsiders visiting /admin or /admin/login directly see 404 Not Found
  return NextResponse.rewrite(new URL("/__stealth_not_found__", request.url), { status: 404 });
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|models/|audio/|uploads/|api/).*)"],
};
