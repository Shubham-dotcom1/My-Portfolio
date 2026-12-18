import { NextResponse } from "next/server";
import {
  createAdminGateCookie,
  createAdminSession,
  isAdminGateUnlocked,
  verifyCredentials,
} from "@/lib/auth";

export async function POST(req: Request) {
  const gateOpen = await isAdminGateUnlocked();
  if (!gateOpen) {
    return NextResponse.json({ error: "Not Found" }, { status: 404 });
  }

  const body = await req.json().catch(() => ({}));
  const username = typeof body?.username === "string" ? body.username : "";
  const password = typeof body?.password === "string" ? body.password : "";

  if (!verifyCredentials(username, password)) {
    return NextResponse.json({ error: "Invalid credentials" }, { status: 401 });
  }

  const forwardedProto = req.headers.get("x-forwarded-proto");
  const isHttps = forwardedProto === "https" || req.url.startsWith("https://");
  await createAdminGateCookie(isHttps);
  await createAdminSession(username, isHttps);

  return NextResponse.json({ ok: true });
}
