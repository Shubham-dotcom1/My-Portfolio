import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const forceReset = process.env.SEED_RESET === "true";

  const settingsPayload = {
    welcomeLetter: "Welcome",
    aboutHeadline: "Shubham Kumar — CSE (AI) Undergraduate & AI/ML Builder",
    aboutBio:
      "Computer Science and Engineering (Artificial Intelligence) undergraduate at Inderprastha Engineering College (AKTU, CGPA 7.81/10) seeking software development or AI/ML internships. I build backend & API integrations, full-stack application workflows, deep-learning systems, and scientific geospatial/oceanographic pipelines using Python, Java, SQL, and TypeScript.",
    aboutFocus: "Python • Java • SQL • AI/ML • Full-Stack & Backend Workflows",
    resumeUrl: "/uploads/Shubham_Kumar_Resume.pdf",
    socialLinks: JSON.stringify([
      { label: "GitHub", url: "https://github.com/Shubham-dotcom1" },
      { label: "LinkedIn", url: "https://www.linkedin.com/in/shubham-kumar-2b5069359" },
      { label: "Hugging Face", url: "https://huggingface.co/Shubham1029" },
      { label: "Email", url: "mailto:shubhamkeshri0987@gmail.com" },
    ]),
  };

  await prisma.siteSettings.upsert({
    where: { id: 1 },
    update: forceReset ? settingsPayload : {},
    create: {
      id: 1,
      ...settingsPayload,
    },
  });

  const projects = [
    {
      title: "NAUTILUS",
      slug: "nautilus",
      summary:
        "Multi-year ocean data pipeline and hybrid PyTorch physics-informed ML model for subsurface temperature prediction.",
      description: [
        "- Trained and evaluated a hybrid PyTorch physics-informed neural network with an encoder-decoder and temporal GRU component to predict subsurface ocean temperature from satellite-derived surface inputs.",
        "- Built a resumable multi-year data-ingestion workflow using Zarr, Xarray, and Pandas, integrating model inference with a React dashboard and Hugging Face Gradio deployment.",
        "- V2 unseen-test results: **RMSE 0.5214 °C**, **MAE 0.2744 °C**, **R² 0.9947** (reducing V1 baseline RMSE of 2.0034 °C by ~74%).",
      ].join("\n"),
      techStack: "PyTorch, GRU, Zarr, Xarray, Pandas, React, Gradio",
      liveUrl: "https://nautilus-jade-delta.vercel.app",
      githubUrl: "https://github.com/Shubham-dotcom1/oceanembeded",
      planetSlot: "Planet_Slot_01",
      planetAccentColor: "#38bdf8",
      orbitRadius: 5.2,
      orbitSpeed: 0.42,
      displayOrder: 1,
      isPublished: true,
    },
    {
      title: "TerraSight",
      slug: "terrasight",
      summary:
        "AI-powered environmental monitoring workflows using Sentinel-1 SAR & Sentinel-2 imagery with Supabase alert escalation.",
      description: [
        "- Built satellite-monitoring workflows using Sentinel-1 SAR and Sentinel-2 imagery, NDVI, and SAR-backscatter indicators to flag potential vegetation and surface changes.",
        "- Connected monitoring and alert workflows to Supabase and implemented system-generated email escalation notifications for higher authorities.",
        "- Researched NISAR data-service capabilities for future geospatial monitoring.",
      ].join("\n"),
      techStack: "Python, Sentinel-1/2, NDVI, SAR, Supabase, Geospatial AI",
      liveUrl: "https://terra-sight.vercel.app",
      githubUrl: "https://github.com/Shubham-dotcom1/TerraSight",
      planetSlot: "Planet_Slot_02",
      planetAccentColor: "#34d399",
      orbitRadius: 8.0,
      orbitSpeed: 0.31,
      displayOrder: 2,
      isPublished: true,
    },
    {
      title: "AthenaOS",
      slug: "athena-os",
      summary:
        "Cricket emotional-intensity analytics scoring batter pressure and match momentum from commentary and match context.",
      description: [
        "- Implemented rule-based scoring from historical cricket data, commentary, and match context to estimate perceived emotional intensity and batter pressure.",
        "- Deployed the scoring service through Hugging Face alongside a web analytics interface.",
      ].join("\n"),
      techStack: "Python, Rule-Based Analytics, Hugging Face, Next.js",
      liveUrl: "https://athenaos-v3.vercel.app",
      githubUrl: "https://github.com/Shubham-dotcom1/athenaos-v3",
      planetSlot: "Planet_Slot_03",
      planetAccentColor: "#a78bfa",
      orbitRadius: 11.0,
      orbitSpeed: 0.24,
      displayOrder: 3,
      isPublished: true,
    },
    {
      title: "Aegis AI",
      slug: "aegis-ai",
      summary:
        "The AI Operating System for Finance & Accounting — automating document classification, workflow orchestration, and ERP integrations.",
      description: [
        "- Modular platform for automating finance operations including document classification, workflow orchestration, notifications, and ERP integrations.",
        "- Engineered with a scalable API-first **NestJS + PostgreSQL** backend and AI services paired with a **TypeScript / Next.js** frontend.",
        "- **Source Repositories:** [Frontend Repo](https://github.com/Shubham-dotcom1/Aegis-AI-Frontend) · [Backend Repo](https://github.com/Shubham-dotcom1/Aegis-AI)",
      ].join("\n"),
      techStack: "NestJS, PostgreSQL, TypeScript, Next.js, AI Services",
      liveUrl: "https://aegis-ai-frontend-xi.vercel.app/",
      githubUrl: "https://github.com/Shubham-dotcom1/Aegis-AI-Frontend",
      planetSlot: "Planet_Slot_04",
      planetAccentColor: "#fb7185",
      orbitRadius: 14.2,
      orbitSpeed: 0.18,
      displayOrder: 4,
      isPublished: true,
    },
  ];

  for (const p of projects) {
    await prisma.project.upsert({
      where: { planetSlot: p.planetSlot },
      update: forceReset ? p : {},
      create: p,
    });
  }

  const skillNodes = [
    {
      name: "Python",
      category: "Programming",
      proficiency: "Intermediate",
      notes: "Data pipelines, scripting & PyTorch workflows",
      posX: -5.5,
      posY: 2.8,
      posZ: 0.2,
      connectedTo: "Java,SQL,PyTorch & GRU,Xarray & Pandas",
    },
    {
      name: "Java",
      category: "Programming",
      proficiency: "Intermediate",
      notes: "Object-Oriented Programming & Data Structures",
      posX: -7.2,
      posY: 0.2,
      posZ: -0.4,
      connectedTo: "Python,SQL",
    },
    {
      name: "SQL",
      category: "Programming",
      proficiency: "Intermediate",
      notes: "Relational modeling & PostgreSQL queries",
      posX: -3.8,
      posY: -1.6,
      posZ: 0.5,
      connectedTo: "Python,Java,Supabase & Hugging Face",
    },
    {
      name: "React & Next.js",
      category: "Web Development",
      proficiency: "Beginner",
      notes: "TypeScript, Tailwind CSS & full-stack workflows",
      posX: 4.2,
      posY: 2.6,
      posZ: 0.1,
      connectedTo: "Node.js & REST APIs,Supabase & Hugging Face",
    },
    {
      name: "Node.js & REST APIs",
      category: "Web Development",
      proficiency: "Beginner",
      notes: "Express.js backends & API integration",
      posX: 6.4,
      posY: -0.3,
      posZ: -0.5,
      connectedTo: "React & Next.js,Supabase & Hugging Face",
    },
    {
      name: "PyTorch & GRU",
      category: "AI, ML & Data",
      proficiency: "Beginner",
      notes: "Deep learning & physics-informed neural networks",
      posX: -0.4,
      posY: 3.6,
      posZ: -0.6,
      connectedTo: "Python,Xarray & Pandas",
    },
    {
      name: "Xarray & Pandas",
      category: "AI, ML & Data",
      proficiency: "Beginner",
      notes: "Zarr data ingestion & geospatial satellite analysis",
      posX: -0.8,
      posY: 0.4,
      posZ: 0.4,
      connectedTo: "Python,PyTorch & GRU",
    },
    {
      name: "Supabase & Hugging Face",
      category: "AI, ML & Data",
      proficiency: "Beginner",
      notes: "Postgres, Gradio SDK & model deployments",
      posX: 2.2,
      posY: -2.2,
      posZ: 0.2,
      connectedTo: "SQL,React & Next.js,Node.js & REST APIs",
    },
  ];

  if (forceReset) {
    await prisma.skillNode.deleteMany();
  }
  const skillCount = await prisma.skillNode.count();
  if (skillCount === 0) {
    await prisma.skillNode.createMany({ data: skillNodes });
  }

  const milestones = [
    {
      period: "2026",
      title: "Hyperspace 2026 & CodeZen 2.0 Finalist",
      organization: "National Hackathons",
      description:
        "Reached the final round of Hyperspace 2026 and CodeZen 2.0; participated in Hacknovate 7.0, NASA Space Apps Challenge 2026, and Bhartiya Antariksh Hackathon 2026.",
      category: "Hackathons",
      displayOrder: 1,
    },
    {
      period: "2025 – 2026",
      title: "Smart India Hackathon — Round 2",
      organization: "National Innovation",
      description:
        "Selected for Round 2 of Smart India Hackathon (SIH) in both 2025 and 2026 alongside building scientific AI & ocean/geospatial systems.",
      category: "Achievement",
      displayOrder: 2,
    },
    {
      period: "2024 – 2028",
      title: "B.Tech CSE (Artificial Intelligence)",
      organization: "Inderprastha Engineering College (AKTU)",
      description:
        "Computer Science & Engineering (AI) undergraduate in Ghaziabad (CGPA: 7.81/10), building backend APIs, full-stack apps, and deep-learning workflows.",
      category: "Education",
      displayOrder: 3,
    },
    {
      period: "Class XII",
      title: "Senior Secondary (CBSE · 75.4%)",
      organization: "Eklavya Educational Complex, Patna",
      description:
        "Completed Class XII under CBSE board with a strong foundation in mathematics, physics, and computing.",
      category: "Education",
      displayOrder: 4,
    },
  ];

  if (forceReset) {
    await prisma.journeyMilestone.deleteMany();
  }
  const journeyCount = await prisma.journeyMilestone.count();
  if (journeyCount === 0) {
    await prisma.journeyMilestone.createMany({ data: milestones });
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
