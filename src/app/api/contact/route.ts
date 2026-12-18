import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { isAdminAuthenticated } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const messages = await prisma.contactMessage.findMany({ orderBy: { createdAt: "desc" } });
  return NextResponse.json(messages);
}

export async function POST(req: Request) {
  const body = await req.json();
  if (!body.senderName || !body.senderEmail || !body.message) {
    return NextResponse.json({ error: "All fields are required" }, { status: 400 });
  }
  const saved = await prisma.contactMessage.create({
    data: {
      senderName: String(body.senderName).trim(),
      senderEmail: String(body.senderEmail).trim(),
      message: String(body.message).trim(),
    },
  });
  return NextResponse.json(saved, { status: 201 });
}
