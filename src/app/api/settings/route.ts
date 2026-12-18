import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { isAdminAuthenticated } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  const row = await prisma.siteSettings.findUnique({ where: { id: 1 } });
  let socialLinks = [];
  try {
    socialLinks = JSON.parse(row?.socialLinks || "[]");
  } catch {
    socialLinks = [];
  }
  return NextResponse.json({
    welcomeLetter: row?.welcomeLetter ?? "Welcome",
    aboutHeadline: row?.aboutHeadline ?? "",
    aboutBio: row?.aboutBio ?? "",
    aboutFocus: row?.aboutFocus ?? "",
    resumeUrl: row?.resumeUrl ?? "",
    socialLinks,
  });
}

export async function PUT(req: Request) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const body = await req.json();
    const updated = await prisma.siteSettings.upsert({
      where: { id: 1 },
      update: {
        welcomeLetter: String(body.welcomeLetter ?? "Welcome"),
        aboutHeadline: String(body.aboutHeadline ?? ""),
        aboutBio: String(body.aboutBio ?? ""),
        aboutFocus: String(body.aboutFocus ?? ""),
        resumeUrl: String(body.resumeUrl ?? ""),
        socialLinks: JSON.stringify(Array.isArray(body.socialLinks) ? body.socialLinks : []),
      },
      create: {
        id: 1,
        welcomeLetter: String(body.welcomeLetter || "Welcome"),
        aboutHeadline: String(body.aboutHeadline || ""),
        aboutBio: String(body.aboutBio || ""),
        aboutFocus: String(body.aboutFocus || ""),
        resumeUrl: String(body.resumeUrl || ""),
        socialLinks: JSON.stringify(Array.isArray(body.socialLinks) ? body.socialLinks : []),
      },
    });
    revalidatePath("/");
    return NextResponse.json(updated);
  } catch {
    return NextResponse.json({ error: "Failed to save site settings." }, { status: 400 });
  }
}
