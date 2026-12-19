"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import ReactMarkdown from "react-markdown";
import {
  ExternalLink,
  Github,
  X,
  FileDown,
  Send,
  Layers,
  Shield,
  ArrowUpRight,
} from "lucide-react";
import { PortfolioPayload, ProjectDTO, SkillNodeDTO } from "@/types/portfolio";
import { AmbientAudioToggle } from "./AmbientAudioToggle";

interface HudOverlaysProps {
  data: PortfolioPayload;
  progress: number;
  selectedProject: ProjectDTO | null;
  onSelectProjectFromHud: (project: ProjectDTO) => void;
  onCloseProject: () => void;
  onJump: (p: number) => void;
  onFormFocusChange: (focused: boolean) => void;
  liteMode: boolean;
  onToggleLiteMode: () => void;
  audioEnabled: boolean;
  onToggleAudio: () => void;
  isAdmin: boolean;
}

const HERO_SECTION = {
  id: "hero",
  label: "Hero",
  tagline: "Code Is My Craft. Curiosity Is My Fuel.",
} as const;

const ARC_SECTIONS = [
  {
    id: "observatory",
    numeral: "01",
    name: "Observatory",
    navLabel: "Observatory",
    short: "OBS",
    tagline: "Where Quiet Focus Meets the Sky.",
    p: 0.0,
  },
  {
    id: "projects",
    numeral: "02",
    name: "Project Universe",
    navLabel: "Project Universe",
    short: "PRJ",
    tagline: "Ideas Put Into Orbit.",
    p: 0.30,
  },
  {
    id: "skills",
    numeral: "03",
    name: "Skill Constellation",
    navLabel: "Skill Constellation",
    short: "SKL",
    tagline: "Mapped by Practice. Aligned by Purpose.",
    p: 0.49,
  },
  {
    id: "journey",
    numeral: "04",
    name: "Voyager · Journey",
    navLabel: "Voyager · Journey",
    short: "VOY",
    tagline: "The Journey Is Far From Over.",
    p: 0.635,
  },
  {
    id: "about",
    numeral: "05",
    name: "Dawn · About",
    navLabel: "Dawn · About",
    short: "DWN",
    tagline: "Every Beginning Holds a Universe.",
    p: 0.775,
  },
  {
    id: "contact",
    numeral: "06",
    name: "First Contact",
    navLabel: "Earth · First Contact",
    short: "ETH",
    tagline: "Send a Signal. Let's Build Together.",
    p: 0.895,
  },
] as const;

function getActiveSection(progress: number) {
  if (progress < 0.22) return { index: 0, ...ARC_SECTIONS[0] };
  if (progress < 0.43) return { index: 1, ...ARC_SECTIONS[1] };
  if (progress < 0.56) return { index: 2, ...ARC_SECTIONS[2] };
  if (progress < 0.70) return { index: 3, ...ARC_SECTIONS[3] };
  if (progress < 0.84) return { index: 4, ...ARC_SECTIONS[4] };
  return { index: 5, ...ARC_SECTIONS[5] };
}

function LiteSectionHeading({
  numeral,
  name,
  tagline,
  asH1 = false,
  id,
}: {
  numeral: string;
  name: string;
  tagline: string;
  asH1?: boolean;
  id?: string;
}) {
  return (
    <div className="mb-10 text-center">
      <div className="flex items-center justify-center gap-3 font-mono text-[10px] uppercase tracking-[0.28em] text-[#C8BEB0]">
        <span className="h-[1px] w-5 bg-[#C8BEB0]/40" />
        <span>
          {numeral} · {name}
        </span>
        <span className="h-[1px] w-5 bg-[#C8BEB0]/40" />
      </div>
      {asH1 ? (
        <h1
          id={id}
          className="mt-2 font-serif text-3xl font-normal leading-tight tracking-[-0.015em] text-[#F4F3EF] sm:text-5xl"
        >
          {tagline}
        </h1>
      ) : (
        <h2
          id={id}
          className="mt-2 font-serif text-3xl font-normal leading-tight tracking-[-0.015em] text-[#F4F3EF] sm:text-4xl"
        >
          {tagline}
        </h2>
      )}
      <div className="mx-auto mt-3 h-[1px] w-8 bg-white/20" />
    </div>
  );
}

export function HudOverlays({
  data,
  progress,
  selectedProject,
  onSelectProjectFromHud,
  onCloseProject,
  onJump,
  onFormFocusChange,
  liteMode,
  onToggleLiteMode,
  audioEnabled,
  onToggleAudio,
  isAdmin,
}: HudOverlaysProps) {
  const [senderName, setSenderName] = useState("");
  const [senderEmail, setSenderEmail] = useState("");
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [sentNotice, setSentNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [liteSelectedProject, setLiteSelectedProject] = useState<ProjectDTO | null>(null);

  const activeModalProject = liteMode ? liteSelectedProject : selectedProject;
  const closeActiveModal = () => {
    if (liteMode) setLiteSelectedProject(null);
    else onCloseProject();
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && activeModalProject) {
        closeActiveModal();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeModalProject, liteMode]);

  async function handleContactSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSending(true);
    setSentNotice(null);
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ senderName, senderEmail, message }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Failed to transmit");
      }
      setSenderName("");
      setSenderEmail("");
      setMessage("");
      setSentNotice({ ok: true, text: "Signal logged in Mission Control inbox." });
    } catch (err) {
      setSentNotice({
        ok: false,
        text: err instanceof Error ? err.message : "Transmission failed — please retry.",
      });
    } finally {
      setSending(false);
    }
  }

  // Group skills cleanly by category for 2D fallback mode
  const groupedSkills = data.skills.reduce<Record<string, SkillNodeDTO[]>>((acc, s) => {
    const key = s.category || "Core";
    if (!acc[key]) acc[key] = [];
    acc[key].push(s);
    return acc;
  }, {});

  // ------------------------------------------------------------------
  // 2D / LITE MODE FALLBACK (Full Feature Parity, Responsive 390->1440)
  // ------------------------------------------------------------------
  if (liteMode) {
    return (
      <div className="min-h-screen bg-[#070709] text-[#F4F3EF]">
        <header className="sticky top-0 z-30 border-b border-white/10 bg-[#070709]/95">
          <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4 sm:px-6">
            <span className="font-mono text-[10px] tracking-[0.26em] text-[#C8BEB0]">
              ASTRAL OBSERVATORY
            </span>
            <div className="flex items-center gap-5">
              <AmbientAudioToggle enabled={audioEnabled} onToggle={onToggleAudio} />
              <button
                type="button"
                onClick={onToggleLiteMode}
                className="flex items-center gap-1.5 border-b border-[#F4F3EF]/60 pb-0.5 font-mono text-[10px] uppercase tracking-[0.16em] text-[#F4F3EF] transition hover:border-[#F4F3EF]"
              >
                <Layers className="h-3.5 w-3.5" aria-hidden="true" /> Launch 3D Orbit
              </button>
              {isAdmin && (
                <Link
                  href="/admin"
                  className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-[#9A9AA3] transition hover:text-[#F4F3EF]"
                >
                  <Shield className="h-3.5 w-3.5" aria-hidden="true" /> Admin
                </Link>
              )}
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-5xl space-y-24 px-5 py-16 sm:px-8">
          {/* Hero */}
          <section aria-labelledby="lite-hero-heading" className="text-center">
            <LiteSectionHeading
              numeral="00"
              name={HERO_SECTION.label}
              tagline={HERO_SECTION.tagline}
              asH1
              id="lite-hero-heading"
            />
            <p className="mx-auto max-w-2xl font-sans text-base font-medium text-[#D8D2C5] sm:text-lg">
              {data.settings.aboutHeadline}
            </p>
          </section>

          {/* 01 · Observatory Dispatch */}
          <section
            aria-labelledby="lite-observatory-heading"
            className="border-t border-white/10 pt-16 text-center"
          >
            <LiteSectionHeading
              numeral={ARC_SECTIONS[0].numeral}
              name={ARC_SECTIONS[0].name}
              tagline={ARC_SECTIONS[0].tagline}
              id="lite-observatory-heading"
            />
            <p className="font-mono text-[10px] uppercase tracking-[0.24em] text-[#8E8E98]">
              Observatory Dispatch
            </p>
            <p className="mx-auto mt-2 max-w-xl font-serif italic text-xl text-[#D4CEC2]">
              {data.settings.welcomeLetter || "Welcome"}
            </p>
          </section>

          {/* 02 · Project Universe */}
          <section
            aria-labelledby="lite-projects-heading"
            className="border-t border-white/10 pt-16"
          >
            <LiteSectionHeading
              numeral={ARC_SECTIONS[1].numeral}
              name={ARC_SECTIONS[1].name}
              tagline={ARC_SECTIONS[1].tagline}
              id="lite-projects-heading"
            />
            <p className="mb-8 text-center font-display text-[13px] font-medium tracking-[0.01em] text-[#C8BEB0]">
              Select any project card below to inspect architecture notes, live deployment &amp; source links.
            </p>
            <div className="grid gap-x-10 gap-y-10 md:grid-cols-2">
              {data.projects.map((p, idx) => (
                <article
                  key={p.id}
                  className="flex flex-col justify-between border-t border-white/15 pt-5"
                >
                  <div>
                    <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.18em] text-[#8E8E98]">
                      <span>0{idx + 1} · {p.planetSlot.replace(/_/g, " ")}</span>
                    </div>
                    <h3 className="mt-2 font-serif text-2xl font-normal text-[#F4F3EF]">
                      {p.title}
                    </h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-[#A8A8B2]">
                      {p.summary}
                    </p>
                    <p className="mt-4 font-mono text-[11px] text-[#9A9AA3]">
                      {p.techStack
                        .split(",")
                        .map((t) => t.trim())
                        .filter(Boolean)
                        .join("  ·  ")}
                    </p>
                  </div>
                  <div className="mt-5 flex items-center gap-5">
                    <button
                      type="button"
                      onClick={() => setLiteSelectedProject(p)}
                      className="border-b border-[#F4F3EF]/50 pb-0.5 text-xs font-medium text-[#F4F3EF] transition hover:border-[#F4F3EF] hover:text-[#C8BEB0]"
                    >
                      Inspect Case Study &rarr;
                    </button>
                    {p.liveUrl && (
                      <a
                        href={p.liveUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="ml-auto inline-flex items-center gap-1 text-xs text-[#9A9AA3] hover:text-[#F4F3EF]"
                      >
                        <ExternalLink className="h-3.5 w-3.5" /> Live
                      </a>
                    )}
                    {p.githubUrl && (
                      <a
                        href={p.githubUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-xs text-[#9A9AA3] hover:text-[#F4F3EF]"
                      >
                        <Github className="h-3.5 w-3.5" /> Code
                      </a>
                    )}
                  </div>
                </article>
              ))}
            </div>
          </section>

          {/* 03 · Skill Constellation */}
          <section
            aria-labelledby="lite-skills-heading"
            className="border-t border-white/10 pt-16"
          >
            <LiteSectionHeading
              numeral={ARC_SECTIONS[2].numeral}
              name={ARC_SECTIONS[2].name}
              tagline={ARC_SECTIONS[2].tagline}
              id="lite-skills-heading"
            />
            <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-3">
              {Object.entries(groupedSkills).map(([cat, list]) => (
                <div key={cat} className="border-t border-white/15 pt-4">
                  <h3 className="font-display text-xs font-semibold uppercase tracking-[0.16em] text-[#C8BEB0]">
                    {cat}
                  </h3>
                  <ul className="mt-4 space-y-3">
                    {list.map((s) => (
                      <li key={s.id} className="text-xs">
                        <div className="flex items-center justify-between gap-2 text-[#F4F3EF]">
                          <span className="font-display text-[13px] font-semibold tracking-[0.01em]">
                            {s.name}
                          </span>
                          <span className="bg-[#18181D] px-2 py-0.5 font-display text-[10px] font-semibold uppercase tracking-[0.08em] text-[#C8BEB0]">
                            {s.proficiency}
                          </span>
                        </div>
                        {s.notes && (
                          <p className="mt-1 text-[11px] leading-relaxed text-[#9A9AA3]">{s.notes}</p>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </section>

          {/* 04 · Voyager Journey */}
          <section
            aria-labelledby="lite-journey-heading"
            className="border-t border-white/10 pt-16"
          >
            <LiteSectionHeading
              numeral={ARC_SECTIONS[3].numeral}
              name={ARC_SECTIONS[3].name}
              tagline={ARC_SECTIONS[3].tagline}
              id="lite-journey-heading"
            />
            <div className="mx-auto max-w-2xl space-y-6">
              {data.journey.map((j) => (
                <div key={j.id} className="relative border-l border-white/20 pl-5">
                  <span className="absolute -left-[3px] top-1.5 h-1.5 w-1.5 rounded-full bg-[#F4F3EF]" />
                  <div className="flex items-center justify-between font-mono text-[11px] text-[#9A9AA3]">
                    <span className="tabular-nums">{j.period}</span>
                    <span className="text-[10px] uppercase tracking-[0.16em] text-[#7E7E88]">
                      {j.category}
                    </span>
                  </div>
                  <h3 className="mt-1 font-sans text-base font-medium text-[#F4F3EF]">
                    {j.title}
                  </h3>
                  <p className="font-serif italic text-[15px] text-[#C8BEB0]">
                    {j.organization}
                  </p>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#A4A4AE]">
                    {j.description}
                  </p>
                </div>
              ))}
            </div>
          </section>

          {/* 05 · Dawn About */}
          <section
            aria-labelledby="lite-about-heading"
            className="border-t border-white/10 pt-16"
          >
            <LiteSectionHeading
              numeral={ARC_SECTIONS[4].numeral}
              name={ARC_SECTIONS[4].name}
              tagline={ARC_SECTIONS[4].tagline}
              id="lite-about-heading"
            />
            <div className="mx-auto max-w-2xl text-center">
              <div className="prose prose-invert prose-sm mx-auto text-sm leading-relaxed text-[#B2B2BC]">
                <ReactMarkdown>{data.settings.aboutBio}</ReactMarkdown>
              </div>
              {data.settings.aboutFocus && (
                <p className="mt-6 border-y border-white/12 py-3 font-mono text-xs tracking-[0.08em] text-[#C8BEB0]">
                  {data.settings.aboutFocus}
                </p>
              )}
              {data.settings.resumeUrl && (
                <div className="mt-6">
                  <a
                    href={data.settings.resumeUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 border-b border-[#F4F3EF]/75 pb-1 font-mono text-xs uppercase tracking-[0.16em] text-[#F4F3EF] transition hover:border-[#F4F3EF] hover:text-[#C8BEB0]"
                  >
                    <FileDown className="h-4 w-4" /> Download Resume PDF
                  </a>
                </div>
              )}
            </div>
          </section>

          {/* 06 · First Contact */}
          <section
            aria-labelledby="lite-contact-heading"
            className="border-t border-white/10 pt-16"
          >
            <LiteSectionHeading
              numeral={ARC_SECTIONS[5].numeral}
              name={ARC_SECTIONS[5].name}
              tagline={ARC_SECTIONS[5].tagline}
              id="lite-contact-heading"
            />
            <div className="mx-auto max-w-xl">
              <form onSubmit={handleContactSubmit} className="space-y-5">
                <div>
                  <label
                    htmlFor="lite-name"
                    className="block font-mono text-[10px] uppercase tracking-[0.18em] text-[#8E8E98]"
                  >
                    Your Name
                  </label>
                  <input
                    id="lite-name"
                    required
                    placeholder="Ada Lovelace"
                    value={senderName}
                    onChange={(e) => setSenderName(e.target.value)}
                    className="mt-1 w-full rounded-none border-0 border-b border-white/25 bg-transparent px-0 py-2 text-sm text-[#F4F3EF] placeholder:text-[#55555F] outline-none transition focus:border-[#F4F3EF]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="lite-email"
                    className="block font-mono text-[10px] uppercase tracking-[0.18em] text-[#8E8E98]"
                  >
                    Email Address
                  </label>
                  <input
                    id="lite-email"
                    required
                    type="email"
                    placeholder="you@domain.com"
                    value={senderEmail}
                    onChange={(e) => setSenderEmail(e.target.value)}
                    className="mt-1 w-full rounded-none border-0 border-b border-white/25 bg-transparent px-0 py-2 text-sm text-[#F4F3EF] placeholder:text-[#55555F] outline-none transition focus:border-[#F4F3EF]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="lite-msg"
                    className="block font-mono text-[10px] uppercase tracking-[0.18em] text-[#8E8E98]"
                  >
                    Message
                  </label>
                  <textarea
                    id="lite-msg"
                    required
                    rows={3}
                    placeholder="Write your signal..."
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    className="mt-1 w-full rounded-none border-0 border-b border-white/25 bg-transparent px-0 py-2 text-sm text-[#F4F3EF] placeholder:text-[#55555F] outline-none transition focus:border-[#F4F3EF]"
                  />
                </div>
                <button
                  disabled={sending}
                  type="submit"
                  className="flex w-full items-center justify-between bg-[#F4F3EF] px-4 py-3 font-mono text-xs font-medium uppercase tracking-[0.16em] text-[#09090B] transition hover:bg-[#DFDDD6] disabled:opacity-50"
                >
                  <span>{sending ? "Transmitting..." : "Transmit Signal"}</span>
                  <Send className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                {sentNotice && (
                  <p
                    role="status"
                    aria-live="polite"
                    className={`text-xs ${sentNotice.ok ? "text-[#D4CEC2]" : "text-rose-400"}`}
                  >
                    {sentNotice.text}
                  </p>
                )}
              </form>

              {data.settings.socialLinks.length > 0 && (
                <div className="mt-8 flex flex-wrap justify-center gap-6 border-t border-white/10 pt-5">
                  {data.settings.socialLinks.map((s) => (
                    <a
                      key={s.label}
                      href={s.url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 font-mono text-[11px] uppercase tracking-[0.14em] text-[#B8B8C0] transition hover:text-[#F4F3EF]"
                    >
                      <span>{s.label}</span>
                      <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                    </a>
                  ))}
                </div>
              )}
            </div>
          </section>
        </main>

        {/* Project Detail Modal shared with 2D mode */}
        {activeModalProject && (
          <ProjectModal project={activeModalProject} onClose={closeActiveModal} />
        )}
      </div>
    );
  }

  // ------------------------------------------------------------------
  // LIVE 3D COSMIC HUD OVERLAYS (Unboxed Open Editorial Architecture)
  // ------------------------------------------------------------------
  const sector = getActiveSection(progress);
  const pctDisplay = `${Math.min(100, Math.round(progress * 100))
    .toString()
    .padStart(3, "0")}%`;

  const showStartHint = progress < 0.025;
  const showPostboxCaption = progress >= 0.024 && progress <= 0.062;
  const showProjectDock = progress >= 0.235 && progress <= 0.425 && !selectedProject;
  const showSkillLegend = progress >= 0.44 && progress <= 0.555;
  const showVoyagerJourney = progress >= 0.57 && progress <= 0.665;
  const showVoyagerDragHint = progress >= 0.59 && progress <= 0.652;
  const showDawnAbout = progress >= 0.725 && progress <= 0.835;
  const showDawnDragHint = progress >= 0.745 && progress <= 0.815;
  const showEarthContact = progress >= 0.855 && progress <= 0.938;
  const showRightEditorialScrim = showVoyagerJourney || showDawnAbout || showEarthContact;

  return (
    <>
      {/* TOP AMBIENT READABILITY VEIL (Zero border/box — invisible gradient scrim) */}
      <div
        aria-hidden="true"
        className={`pointer-events-none fixed inset-x-0 top-0 z-10 h-44 bg-gradient-to-b from-[#050507]/82 via-[#050507]/38 to-transparent transition-opacity duration-300 ${
          selectedProject ? "opacity-0" : "opacity-100"
        }`}
      />

      {/* RIGHT-SIDE AMBIENT CONTRAST VEIL FOR UNBOXED JOURNEY / ABOUT / CONTACT */}
      <div
        aria-hidden="true"
        className={`pointer-events-none fixed inset-y-0 right-0 z-10 hidden w-[min(62vw,740px)] bg-gradient-to-l from-[#050507]/94 via-[#050507]/70 to-transparent transition-opacity duration-500 md:block ${
          showRightEditorialScrim ? "opacity-100" : "opacity-0"
        }`}
      />
      <div
        aria-hidden="true"
        className={`pointer-events-none fixed inset-x-0 bottom-0 z-10 h-[62vh] bg-gradient-to-t from-[#050507]/96 via-[#050507]/84 to-transparent transition-opacity duration-500 md:hidden ${
          showRightEditorialScrim ? "opacity-100" : "opacity-0"
        }`}
      />

      {/* TOP CORNERS UTILITY BAR (Unboxed floating micro-controls) */}
      <header className="pointer-events-none fixed inset-x-0 top-0 z-30 flex items-center justify-between px-4 py-4 sm:px-7">
        <div className="pointer-events-auto flex items-center gap-2.5 font-mono text-[10px] tracking-[0.2em] text-[#C8C8D0] drop-shadow-[0_1px_4px_rgba(0,0,0,0.9)]">
          <span>{sector.numeral} / 06</span>
          <span className="text-[#52525E]">·</span>
          <span className="tabular-nums text-[#8E8E98]">{pctDisplay}</span>
        </div>

        <div className="pointer-events-auto flex items-center gap-4 sm:gap-5">
          <AmbientAudioToggle enabled={audioEnabled} onToggle={onToggleAudio} />
          <button
            type="button"
            onClick={onToggleLiteMode}
            className="flex items-center gap-1.5 border-b border-transparent pb-0.5 font-mono text-[10px] tracking-[0.18em] text-[#A4A4AE] transition hover:border-[#F4F3EF]/50 hover:text-[#F4F3EF] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#F4F3EF]"
          >
            <Layers className="h-3.5 w-3.5" aria-hidden="true" />
            <span>2D LITE</span>
          </button>
          {isAdmin && (
            <Link
              href="/admin"
              className="flex items-center gap-1.5 border-b border-transparent pb-0.5 font-mono text-[10px] tracking-[0.18em] text-[#A4A4AE] transition hover:border-[#F4F3EF]/50 hover:text-[#F4F3EF] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#F4F3EF]"
            >
              <Shield className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">ADMIN</span>
            </Link>
          )}
        </div>
      </header>

      {/* UPPER-MIDDLE SECTION HEADLINE + TAGLINE (Every Scroll Beat) */}
      <div
        className={`pointer-events-none fixed left-1/2 top-11 z-20 w-[min(90vw,680px)] -translate-x-1/2 text-center transition-opacity duration-300 md:top-5 ${
          selectedProject ? "opacity-0" : "opacity-100"
        }`}
      >
        <div key={sector.id} className="animate-fade-in">
          <div className="flex items-center justify-center gap-3 font-mono text-[10px] uppercase tracking-[0.28em] text-[#C8BEB0] drop-shadow-[0_1px_4px_rgba(0,0,0,0.92)]">
            <span className="h-[1px] w-4 bg-[#C8BEB0]/45 sm:w-6" />
            <span>
              {sector.numeral} · {sector.name}
            </span>
            <span className="h-[1px] w-4 bg-[#C8BEB0]/45 sm:w-6" />
          </div>
          <h1 className="mt-1.5 font-serif text-[24px] font-normal leading-[1.12] tracking-[-0.015em] text-[#F4F3EF] drop-shadow-[0_2px_14px_rgba(0,0,0,0.95)] sm:text-[32px] md:text-[38px]">
            {sector.tagline}
          </h1>
          <div className="mx-auto mt-2.5 h-[1px] w-8 bg-white/25" />
        </div>
      </div>

      {/* DESKTOP LEFT VERTICAL ARCHITECTURAL INDEX RAIL */}
      <nav
        aria-label="Cosmic section navigation"
        className="fixed left-6 top-1/2 z-30 hidden -translate-y-1/2 flex-col gap-3.5 md:flex"
      >
        {ARC_SECTIONS.map((stop, idx) => {
          const isActive = sector.index === idx;
          return (
            <button
              key={stop.id}
              type="button"
              onClick={() => onJump(stop.p)}
              className="group flex items-center gap-3 text-left focus-visible:outline-none"
            >
              <span
                className={`h-[1.5px] transition-all duration-300 ${
                  isActive
                    ? "w-5 bg-[#F4F3EF]"
                    : "w-2.5 bg-[#52525C] group-hover:w-4 group-hover:bg-[#A1A1AA]"
                }`}
              />
              <span
                className={`font-sans text-[12px] tracking-[0.02em] drop-shadow-[0_1px_4px_rgba(0,0,0,0.95)] transition-colors ${
                  isActive
                    ? "font-medium text-[#F4F3EF]"
                    : "font-normal text-[#8E8E98] group-hover:text-[#D8D6D0]"
                }`}
              >
                {stop.navLabel}
              </span>
            </button>
          );
        })}
      </nav>

      {/* MOBILE BOTTOM COMPACT JUMP STRIP */}
      {!selectedProject && !showVoyagerJourney && !showDawnAbout && !showEarthContact && (
        <nav
          aria-label="Mobile cosmic navigation"
          className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-center gap-2 border-t border-white/10 bg-[#050507]/90 px-2 py-2.5 md:hidden"
        >
          {ARC_SECTIONS.map((stop, idx) => {
            const isActive = sector.index === idx;
            return (
              <button
                key={stop.id}
                type="button"
                onClick={() => onJump(stop.p)}
                className={`border-b pb-0.5 font-mono text-[10px] tracking-wider transition ${
                  isActive
                    ? "border-[#F4F3EF] font-medium text-[#F4F3EF]"
                    : "border-transparent text-[#8E8E98] hover:text-[#F4F3EF]"
                }`}
              >
                {stop.short}
              </button>
            );
          })}
        </nav>
      )}

      {/* HERO START PROMPT (0% -> 2.5%) — Unboxed Open Editorial Hint */}
      {showStartHint && (
        <div className="pointer-events-none fixed bottom-16 left-1/2 z-20 flex -translate-x-1/2 flex-col items-center gap-2.5 whitespace-nowrap md:bottom-9">
          <span className="h-6 w-[1.5px] bg-gradient-to-b from-transparent to-[#C8BEB0]" />
          <span className="font-display text-xs font-medium uppercase tracking-[0.22em] text-[#F4F3EF] drop-shadow-[0_2px_8px_rgba(0,0,0,0.95)] sm:text-[13px]">
            Scroll to begin observation
          </span>
        </div>
      )}

      {/* POSTBOX WELCOME LETTER DISPATCH (2.4% -> 6.2%) — Unboxed Editorial Caption */}
      {showPostboxCaption && data.settings.welcomeLetter && (
        <div className="pointer-events-none fixed bottom-16 left-1/2 z-20 -translate-x-1/2 text-center drop-shadow-[0_2px_10px_rgba(0,0,0,0.95)] md:bottom-9">
          <div className="font-mono text-[10px] uppercase tracking-[0.28em] text-[#C8BEB0]">
            Postbox Dispatch
          </div>
          <div className="mt-1 font-serif italic text-xl tracking-wide text-[#F4F3EF]">
            {data.settings.welcomeLetter}
          </div>
        </div>
      )}

      {/* PROJECT UNIVERSE ACCESSIBLE PLANET INDEX & INTERACTION GUIDE (23.5% -> 42.5%) */}
      {showProjectDock && data.projects.length > 0 && (
        <div className="fixed bottom-14 left-1/2 z-20 flex w-[min(94vw,760px)] -translate-x-1/2 flex-col items-center gap-3 border border-white/15 bg-[#070709]/92 px-4 py-3 sm:px-6 sm:py-3.5 md:bottom-7">
          <div className="flex flex-wrap items-center justify-center gap-2.5 text-center">
            <span className="bg-[#C8BEB0] px-2 py-0.5 font-display text-[10px] font-bold uppercase tracking-[0.14em] text-[#070709]">
              Projects · Interactive
            </span>
            <p className="font-display text-[12.5px] font-medium tracking-[0.01em] text-[#F4F3EF] sm:text-[13.5px]">
              Click any orbiting planet in 3D or pick a project below to view live demo &amp; code
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 border-t border-white/12 pt-2.5">
            {data.projects.map((p, idx) => (
              <button
                key={p.id}
                type="button"
                onClick={() => onSelectProjectFromHud(p)}
                className="group flex items-center gap-1.5 border-b border-[#C8BEB0]/40 pb-0.5 font-display text-[13px] font-semibold tracking-[0.015em] text-[#F4F3EF] transition hover:border-[#F4F3EF] hover:text-[#C8BEB0] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#F4F3EF]"
              >
                <span className="font-mono text-[10px] font-normal text-[#C8BEB0] group-hover:text-[#F4F3EF]">
                  0{idx + 1}
                </span>
                <span>{p.title}</span>
                <ArrowUpRight className="h-3 w-3 text-[#C8BEB0] transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-[#F4F3EF]" aria-hidden="true" />
              </button>
            ))}
          </div>
        </div>
      )}

      {/* SKILL CONSTELLATION INTERACTIVE GUIDE & DOMAIN LEGEND (44% -> 55.5%) */}
      {showSkillLegend && (
        <div className="pointer-events-none fixed bottom-14 left-1/2 z-20 flex w-[min(92vw,680px)] -translate-x-1/2 flex-col items-center gap-1.5 border border-white/15 bg-[#070709]/92 px-4 py-3 text-center sm:px-6 md:bottom-7">
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <span className="bg-[#C8BEB0] px-2 py-0.5 font-display text-[10px] font-bold uppercase tracking-[0.14em] text-[#070709]">
              Skills · Star Map
            </span>
            <p className="font-display text-[12.5px] font-medium tracking-[0.01em] text-[#F4F3EF] sm:text-[13.5px]">
              Move your pointer over any star node to reveal skill level, role &amp; connections
            </p>
          </div>
          {data.skills.length > 0 && (
            <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#C8BEB0]">
              {Array.from(new Set(data.skills.map((s) => s.category))).join(" · ")} ·{" "}
              {data.skills.length} Nodes
            </p>
          )}
        </div>
      )}

      {/* VOYAGER 1 — UNBOXED RIGHT-SIDE JOURNEY EDITORIAL */}
      <aside
        aria-label="Voyager Journey Timeline"
        className={`fixed z-20 transition-all duration-500 max-md:inset-x-5 max-md:bottom-5 max-md:max-h-[44vh] max-md:overflow-y-auto md:right-10 md:top-[55%] md:w-[min(39vw,420px)] md:-translate-y-1/2 ${
          showVoyagerJourney
            ? "pointer-events-auto translate-x-0 opacity-100"
            : "pointer-events-none opacity-0 md:translate-x-8"
        }`}
      >
        <div className="border-b border-white/15 pb-3.5">
          <p className="font-mono text-[10px] uppercase tracking-[0.24em] text-[#9A9AA3]">
            Voyager 1 · Outer Solar System
          </p>
          <h2 className="mt-1.5 font-serif text-[30px] font-normal leading-none tracking-[-0.015em] text-[#F4F3EF] sm:text-[34px]">
            My Journey
          </h2>
        </div>
        <div className="mt-5 space-y-5 md:max-h-[50vh] md:overflow-y-auto md:pr-2">
          {data.journey.map((item) => (
            <div key={item.id} className="relative border-l border-white/20 pl-4">
              <span className="absolute -left-[3px] top-[7px] h-1.5 w-1.5 rounded-full bg-[#F4F3EF]" />
              <div className="flex items-center justify-between gap-2 font-mono text-[11px] text-[#A4A4AE]">
                <span className="tabular-nums">{item.period}</span>
                <span className="text-[9px] uppercase tracking-[0.18em] text-[#8E8E98]">
                  {item.category}
                </span>
              </div>
              <h3 className="mt-1 font-sans text-[15px] font-medium tracking-[-0.01em] text-[#F4F3EF]">
                {item.title}
              </h3>
              <p className="mt-0.5 font-serif italic text-[16px] text-[#D0C5B2]">
                {item.organization}
              </p>
              <p className="mt-1 text-[13px] leading-[1.6] text-[#B4B4BE]">{item.description}</p>
            </div>
          ))}
        </div>
      </aside>

      {/* VOYAGER 1 INTERACTIVE DRAG HINT — Unboxed */}
      {showVoyagerDragHint && (
        <div className="pointer-events-none fixed bottom-8 left-1/3 z-20 hidden -translate-x-1/2 font-mono text-[10px] tracking-[0.2em] text-[#9A9AA3] drop-shadow-[0_1px_6px_rgba(0,0,0,0.95)] md:block">
          DRAG VOYAGER 1 TO ROTATE &amp; INSPECT
        </div>
      )}

      {/* DAWN SPACECRAFT — UNBOXED RIGHT-SIDE ABOUT EDITORIAL */}
      <aside
        aria-label="About Commander"
        className={`fixed z-20 transition-all duration-500 max-md:inset-x-5 max-md:bottom-5 max-md:max-h-[46vh] max-md:overflow-y-auto md:right-10 md:top-[55%] md:w-[min(39vw,420px)] md:-translate-y-1/2 ${
          showDawnAbout
            ? "pointer-events-auto translate-x-0 opacity-100"
            : "pointer-events-none opacity-0 md:translate-x-8"
        }`}
      >
        <div className="border-b border-white/15 pb-3.5">
          <p className="font-mono text-[10px] uppercase tracking-[0.24em] text-[#9A9AA3]">
            Dawn Spacecraft · Inner Solar System
          </p>
          <h2 className="mt-1.5 font-serif text-[32px] font-normal leading-none tracking-[-0.015em] text-[#F4F3EF] sm:text-[36px]">
            About
          </h2>
        </div>
        <p className="mt-4 font-sans text-[15px] font-medium leading-snug tracking-[-0.01em] text-[#E6E0D4]">
          {data.settings.aboutHeadline}
        </p>
        <div className="prose prose-invert prose-sm mt-3 max-w-none text-[13.5px] leading-[1.68] text-[#B4B4BE]">
          <ReactMarkdown>{data.settings.aboutBio}</ReactMarkdown>
        </div>
        {data.settings.aboutFocus && (
          <div className="mt-5 border-t border-white/15 pt-3.5 font-mono text-[11px] tracking-[0.06em] text-[#C8BEB0]">
            {data.settings.aboutFocus}
          </div>
        )}
        {data.settings.resumeUrl && (
          <a
            href={data.settings.resumeUrl}
            target="_blank"
            rel="noreferrer"
            className="mt-6 inline-flex items-center gap-2 border-b border-[#F4F3EF]/75 pb-1 font-mono text-[11px] uppercase tracking-[0.16em] text-[#F4F3EF] transition hover:border-[#F4F3EF] hover:text-[#C8BEB0] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#F4F3EF]"
          >
            <FileDown className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Download Resume PDF</span>
            <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
          </a>
        )}
      </aside>

      {/* DAWN SPACECRAFT INTERACTIVE DRAG HINT — Unboxed */}
      {showDawnDragHint && (
        <div className="pointer-events-none fixed bottom-8 left-1/3 z-20 hidden -translate-x-1/2 font-mono text-[10px] tracking-[0.2em] text-[#9A9AA3] drop-shadow-[0_1px_6px_rgba(0,0,0,0.95)] md:block">
          DRAG DAWN SPACECRAFT TO ROTATE &amp; INSPECT
        </div>
      )}

      {/* EARTH ORBIT — UNBOXED RIGHT-SIDE "FIRST CONTACT" */}
      <aside
        aria-label="First Contact Form"
        className={`fixed z-20 transition-all duration-500 max-md:inset-x-5 max-md:bottom-5 max-md:max-h-[52vh] max-md:overflow-y-auto md:right-10 md:top-[55%] md:w-[min(39vw,400px)] md:-translate-y-1/2 ${
          showEarthContact
            ? "pointer-events-auto translate-x-0 opacity-100"
            : "pointer-events-none opacity-0 md:translate-x-8"
        }`}
      >
        <div className="border-b border-white/15 pb-3.5">
          <div className="font-mono text-[10px] uppercase tracking-[0.24em] text-[#9A9AA3]">
            Earth Orbit
          </div>
          <h2 className="mt-1.5 font-serif text-[32px] font-normal leading-none tracking-[-0.015em] text-[#F4F3EF] sm:text-[36px]">
            First Contact
          </h2>
          <p className="mt-2.5 text-[13px] leading-[1.55] text-[#AEAEB8]">
            Transmit a message directly, or scroll into the sunrise horizon to loop back to the observatory.
          </p>
        </div>

        <form onSubmit={handleContactSubmit} className="mt-5 space-y-4">
          <div>
            <label htmlFor="fc-name" className="block font-mono text-[10px] uppercase tracking-[0.18em] text-[#8E8E98]">
              Your Name
            </label>
            <input
              id="fc-name"
              required
              placeholder="Ada Lovelace"
              value={senderName}
              onFocus={() => onFormFocusChange(true)}
              onBlur={() => onFormFocusChange(false)}
              onChange={(e) => setSenderName(e.target.value)}
              className="mt-0.5 w-full rounded-none border-0 border-b border-white/25 bg-transparent px-0 py-2 text-[13.5px] text-[#F4F3EF] placeholder:text-[#60606B] outline-none transition focus:border-[#F4F3EF]"
            />
          </div>
          <div>
            <label htmlFor="fc-email" className="block font-mono text-[10px] uppercase tracking-[0.18em] text-[#8E8E98]">
              Email Address
            </label>
            <input
              id="fc-email"
              required
              type="email"
              placeholder="you@domain.com"
              value={senderEmail}
              onFocus={() => onFormFocusChange(true)}
              onBlur={() => onFormFocusChange(false)}
              onChange={(e) => setSenderEmail(e.target.value)}
              className="mt-0.5 w-full rounded-none border-0 border-b border-white/25 bg-transparent px-0 py-2 text-[13.5px] text-[#F4F3EF] placeholder:text-[#60606B] outline-none transition focus:border-[#F4F3EF]"
            />
          </div>
          <div>
            <label htmlFor="fc-msg" className="block font-mono text-[10px] uppercase tracking-[0.18em] text-[#8E8E98]">
              Message
            </label>
            <textarea
              id="fc-msg"
              required
              rows={2}
              placeholder="Write your signal..."
              value={message}
              onFocus={() => onFormFocusChange(true)}
              onBlur={() => onFormFocusChange(false)}
              onChange={(e) => setMessage(e.target.value)}
              className="mt-0.5 w-full rounded-none border-0 border-b border-white/25 bg-transparent px-0 py-2 text-[13.5px] text-[#F4F3EF] placeholder:text-[#60606B] outline-none transition focus:border-[#F4F3EF]"
            />
          </div>
          <button
            disabled={sending}
            type="submit"
            className="flex w-full items-center justify-between bg-[#F4F3EF] px-4 py-2.5 font-mono text-[11px] font-medium uppercase tracking-[0.16em] text-[#09090B] transition hover:bg-[#DFDDD6] disabled:opacity-50"
          >
            <span>{sending ? "Transmitting..." : "Transmit Signal"}</span>
            <Send className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          {sentNotice && (
            <p
              role="status"
              aria-live="polite"
              className={`text-xs ${sentNotice.ok ? "text-[#D4CEC2]" : "text-rose-400"}`}
            >
              {sentNotice.text}
            </p>
          )}
        </form>

        {data.settings.socialLinks.length > 0 && (
          <div className="mt-5 flex flex-wrap gap-5 pt-2">
            {data.settings.socialLinks.map((s) => (
              <a
                key={s.label}
                href={s.url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 border-b border-transparent pb-0.5 font-mono text-[11px] uppercase tracking-[0.14em] text-[#C8C8D0] transition hover:border-[#F4F3EF] hover:text-[#F4F3EF]"
              >
                <span>{s.label}</span>
                <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
              </a>
            ))}
          </div>
        )}
      </aside>

      {/* CLICKED PROJECT PLANET MODAL */}
      {activeModalProject && (
        <ProjectModal project={activeModalProject} onClose={closeActiveModal} />
      )}
    </>
  );
}

function ProjectModal({
  project,
  onClose,
}: {
  project: ProjectDTO;
  onClose: () => void;
}) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="project-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4"
      onClick={onClose}
    >
      <div
        className="animate-fade-in relative max-h-[88vh] w-full max-w-xl overflow-y-auto border-t border-white/25 bg-[#070709] p-6 sm:p-8"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close project details"
          className="absolute right-5 top-5 p-1 text-[#8E8E98] transition hover:text-[#F4F3EF] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#F4F3EF]"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="font-mono text-[10px] uppercase tracking-[0.24em] text-[#9A9AA3]">
          {project.planetSlot.replace(/_/g, " ")}
        </div>

        <h2
          id="project-modal-title"
          className="mt-2 font-serif text-3xl font-normal text-[#F4F3EF]"
        >
          {project.title}
        </h2>
        <p className="mt-1.5 text-sm text-[#C8BEB0]">{project.summary}</p>

        {project.thumbnailUrl && (
          <img
            src={project.thumbnailUrl}
            alt={`${project.title} cover media`}
            className="mt-5 max-h-52 w-full object-cover"
          />
        )}

        <div className="prose prose-invert prose-sm mt-5 max-w-none leading-relaxed text-[#B2B2BC]">
          <ReactMarkdown>{project.description}</ReactMarkdown>
        </div>

        <p className="mt-5 border-t border-white/10 pt-3 font-mono text-[11px] text-[#A4A4AE]">
          {project.techStack
            .split(",")
            .map((tag) => tag.trim())
            .filter(Boolean)
            .join("  ·  ")}
        </p>

        <div className="mt-6 flex flex-wrap items-center gap-5 border-t border-white/15 pt-4">
          {project.liveUrl && (
            <a
              href={project.liveUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 bg-[#F4F3EF] px-4 py-2 font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-[#09090B] transition hover:bg-[#DFDDD6]"
            >
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" /> Live Demo
            </a>
          )}
          {project.githubUrl && (
            <a
              href={project.githubUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 border-b border-white/30 pb-0.5 font-mono text-[11px] uppercase tracking-[0.12em] text-[#F4F3EF] transition hover:border-[#F4F3EF]"
            >
              <Github className="h-3.5 w-3.5" aria-hidden="true" /> Source Code
            </a>
          )}
          <button
            type="button"
            onClick={onClose}
            className="ml-auto font-mono text-[11px] uppercase tracking-[0.12em] text-[#8E8E98] transition hover:text-[#F4F3EF]"
          >
            Return to Orbit
          </button>
        </div>
      </div>
    </div>
  );
}
