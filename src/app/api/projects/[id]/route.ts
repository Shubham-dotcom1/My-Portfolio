import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { isAdminAuthenticated } from "@/lib/auth";

export async function PUT(req: Request, { params }: { params: { id: string } }) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const body = await req.json();

  if (body.planetSlot) {
    const slotConflict = await prisma.project.findUnique({
      where: { planetSlot: String(body.planetSlot) },
    });
    if (slotConflict && slotConflict.id !== params.id) {
      return NextResponse.json(
        { error: `${body.planetSlot} is already bound to "${slotConflict.title}".` },
        { status: 409 }
      );
    }
  }

  const updated = await prisma.project.update({
    where: { id: params.id },
    data: {
      title: body.title,
      summary: body.summary,
      description: body.description,
      techStack: body.techStack,
      liveUrl: body.liveUrl,
      githubUrl: body.githubUrl,
      thumbnailUrl: body.thumbnailUrl,
      planetSlot: body.planetSlot,
      planetAccentColor: body.planetAccentColor,
      orbitRadius: Number.isFinite(Number(body.orbitRadius)) ? Number(body.orbitRadius) : 7.5,
      orbitSpeed: Number.isFinite(Number(body.orbitSpeed)) ? Number(body.orbitSpeed) : 0.3,
      displayOrder: Number.isFinite(Number(body.displayOrder)) ? Number(body.displayOrder) : 0,
      isPublished: Boolean(body.isPublished),
    },
  });
  revalidatePath("/");
  return NextResponse.json(updated);
}

export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const body = await req.json();
  const data: Record<string, unknown> = {};
  if (typeof body.isPublished === "boolean") data.isPublished = body.isPublished;
  if (typeof body.displayOrder === "number") data.displayOrder = body.displayOrder;

  const updated = await prisma.project.update({
    where: { id: params.id },
    data,
  });
  revalidatePath("/");
  return NextResponse.json(updated);
}

export async function DELETE(_: Request, { params }: { params: { id: string } }) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  await prisma.project.delete({ where: { id: params.id } });
  revalidatePath("/");
  return NextResponse.json({ ok: true });
}
