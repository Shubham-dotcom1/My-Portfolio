import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET() {
  const [settingsRow, projects, skills, journey] = await Promise.all([
    prisma.siteSettings.findUnique({ where: { id: 1 } }),
    prisma.project.findMany({
      where: { isPublished: true },
      orderBy: { displayOrder: "asc" },
    }),
    prisma.skillNode.findMany({ orderBy: { createdAt: "asc" } }),
    prisma.journeyMilestone.findMany({ orderBy: { displayOrder: "asc" } }),
  ]);

  let socialLinks = [];
  try {
    socialLinks = JSON.parse(settingsRow?.socialLinks || "[]");
  } catch {
    socialLinks = [];
  }

  return NextResponse.json({
    settings: {
      welcomeLetter: settingsRow?.welcomeLetter ?? "Welcome",
      aboutHeadline: settingsRow?.aboutHeadline ?? "About Me",
      aboutBio: settingsRow?.aboutBio ?? "",
      aboutFocus: settingsRow?.aboutFocus ?? "",
      resumeUrl: settingsRow?.resumeUrl ?? "",
      socialLinks,
    },
    projects,
    skills,
    journey,
  });
}
