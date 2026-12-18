import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { isAdminAuthenticated } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  const items = await prisma.journeyMilestone.findMany({ orderBy: { displayOrder: "asc" } });
  return NextResponse.json(items);
}

export async function POST(req: Request) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const body = await req.json();
  if (!body.period || !body.title) {
    return NextResponse.json({ error: "Period and milestone title are required." }, { status: 400 });
  }
  const created = await prisma.journeyMilestone.create({
    data: {
      period: String(body.period).trim(),
      title: String(body.title).trim(),
      organization: String(body.organization || "").trim(),
      description: String(body.description || "").trim(),
      category: String(body.category || "Milestone").trim(),
      displayOrder: Number.isFinite(Number(body.displayOrder)) ? Number(body.displayOrder) : 0,
    },
  });
  revalidatePath("/");
  return NextResponse.json(created, { status: 201 });
}
