import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { isAdminAuthenticated } from "@/lib/auth";

export async function PUT(req: Request, { params }: { params: { id: string } }) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const body = await req.json();
  if (!body.name || !String(body.name).trim()) {
    return NextResponse.json({ error: "Skill name is required." }, { status: 400 });
  }
  const updated = await prisma.skillNode.update({
    where: { id: params.id },
    data: {
      name: String(body.name).trim(),
      category: String(body.category || "Core").trim(),
      proficiency: String(body.proficiency || "Advanced").trim(),
      notes: String(body.notes || "").trim(),
      posX: Number.isFinite(Number(body.posX)) ? Number(body.posX) : 0,
      posY: Number.isFinite(Number(body.posY)) ? Number(body.posY) : 0,
      posZ: Number.isFinite(Number(body.posZ)) ? Number(body.posZ) : 0,
      connectedTo: String(body.connectedTo || "").trim(),
    },
  });
  revalidatePath("/");
  return NextResponse.json(updated);
}

export async function DELETE(_: Request, { params }: { params: { id: string } }) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  await prisma.skillNode.delete({ where: { id: params.id } });
  revalidatePath("/");
  return NextResponse.json({ ok: true });
}
