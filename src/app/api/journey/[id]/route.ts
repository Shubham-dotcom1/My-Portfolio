import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { isAdminAuthenticated } from "@/lib/auth";

export async function PUT(req: Request, { params }: { params: { id: string } }) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const body = await req.json();
  if (!body.period || !body.title) {
    return NextResponse.json({ error: "Period and milestone title are required." }, { status: 400 });
  }
  const updated = await prisma.journeyMilestone.update({
    where: { id: params.id },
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
  return NextResponse.json(updated);
}

export async function DELETE(_: Request, { params }: { params: { id: string } }) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  await prisma.journeyMilestone.delete({ where: { id: params.id } });
  revalidatePath("/");
  return NextResponse.json({ ok: true });
}
