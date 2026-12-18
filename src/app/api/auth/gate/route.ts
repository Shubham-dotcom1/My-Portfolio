import { NextResponse } from "next/server";
import { createAdminGateCookie } from "@/lib/auth";

export async function POST(req: Request) {
  const forwardedProto = req.headers.get("x-forwarded-proto");
  const isHttps = forwardedProto === "https" || req.url.startsWith("https://");
  await createAdminGateCookie(isHttps);
  return NextResponse.json({ ok: true });
}
