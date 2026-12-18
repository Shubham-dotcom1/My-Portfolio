import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { isAdminAuthenticated } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  const projects = await prisma.project.findMany({ orderBy: { displayOrder: "asc" } });
  return NextResponse.json(projects);
}

export async function POST(req: Request) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const body = await req.json();

  if (!body.title || !body.planetSlot) {
    return NextResponse.json({ error: "Title and Planet Slot are required." }, { status: 400 });
  }

  const slotConflict = await prisma.project.findUnique({
    where: { planetSlot: String(body.planetSlot) },
  });
  if (slotConflict) {
    return NextResponse.json(
      { error: `${body.planetSlot} is already bound to "${slotConflict.title}".` },
      { status: 409 }
    );
  }

  const slug =
    body.slug ||
    String(body.title || "project")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "") +
      "-" +
      Date.now().toString().slice(-4);

  const created = await prisma.project.create({
    data: {
      title: String(body.title),
      slug,
      summary: String(body.summary || ""),
      description: String(body.description || ""),
      techStack: String(body.techStack || ""),
      liveUrl: String(body.liveUrl || ""),
      githubUrl: String(body.githubUrl || ""),
      thumbnailUrl: String(body.thumbnailUrl || ""),
      planetSlot: String(body.planetSlot),
      planetAccentColor: String(body.planetAccentColor || "#38bdf8"),
      orbitRadius: Number.isFinite(Number(body.orbitRadius)) ? Number(body.orbitRadius) : 7.5,
      orbitSpeed: Number.isFinite(Number(body.orbitSpeed)) ? Number(body.orbitSpeed) : 0.3,
      displayOrder: Number.isFinite(Number(body.displayOrder)) ? Number(body.displayOrder) : 0,
      isPublished: body.isPublished ?? true,
    },
  });
  revalidatePath("/");
  return NextResponse.json(created, { status: 201 });
}
