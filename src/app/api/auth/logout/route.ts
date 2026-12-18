import { NextResponse } from "next/server";
import { clearAdminGateCookie, clearAdminSession } from "@/lib/auth";

export async function POST() {
  await clearAdminSession();
  await clearAdminGateCookie();
  return NextResponse.json({ ok: true });
}
