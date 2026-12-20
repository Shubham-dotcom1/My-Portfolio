import { Analytics } from "@vercel/analytics/next";
import { prisma } from "@/lib/prisma";
import { isAdminAuthenticated } from "@/lib/auth";
import { PortfolioExperience } from "@/components/scene/PortfolioExperience";
import { PortfolioPayload } from "@/types/portfolio";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [isAdmin, settingsRow, projects, skills, journey] = await Promise.all([
    isAdminAuthenticated(),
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

  const payload: PortfolioPayload = {
    settings: {
      welcomeLetter: settingsRow?.welcomeLetter ?? "Welcome",
      aboutHeadline: settingsRow?.aboutHeadline ?? "AI/ML Engineer & 3D Architect",
      aboutBio: settingsRow?.aboutBio ?? "",
      aboutFocus: settingsRow?.aboutFocus ?? "",
      resumeUrl: settingsRow?.resumeUrl ?? "",
      socialLinks,
    },
    projects,
    skills,
    journey,
  };

  return (
    <>
      <PortfolioExperience data={payload} isAdmin={isAdmin} />
      <Analytics />
    </>
  );
}