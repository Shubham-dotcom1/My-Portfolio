"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Plus,
  Trash2,
  Save,
  LogOut,
  Globe,
  Sparkles,
  Rocket,
  User,
  Mail,
  Check,
  Upload,
  LayoutDashboard,
  Pencil,
  Eye,
  EyeOff,
  ArrowUp,
  ArrowDown,
  X,
  Bell,
  BellOff,
  RefreshCw,
  ArrowUpRight,
  CheckCheck,
} from "lucide-react";
import {
  ContactMessageDTO,
  JourneyMilestoneDTO,
  ProjectDTO,
  SiteSettingsDTO,
  SkillNodeDTO,
} from "@/types/portfolio";
import { DETECTED_3D_SLOTS, PLANET_SLOTS } from "@/lib/cosmicConfig";

type Tab = "overview" | "projects" | "skills" | "journey" | "about" | "contact";
type InboxFilter = "all" | "unread" | "read";

const SKILL_CATEGORIES = [
  "AI & ML",
  "PYTHON",
  "C++",
  "JAVA",
  "WEB & 3D",
  "Computer Vision",
  "Geospatial AI",
  "Full-Stack",
  "Backend",
  "3D & Shaders",
];

const EMPTY_PROJECT = {
  id: "",
  title: "",
  summary: "",
  description: "",
  techStack: "",
  liveUrl: "",
  githubUrl: "",
  thumbnailUrl: "",
  planetSlot: "Planet_Slot_01",
  planetAccentColor: "#c8beb0",
  orbitRadius: 8,
  orbitSpeed: 0.3,
  displayOrder: 0,
  isPublished: true,
};

const EMPTY_SKILL = {
  id: "",
  name: "",
  category: "AI & ML",
  proficiency: "Advanced",
  notes: "",
  posX: 0,
  posY: 0,
  posZ: 0,
  connectedTo: "",
};

const EMPTY_MILESTONE = {
  id: "",
  period: "2026",
  title: "",
  organization: "",
  description: "",
  category: "Milestone",
  displayOrder: 1,
};

const INPUT_CLASS =
  "mt-1 w-full rounded-[2px] border border-[#26262E] bg-[#0B0B0E] px-3 py-2 text-[13px] text-[#F4F3EF] placeholder:text-[#55555F] outline-none transition focus:border-[#F4F3EF]";

const LABEL_CLASS = "block font-mono text-[10px] uppercase tracking-[0.18em] text-[#8E8E98]";

export default function AdminDashboardPage() {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("overview");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingThumb, setUploadingThumb] = useState(false);
  const [uploadingResume, setUploadingResume] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [inboxFilter, setInboxFilter] = useState<InboxFilter>("all");
  const [browserAlertsEnabled, setBrowserAlertsEnabled] = useState(false);

  const [projects, setProjects] = useState<ProjectDTO[]>([]);
  const [skills, setSkills] = useState<SkillNodeDTO[]>([]);
  const [journey, setJourney] = useState<JourneyMilestoneDTO[]>([]);
  const [messages, setMessages] = useState<ContactMessageDTO[]>([]);
  const [settings, setSettings] = useState<SiteSettingsDTO>({
    welcomeLetter: "Welcome",
    aboutHeadline: "",
    aboutBio: "",
    aboutFocus: "",
    resumeUrl: "",
    socialLinks: [],
  });

  const [projectForm, setProjectForm] = useState(EMPTY_PROJECT);
  const [skillForm, setSkillForm] = useState(EMPTY_SKILL);
  const [milestoneForm, setMilestoneForm] = useState(EMPTY_MILESTONE);
  const [newSocial, setNewSocial] = useState({ label: "", url: "" });

  const knownMessageIdsRef = useRef<Set<string> | null>(null);

  const flash = useCallback((text: string, ok = true) => {
    setStatusMsg({ ok, text });
    setTimeout(() => setStatusMsg(null), 4000);
  }, []);

  const parseError = useCallback(async (res: Response, fallback: string) => {
    if (res.status === 401) {
      router.push("/admin/login");
      return "Session expired. Redirecting to login...";
    }
    const err = await res.json().catch(() => ({}));
    return err?.error || fallback;
  }, [router]);

  const loadAll = useCallback(async () => {
    try {
      const [pRes, sRes, jRes, setRes, cRes] = await Promise.all([
        fetch("/api/projects", { cache: "no-store" }),
        fetch("/api/skills", { cache: "no-store" }),
        fetch("/api/journey", { cache: "no-store" }),
        fetch("/api/settings", { cache: "no-store" }),
        fetch("/api/contact", { cache: "no-store" }),
      ]);

      if (cRes.status === 401) {
        router.push("/admin/login");
        return;
      }

      if (!pRes.ok || !sRes.ok || !jRes.ok || !setRes.ok || !cRes.ok) {
        flash("Partial load error from backend APIs.", false);
        return;
      }

      const [pData, sData, jData, setData, cData] = await Promise.all([
        pRes.json(),
        sRes.json(),
        jRes.json(),
        setRes.json(),
        cRes.json(),
      ]);

      setProjects(Array.isArray(pData) ? pData : []);
      setSkills(Array.isArray(sData) ? sData : []);
      setJourney(Array.isArray(jData) ? jData : []);
      setSettings({
        welcomeLetter: setData?.welcomeLetter ?? "Welcome",
        aboutHeadline: setData?.aboutHeadline ?? "",
        aboutBio: setData?.aboutBio ?? "",
        aboutFocus: setData?.aboutFocus ?? "",
        resumeUrl: setData?.resumeUrl ?? "",
        socialLinks: Array.isArray(setData?.socialLinks) ? setData.socialLinks : [],
      });

      const nextMessages: ContactMessageDTO[] = Array.isArray(cData) ? cData : [];
      setMessages(nextMessages);
      knownMessageIdsRef.current = new Set(nextMessages.map((m) => m.id));
    } catch {
      flash("Unable to load Mission Control data.", false);
    } finally {
      setLoading(false);
    }
  }, [flash, router]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  // Restore saved browser notification preference if supported
  useEffect(() => {
    if (typeof window !== "undefined" && "Notification" in window) {
      if (window.Notification.permission === "granted" && localStorage.getItem("obs_admin_alerts") === "1") {
        setBrowserAlertsEnabled(true);
      }
    }
  }, []);

  // Poll First Contact inbox every 20s for live unread signals while dashboard is open
  useEffect(() => {
    const timer = setInterval(async () => {
      try {
        const res = await fetch("/api/contact", { cache: "no-store" });
        if (!res.ok) return;
        const fresh: ContactMessageDTO[] = await res.json();
        if (!Array.isArray(fresh)) return;

        if (knownMessageIdsRef.current) {
          const newSignals = fresh.filter((m) => !knownMessageIdsRef.current?.has(m.id));
          if (newSignals.length > 0) {
            flash(`New First Contact signal from ${newSignals[0].senderName}`);
            if (
              browserAlertsEnabled &&
              typeof window !== "undefined" &&
              "Notification" in window &&
              window.Notification.permission === "granted"
            ) {
              new window.Notification(`First Contact · ${newSignals[0].senderName}`, {
                body: newSignals[0].message.slice(0, 140),
              });
            }
          }
        }
        knownMessageIdsRef.current = new Set(fresh.map((m) => m.id));
        setMessages(fresh);
      } catch {
        // Silent background poll retry on next interval
      }
    }, 20000);

    return () => clearInterval(timer);
  }, [browserAlertsEnabled, flash]);

  async function toggleBrowserAlerts() {
    if (typeof window === "undefined" || !("Notification" in window)) {
      flash("Desktop notifications are unavailable in this browser.", false);
      return;
    }
    if (browserAlertsEnabled) {
      localStorage.setItem("obs_admin_alerts", "0");
      setBrowserAlertsEnabled(false);
      flash("Browser alerts paused.");
      return;
    }
    const perm =
      window.Notification.permission === "granted"
        ? "granted"
        : await window.Notification.requestPermission();
    if (perm === "granted") {
      localStorage.setItem("obs_admin_alerts", "1");
      setBrowserAlertsEnabled(true);
      flash("Browser alerts enabled for incoming First Contact signals.");
    } else {
      flash("Browser notification permission denied by browser settings.", false);
    }
  }

  async function uploadFile(file: File): Promise<string | null> {
    const fd = new FormData();
    fd.append("file", file);
    const res = await fetch("/api/upload", { method: "POST", body: fd });
    if (!res.ok) {
      flash(await parseError(res, "File upload failed."), false);
      return null;
    }
    const json = await res.json();
    return json.url || null;
  }

  // ---------------- PROJECTS ----------------
  async function handleSaveProject(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const isEditing = Boolean(projectForm.id);
      const endpoint = isEditing ? `/api/projects/${projectForm.id}` : "/api/projects";
      const method = isEditing ? "PUT" : "POST";

      const res = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(projectForm),
      });

      if (!res.ok) {
        flash(await parseError(res, "Could not save project. Ensure Planet Slot is unique."), false);
        return;
      }

      setProjectForm(EMPTY_PROJECT);
      flash(isEditing ? "Project planet updated." : "Project planet bound to star system.");
      await loadAll();
    } finally {
      setSaving(false);
    }
  }

  async function handleTogglePublish(proj: ProjectDTO) {
    const res = await fetch(`/api/projects/${proj.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isPublished: !proj.isPublished }),
    });
    if (!res.ok) {
      flash(await parseError(res, "Could not update publish status."), false);
      return;
    }
    flash(proj.isPublished ? "Moved project to Draft." : "Published project to 3D Star System.");
    await loadAll();
  }

  async function handleReorderProject(idx: number, dir: -1 | 1) {
    if (idx + dir < 0 || idx + dir >= projects.length) return;
    const reordered = [...projects];
    const [moved] = reordered.splice(idx, 1);
    reordered.splice(idx + dir, 0, moved);

    const results = await Promise.all(
      reordered.map((proj, orderIdx) =>
        fetch(`/api/projects/${proj.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ displayOrder: orderIdx + 1 }),
        })
      )
    );
    if (results.some((r) => !r.ok)) {
      flash("Could not reorder project slots.", false);
      return;
    }
    flash("Updated project orbital sequence.");
    await loadAll();
  }

  async function handleDeleteProject(id: string) {
    const res = await fetch(`/api/projects/${id}`, { method: "DELETE" });
    if (!res.ok) {
      flash(await parseError(res, "Failed to delete project."), false);
      return;
    }
    if (projectForm.id === id) setProjectForm(EMPTY_PROJECT);
    flash("Project deleted.");
    await loadAll();
  }

  // ---------------- SKILLS ----------------
  async function handleSaveSkill(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const isEditing = Boolean(skillForm.id);
      const endpoint = isEditing ? `/api/skills/${skillForm.id}` : "/api/skills";
      const method = isEditing ? "PUT" : "POST";

      const res = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(skillForm),
      });
      if (!res.ok) {
        flash(await parseError(res, "Could not save skill node."), false);
        return;
      }
      setSkillForm(EMPTY_SKILL);
      flash(isEditing ? "Skill star updated." : "Skill star added to constellation.");
      await loadAll();
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteSkill(id: string) {
    const res = await fetch(`/api/skills/${id}`, { method: "DELETE" });
    if (!res.ok) {
      flash(await parseError(res, "Failed to delete skill."), false);
      return;
    }
    if (skillForm.id === id) setSkillForm(EMPTY_SKILL);
    flash("Skill removed.");
    await loadAll();
  }

  // ---------------- JOURNEY ----------------
  async function handleSaveMilestone(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const isEditing = Boolean(milestoneForm.id);
      const endpoint = isEditing ? `/api/journey/${milestoneForm.id}` : "/api/journey";
      const method = isEditing ? "PUT" : "POST";

      const res = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(milestoneForm),
      });
      if (!res.ok) {
        flash(await parseError(res, "Could not save journey milestone."), false);
        return;
      }
      setMilestoneForm(EMPTY_MILESTONE);
      flash(isEditing ? "Milestone updated." : "Voyager milestone added.");
      await loadAll();
    } finally {
      setSaving(false);
    }
  }

  async function handleReorderMilestone(idx: number, dir: -1 | 1) {
    if (idx + dir < 0 || idx + dir >= journey.length) return;
    const reordered = [...journey];
    const [moved] = reordered.splice(idx, 1);
    reordered.splice(idx + dir, 0, moved);

    const results = await Promise.all(
      reordered.map((item, orderIdx) =>
        fetch(`/api/journey/${item.id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...item, displayOrder: orderIdx + 1 }),
        })
      )
    );
    if (results.some((r) => !r.ok)) {
      flash("Could not reorder timeline milestones.", false);
      return;
    }
    flash("Updated Voyager timeline sequence.");
    await loadAll();
  }

  async function handleDeleteMilestone(id: string) {
    const res = await fetch(`/api/journey/${id}`, { method: "DELETE" });
    if (!res.ok) {
      flash(await parseError(res, "Failed to delete milestone."), false);
      return;
    }
    if (milestoneForm.id === id) setMilestoneForm(EMPTY_MILESTONE);
    flash("Milestone removed.");
    await loadAll();
  }

  // ---------------- SETTINGS & SOCIALS ----------------
  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const nextSocials = [...settings.socialLinks];
      if (newSocial.label.trim() && newSocial.url.trim()) {
        nextSocials.push({ label: newSocial.label.trim(), url: newSocial.url.trim() });
        setNewSocial({ label: "", url: "" });
      }
      const payload: SiteSettingsDTO = { ...settings, socialLinks: nextSocials };
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        flash(await parseError(res, "Could not save observatory settings."), false);
        return;
      }
      setSettings(payload);
      flash("Observatory dispatch, About copy, Resume & Socials saved.");
    } finally {
      setSaving(false);
    }
  }

  function handleAddSocial() {
    if (!newSocial.label.trim() || !newSocial.url.trim()) {
      flash("Provide both a social label and URL.", false);
      return;
    }
    setSettings((prev) => ({
      ...prev,
      socialLinks: [...prev.socialLinks, { label: newSocial.label.trim(), url: newSocial.url.trim() }],
    }));
    setNewSocial({ label: "", url: "" });
  }

  function handleRemoveSocial(idx: number) {
    setSettings((prev) => ({
      ...prev,
      socialLinks: prev.socialLinks.filter((_, i) => i !== idx),
    }));
  }

  // ---------------- CONTACT INBOX ----------------
  async function handleToggleRead(msg: ContactMessageDTO) {
    const res = await fetch(`/api/contact/${msg.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isRead: !msg.isRead }),
    });
    if (!res.ok) {
      flash(await parseError(res, "Failed to update message state."), false);
      return;
    }
    await loadAll();
  }

  async function handleMarkAllRead() {
    const unread = messages.filter((m) => !m.isRead);
    if (unread.length === 0) return;
    const results = await Promise.all(
      unread.map((m) =>
        fetch(`/api/contact/${m.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ isRead: true }),
        })
      )
    );
    if (results.some((r) => !r.ok)) {
      flash("Some messages could not be marked read.", false);
      return;
    }
    flash("Marked all signals as read.");
    await loadAll();
  }

  async function handleDeleteMessage(id: string) {
    const res = await fetch(`/api/contact/${id}`, { method: "DELETE" });
    if (!res.ok) {
      flash(await parseError(res, "Failed to delete message."), false);
      return;
    }
    flash("Transmission deleted.");
    await loadAll();
  }

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/");
    router.refresh();
  }

  const publishedCount = projects.filter((p) => p.isPublished).length;
  const unreadCount = messages.filter((m) => !m.isRead).length;
  const filteredMessages = messages.filter((m) => {
    if (inboxFilter === "unread") return !m.isRead;
    if (inboxFilter === "read") return m.isRead;
    return true;
  });

  const slotOwners = new Map(projects.map((p) => [p.planetSlot, p]));

  return (
    <div className="min-h-screen bg-[#070709] text-[#F4F3EF]">
      {/* Editorial Top Bar */}
      <header className="sticky top-0 z-20 border-b border-white/12 bg-[#070709]/95 px-4 py-4 sm:px-8">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.26em] text-[#C8BEB0]">
              Mission Control · Editorial CMS
            </p>
            <h1 className="mt-1 font-serif text-2xl font-normal leading-none tracking-[-0.015em] text-[#F4F3EF] sm:text-3xl">
              Astral Observatory Admin
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-5">
            {statusMsg && (
              <span
                role="status"
                aria-live="polite"
                className={`border-b pb-0.5 font-mono text-[11px] tracking-wide ${
                  statusMsg.ok
                    ? "border-[#C8BEB0] text-[#F4F3EF]"
                    : "border-rose-400 text-rose-300"
                }`}
              >
                {statusMsg.text}
              </span>
            )}

            <button
              type="button"
              onClick={toggleBrowserAlerts}
              className={`flex items-center gap-1.5 border-b pb-0.5 font-mono text-[10px] uppercase tracking-[0.16em] transition ${
                browserAlertsEnabled
                  ? "border-[#F4F3EF] text-[#F4F3EF]"
                  : "border-transparent text-[#8E8E98] hover:border-white/40 hover:text-[#F4F3EF]"
              }`}
              title="Enable native browser desktop notifications for First Contact"
            >
              {browserAlertsEnabled ? (
                <Bell className="h-3.5 w-3.5 text-[#C8BEB0]" />
              ) : (
                <BellOff className="h-3.5 w-3.5" />
              )}
              <span className="hidden sm:inline">
                {browserAlertsEnabled ? "Alerts On" : "Alerts Off"}
              </span>
            </button>

            <Link
              href="/"
              className="flex items-center gap-1 border-b border-transparent pb-0.5 font-mono text-[10px] uppercase tracking-[0.16em] text-[#C8C8D0] transition hover:border-[#F4F3EF] hover:text-[#F4F3EF]"
            >
              <span>View 3D Site</span>
              <ArrowUpRight className="h-3 w-3" />
            </Link>

            <button
              type="button"
              onClick={handleLogout}
              className="flex items-center gap-1.5 border-b border-transparent pb-0.5 font-mono text-[10px] uppercase tracking-[0.16em] text-[#8E8E98] transition hover:border-rose-400 hover:text-rose-300"
            >
              <LogOut className="h-3.5 w-3.5" /> Logout
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-8">
        {/* Hairline Architectural Telemetry Row */}
        <section
          aria-label="Telemetry overview"
          className="mb-8 grid grid-cols-2 divide-y divide-white/10 border-y border-white/12 sm:grid-cols-4 sm:divide-x sm:divide-y-0"
        >
          <button
            type="button"
            onClick={() => setTab("projects")}
            className="px-4 py-4 text-left transition hover:bg-white/[0.02]"
          >
            <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#8E8E98]">
              Published Worlds
            </p>
            <p className="mt-1.5 font-serif text-3xl font-normal tabular-nums text-[#F4F3EF]">
              {publishedCount}{" "}
              <span className="font-mono text-xs text-[#7E7E88]">/ {projects.length}</span>
            </p>
          </button>

          <button
            type="button"
            onClick={() => setTab("overview")}
            className="px-4 py-4 text-left transition hover:bg-white/[0.02]"
          >
            <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#8E8E98]">
              Mapped Planet Slots
            </p>
            <p className="mt-1.5 font-serif text-3xl font-normal tabular-nums text-[#C8BEB0]">
              {projects.length}{" "}
              <span className="font-mono text-xs text-[#7E7E88]">/ 10</span>
            </p>
          </button>

          <button
            type="button"
            onClick={() => setTab("skills")}
            className="px-4 py-4 text-left transition hover:bg-white/[0.02]"
          >
            <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#8E8E98]">
              Skills · Journey
            </p>
            <p className="mt-1.5 font-serif text-3xl font-normal tabular-nums text-[#F4F3EF]">
              {skills.length}{" "}
              <span className="font-mono text-xs text-[#7E7E88]">· {journey.length}</span>
            </p>
          </button>

          <button
            type="button"
            onClick={() => setTab("contact")}
            className="px-4 py-4 text-left transition hover:bg-white/[0.02]"
          >
            <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#8E8E98]">
              Unread Signals
            </p>
            <p className="mt-1.5 font-serif text-3xl font-normal tabular-nums text-[#F4F3EF]">
              {unreadCount}
            </p>
          </button>
        </section>

        {/* Architectural Hairline Navigation Tabs */}
        <nav
          aria-label="Admin sections"
          className="mb-8 flex flex-wrap gap-x-6 gap-y-2 border-b border-white/12"
        >
          {[
            { id: "overview", label: "Overview & 3D Slots", icon: LayoutDashboard },
            { id: "projects", label: "Project Universe", icon: Globe },
            { id: "skills", label: "Skill Constellation", icon: Sparkles },
            { id: "journey", label: "Voyager Journey", icon: Rocket },
            { id: "about", label: "About, Welcome & Socials", icon: User },
            { id: "contact", label: `First Contact (${unreadCount})`, icon: Mail },
          ].map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id as Tab)}
                className={`-mb-[1px] flex items-center gap-2 border-b-2 pb-3 font-mono text-[11px] uppercase tracking-[0.14em] transition ${
                  active
                    ? "border-[#F4F3EF] text-[#F4F3EF]"
                    : "border-transparent text-[#8E8E98] hover:text-[#D8D6D0]"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </nav>

        {loading ? (
          <div className="py-16 text-center font-mono text-xs uppercase tracking-[0.22em] text-[#8E8E98]">
            Synchronizing Observatory Records...
          </div>
        ) : (
          <>
            {/* 0. OVERVIEW & 3D MESH SLOT INSPECTOR */}
            {tab === "overview" && (
              <div className="space-y-6">
                <div className="border-t border-white/15 pt-5">
                  <div className="flex flex-wrap items-end justify-between gap-3">
                    <div>
                      <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#C8BEB0]">
                        Mesh Architecture
                      </p>
                      <h2 className="mt-1 font-serif text-2xl font-normal text-[#F4F3EF]">
                        3D Model Anchor &amp; Mesh Slot Inspector
                      </h2>
                      <p className="mt-1 text-xs text-[#9A9AA3]">
                        Detected slots inside{" "}
                        <code className="font-mono text-[#D4CEC2]">public/models/</code> bound
                        dynamically to SQLite records.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setTab("projects")}
                      className="border-b border-[#F4F3EF]/60 pb-0.5 font-mono text-[11px] uppercase tracking-[0.16em] text-[#F4F3EF] transition hover:border-[#F4F3EF] hover:text-[#C8BEB0]"
                    >
                      Manage Planet Slots &rarr;
                    </button>
                  </div>

                  <div className="mt-6 overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-white/15 font-mono text-[10px] uppercase tracking-[0.18em] text-[#8E8E98]">
                          <th className="py-3 pr-4 font-normal">Slot / Anchor</th>
                          <th className="py-3 pr-4 font-normal">Source GLB</th>
                          <th className="py-3 pr-4 font-normal">Detected 3D Meshes</th>
                          <th className="py-3 pr-4 font-normal">DB Binding</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/10">
                        {DETECTED_3D_SLOTS.map((slot) => {
                          const boundProject = slotOwners.get(slot.slotId);
                          return (
                            <tr key={slot.slotId} className="align-top">
                              <td className="py-3.5 pr-4 font-mono text-[11px] font-medium text-[#F4F3EF]">
                                {slot.slotId}
                              </td>
                              <td className="py-3.5 pr-4 font-mono text-[11px] text-[#C8BEB0]">
                                {slot.modelFile}
                              </td>
                              <td className="py-3.5 pr-4 text-[#B4B4BE]">
                                <div className="font-mono text-[11px] text-[#E6E4DF]">
                                  {slot.meshNames.join(", ")}
                                </div>
                                <div className="mt-1 text-[11px] text-[#8E8E98]">{slot.role}</div>
                              </td>
                              <td className="py-3.5 pr-4">
                                {boundProject ? (
                                  <span className="inline-flex items-center gap-2 font-sans text-xs text-[#F4F3EF]">
                                    <span
                                      className="h-2 w-2 rounded-full"
                                      style={{ backgroundColor: boundProject.planetAccentColor }}
                                    />
                                    {boundProject.title}
                                  </span>
                                ) : (
                                  <span className="font-mono text-[11px] text-[#6E6E78]">
                                    System Anchor
                                  </span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* 1. PROJECT UNIVERSE MANAGER */}
            {tab === "projects" && (
              <div className="grid gap-10 lg:grid-cols-[1fr_1.15fr]">
                <form
                  onSubmit={handleSaveProject}
                  className="space-y-4 border-t border-white/15 pt-5"
                >
                  <div className="flex items-center justify-between border-b border-white/10 pb-3">
                    <div>
                      <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#C8BEB0]">
                        Planet Dossier
                      </p>
                      <h2 className="mt-1 font-serif text-2xl font-normal text-[#F4F3EF]">
                        {projectForm.id ? "Edit Project Planet" : "Bind Project to 3D Slot"}
                      </h2>
                    </div>
                    {projectForm.id && (
                      <button
                        type="button"
                        onClick={() => setProjectForm(EMPTY_PROJECT)}
                        className="inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-[0.14em] text-[#8E8E98] hover:text-[#F4F3EF]"
                      >
                        <X className="h-3.5 w-3.5" /> Cancel
                      </button>
                    )}
                  </div>

                  <div>
                    <label htmlFor="proj-title" className={LABEL_CLASS}>
                      Project Title
                    </label>
                    <input
                      id="proj-title"
                      required
                      placeholder="OceanEmbed"
                      value={projectForm.title}
                      onChange={(e) => setProjectForm({ ...projectForm, title: e.target.value })}
                      className={INPUT_CLASS}
                    />
                  </div>

                  <div>
                    <label htmlFor="proj-summary" className={LABEL_CLASS}>
                      One-line Summary
                    </label>
                    <input
                      id="proj-summary"
                      required
                      placeholder="Deep-learning reconstruction of subsurface temperatures."
                      value={projectForm.summary}
                      onChange={(e) => setProjectForm({ ...projectForm, summary: e.target.value })}
                      className={INPUT_CLASS}
                    />
                  </div>

                  <div>
                    <label htmlFor="proj-desc" className={LABEL_CLASS}>
                      Full Case Study (Markdown)
                    </label>
                    <textarea
                      id="proj-desc"
                      rows={4}
                      placeholder="Describe architecture, datasets, metrics, and outcomes..."
                      value={projectForm.description}
                      onChange={(e) =>
                        setProjectForm({ ...projectForm, description: e.target.value })
                      }
                      className={INPUT_CLASS}
                    />
                  </div>

                  <div>
                    <label htmlFor="proj-tech" className={LABEL_CLASS}>
                      Tech Stack (Comma-Separated)
                    </label>
                    <input
                      id="proj-tech"
                      placeholder="PyTorch, Next.js, Three.js"
                      value={projectForm.techStack}
                      onChange={(e) => setProjectForm({ ...projectForm, techStack: e.target.value })}
                      className={INPUT_CLASS}
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="proj-live" className={LABEL_CLASS}>
                        Live URL
                      </label>
                      <input
                        id="proj-live"
                        placeholder="https://..."
                        value={projectForm.liveUrl}
                        onChange={(e) => setProjectForm({ ...projectForm, liveUrl: e.target.value })}
                        className={INPUT_CLASS}
                      />
                    </div>
                    <div>
                      <label htmlFor="proj-git" className={LABEL_CLASS}>
                        GitHub URL
                      </label>
                      <input
                        id="proj-git"
                        placeholder="https://github.com/..."
                        value={projectForm.githubUrl}
                        onChange={(e) =>
                          setProjectForm({ ...projectForm, githubUrl: e.target.value })
                        }
                        className={INPUT_CLASS}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    <div className="sm:col-span-2">
                      <label htmlFor="proj-slot" className={LABEL_CLASS}>
                        3D Planet Slot
                      </label>
                      <select
                        id="proj-slot"
                        value={projectForm.planetSlot}
                        onChange={(e) =>
                          setProjectForm({ ...projectForm, planetSlot: e.target.value })
                        }
                        className={INPUT_CLASS}
                      >
                        {PLANET_SLOTS.map((slot) => {
                          const takenBy = slotOwners.get(slot);
                          const disabled = Boolean(takenBy && takenBy.id !== projectForm.id);
                          return (
                            <option key={slot} value={slot} disabled={disabled}>
                              {slot} {disabled ? `(${takenBy?.title})` : ""}
                            </option>
                          );
                        })}
                      </select>
                    </div>
                    <div>
                      <label htmlFor="proj-radius" className={LABEL_CLASS}>
                        Orbit Radius
                      </label>
                      <input
                        id="proj-radius"
                        type="number"
                        step="0.5"
                        value={projectForm.orbitRadius}
                        onChange={(e) =>
                          setProjectForm({ ...projectForm, orbitRadius: Number(e.target.value) })
                        }
                        className={INPUT_CLASS}
                      />
                    </div>
                    <div>
                      <label htmlFor="proj-speed" className={LABEL_CLASS}>
                        Orbit Speed
                      </label>
                      <input
                        id="proj-speed"
                        type="number"
                        step="0.05"
                        value={projectForm.orbitSpeed}
                        onChange={(e) =>
                          setProjectForm({ ...projectForm, orbitSpeed: Number(e.target.value) })
                        }
                        className={INPUT_CLASS}
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-4 pt-1">
                    <div className="flex items-center gap-2.5">
                      <label htmlFor="proj-color" className={LABEL_CLASS}>
                        Accent Color
                      </label>
                      <input
                        id="proj-color"
                        type="color"
                        aria-label="Planet accent color"
                        value={projectForm.planetAccentColor}
                        onChange={(e) =>
                          setProjectForm({ ...projectForm, planetAccentColor: e.target.value })
                        }
                        className="h-8 w-12 cursor-pointer border border-[#26262E] bg-[#0B0B0E] p-0.5"
                      />
                    </div>

                    <label className="ml-auto flex cursor-pointer items-center gap-2 font-mono text-[11px] text-[#C8C8D0]">
                      <input
                        type="checkbox"
                        checked={projectForm.isPublished}
                        onChange={(e) =>
                          setProjectForm({ ...projectForm, isPublished: e.target.checked })
                        }
                        className="h-3.5 w-3.5 accent-[#F4F3EF]"
                      />
                      Published in 3D Star System
                    </label>
                  </div>

                  <div className="border-y border-white/12 py-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="flex cursor-pointer items-center gap-2 font-mono text-[11px] text-[#D8D6D0] hover:text-[#F4F3EF]">
                        <Upload className="h-3.5 w-3.5 text-[#C8BEB0]" />
                        <span>
                          {uploadingThumb
                            ? "Uploading thumbnail..."
                            : projectForm.thumbnailUrl
                              ? `Thumbnail: ${projectForm.thumbnailUrl}`
                              : "Upload Cover Thumbnail (optional)"}
                        </span>
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={async (e) => {
                            const f = e.target.files?.[0];
                            if (!f) return;
                            setUploadingThumb(true);
                            try {
                              const url = await uploadFile(f);
                              if (url) {
                                setProjectForm((prev) => ({ ...prev, thumbnailUrl: url }));
                                flash("Project thumbnail uploaded.");
                              }
                            } finally {
                              setUploadingThumb(false);
                            }
                          }}
                        />
                      </label>
                      {projectForm.thumbnailUrl && (
                        <button
                          type="button"
                          onClick={() => setProjectForm({ ...projectForm, thumbnailUrl: "" })}
                          className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#8E8E98] hover:text-rose-400"
                        >
                          Clear
                        </button>
                      )}
                    </div>
                  </div>

                  <button
                    disabled={saving || uploadingThumb}
                    className="flex w-full items-center justify-center gap-2 bg-[#F4F3EF] px-4 py-3 font-mono text-[11px] font-medium uppercase tracking-[0.16em] text-[#09090B] transition hover:bg-[#DFDDD6] disabled:opacity-50"
                  >
                    {projectForm.id ? <Save className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
                    <span>
                      {saving
                        ? "Saving..."
                        : projectForm.id
                          ? "Update Project Planet"
                          : "Save Project Planet"}
                    </span>
                  </button>
                </form>

                {/* Project List */}
                <div className="space-y-4 border-t border-white/15 pt-5">
                  <div className="border-b border-white/10 pb-3">
                    <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#8E8E98]">
                      Active Orbit Registry ({projects.length})
                    </p>
                    <h3 className="mt-1 font-serif text-2xl font-normal text-[#F4F3EF]">
                      Mapped Project Planets
                    </h3>
                  </div>

                  <div className="divide-y divide-white/10">
                    {projects.map((p, idx) => (
                      <div key={p.id} className="flex items-start justify-between gap-4 py-4">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2.5 font-mono text-[10px] uppercase tracking-[0.16em]">
                            <span
                              className="h-2 w-2 rounded-full"
                              style={{ backgroundColor: p.planetAccentColor }}
                            />
                            <span className="text-[#C8BEB0]">{p.planetSlot}</span>
                            <span className="text-[#52525E]">·</span>
                            <span className={p.isPublished ? "text-[#F4F3EF]" : "text-[#7E7E88]"}>
                              {p.isPublished ? "Published" : "Draft"}
                            </span>
                          </div>
                          <h4 className="mt-1.5 font-serif text-xl font-normal text-[#F4F3EF]">
                            {p.title}
                          </h4>
                          <p className="mt-1 text-xs leading-relaxed text-[#9A9AA3]">{p.summary}</p>
                        </div>

                        <div className="flex shrink-0 items-center gap-1.5 pt-1">
                          <button
                            type="button"
                            onClick={() => handleReorderProject(idx, -1)}
                            disabled={idx === 0}
                            className="p-1.5 text-[#8E8E98] transition hover:text-[#F4F3EF] disabled:opacity-25"
                            title="Move up"
                            aria-label={`Move ${p.title} up`}
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleReorderProject(idx, 1)}
                            disabled={idx === projects.length - 1}
                            className="p-1.5 text-[#8E8E98] transition hover:text-[#F4F3EF] disabled:opacity-25"
                            title="Move down"
                            aria-label={`Move ${p.title} down`}
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleTogglePublish(p)}
                            className="p-1.5 text-[#8E8E98] transition hover:text-[#F4F3EF]"
                            title={p.isPublished ? "Move to Draft" : "Publish"}
                            aria-label={p.isPublished ? `Unpublish ${p.title}` : `Publish ${p.title}`}
                          >
                            {p.isPublished ? (
                              <Eye className="h-4 w-4" />
                            ) : (
                              <EyeOff className="h-4 w-4" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setProjectForm({
                                id: p.id,
                                title: p.title,
                                summary: p.summary,
                                description: p.description,
                                techStack: p.techStack,
                                liveUrl: p.liveUrl,
                                githubUrl: p.githubUrl,
                                thumbnailUrl: p.thumbnailUrl,
                                planetSlot: p.planetSlot,
                                planetAccentColor: p.planetAccentColor,
                                orbitRadius: p.orbitRadius,
                                orbitSpeed: p.orbitSpeed,
                                displayOrder: p.displayOrder,
                                isPublished: p.isPublished,
                              })
                            }
                            className="p-1.5 text-[#8E8E98] transition hover:text-[#F4F3EF]"
                            title="Edit project"
                            aria-label={`Edit ${p.title}`}
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteProject(p.id)}
                            className="p-1.5 text-[#8E8E98] transition hover:text-rose-400"
                            title="Delete project"
                            aria-label={`Delete ${p.title}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* 2. SKILL CONSTELLATION EDITOR */}
            {tab === "skills" && (
              <div className="grid gap-10 lg:grid-cols-[1fr_1.15fr]">
                <form
                  onSubmit={handleSaveSkill}
                  className="space-y-4 border-t border-white/15 pt-5"
                >
                  <div className="flex items-center justify-between border-b border-white/10 pb-3">
                    <div>
                      <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#C8BEB0]">
                        Deep Space Network
                      </p>
                      <h2 className="mt-1 font-serif text-2xl font-normal text-[#F4F3EF]">
                        {skillForm.id ? "Edit Skill Star Node" : "Add Constellation Star"}
                      </h2>
                    </div>
                    {skillForm.id && (
                      <button
                        type="button"
                        onClick={() => setSkillForm(EMPTY_SKILL)}
                        className="inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-[0.14em] text-[#8E8E98] hover:text-[#F4F3EF]"
                      >
                        <X className="h-3.5 w-3.5" /> Cancel
                      </button>
                    )}
                  </div>

                  <div>
                    <label htmlFor="skill-name" className={LABEL_CLASS}>
                      Skill Name
                    </label>
                    <input
                      id="skill-name"
                      required
                      placeholder="PyTorch"
                      value={skillForm.name}
                      onChange={(e) => setSkillForm({ ...skillForm, name: e.target.value })}
                      className={INPUT_CLASS}
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="skill-category" className={LABEL_CLASS}>
                        Cluster Category
                      </label>
                      <input
                        id="skill-category"
                        list="skill-category-list"
                        placeholder="AI & ML"
                        value={skillForm.category}
                        onChange={(e) => setSkillForm({ ...skillForm, category: e.target.value })}
                        className={INPUT_CLASS}
                      />
                      <datalist id="skill-category-list">
                        {SKILL_CATEGORIES.map((c) => (
                          <option key={c} value={c} />
                        ))}
                      </datalist>
                    </div>
                    <div>
                      <label htmlFor="skill-prof" className={LABEL_CLASS}>
                        Proficiency
                      </label>
                      <input
                        id="skill-prof"
                        placeholder="Expert / Advanced"
                        value={skillForm.proficiency}
                        onChange={(e) =>
                          setSkillForm({ ...skillForm, proficiency: e.target.value })
                        }
                        className={INPUT_CLASS}
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="skill-notes" className={LABEL_CLASS}>
                      Hover Specimen Notes
                    </label>
                    <input
                      id="skill-notes"
                      placeholder="Deep learning architectures and computer vision pipelines"
                      value={skillForm.notes}
                      onChange={(e) => setSkillForm({ ...skillForm, notes: e.target.value })}
                      className={INPUT_CLASS}
                    />
                  </div>

                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <label htmlFor="skill-x" className={LABEL_CLASS}>
                        Coord X (-8..8)
                      </label>
                      <input
                        id="skill-x"
                        type="number"
                        step="0.5"
                        value={skillForm.posX}
                        onChange={(e) =>
                          setSkillForm({ ...skillForm, posX: Number(e.target.value) })
                        }
                        className={INPUT_CLASS}
                      />
                    </div>
                    <div>
                      <label htmlFor="skill-y" className={LABEL_CLASS}>
                        Coord Y (-4..4)
                      </label>
                      <input
                        id="skill-y"
                        type="number"
                        step="0.5"
                        value={skillForm.posY}
                        onChange={(e) =>
                          setSkillForm({ ...skillForm, posY: Number(e.target.value) })
                        }
                        className={INPUT_CLASS}
                      />
                    </div>
                    <div>
                      <label htmlFor="skill-z" className={LABEL_CLASS}>
                        Coord Z (-2..2)
                      </label>
                      <input
                        id="skill-z"
                        type="number"
                        step="0.5"
                        value={skillForm.posZ}
                        onChange={(e) =>
                          setSkillForm({ ...skillForm, posZ: Number(e.target.value) })
                        }
                        className={INPUT_CLASS}
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="skill-conn" className={LABEL_CLASS}>
                      Connected Nodes (Comma-Separated)
                    </label>
                    <input
                      id="skill-conn"
                      placeholder="Python,React"
                      value={skillForm.connectedTo}
                      onChange={(e) => setSkillForm({ ...skillForm, connectedTo: e.target.value })}
                      className={INPUT_CLASS}
                    />
                  </div>

                  <button
                    disabled={saving}
                    className="flex w-full items-center justify-center gap-2 bg-[#F4F3EF] px-4 py-3 font-mono text-[11px] font-medium uppercase tracking-[0.16em] text-[#09090B] transition hover:bg-[#DFDDD6] disabled:opacity-50"
                  >
                    {skillForm.id ? <Save className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
                    <span>
                      {saving ? "Saving..." : skillForm.id ? "Update Star Node" : "Add Star Node"}
                    </span>
                  </button>
                </form>

                {/* Skill List */}
                <div className="space-y-4 border-t border-white/15 pt-5">
                  <div className="border-b border-white/10 pb-3">
                    <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#8E8E98]">
                      Constellation Ledger ({skills.length})
                    </p>
                    <h3 className="mt-1 font-serif text-2xl font-normal text-[#F4F3EF]">
                      Cataloged Skill Stars
                    </h3>
                  </div>

                  <div className="divide-y divide-white/10">
                    {skills.map((s) => (
                      <div key={s.id} className="flex items-center justify-between gap-3 py-3.5">
                        <div>
                          <div className="flex flex-wrap items-center gap-2.5">
                            <span className="font-sans text-sm font-medium text-[#F4F3EF]">
                              {s.name}
                            </span>
                            <span className="text-[#52525E]">|</span>
                            <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#C8BEB0]">
                              {s.proficiency}
                            </span>
                          </div>
                          <div className="mt-1 font-mono text-[11px] text-[#8E8E98]">
                            {s.category} · ({s.posX}, {s.posY}, {s.posZ}) · Links:{" "}
                            {s.connectedTo || "None"}
                          </div>
                        </div>
                        <div className="flex shrink-0 gap-1.5">
                          <button
                            type="button"
                            onClick={() => setSkillForm(s)}
                            className="p-1.5 text-[#8E8E98] transition hover:text-[#F4F3EF]"
                            aria-label={`Edit ${s.name}`}
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteSkill(s.id)}
                            className="p-1.5 text-[#8E8E98] transition hover:text-rose-400"
                            aria-label={`Delete ${s.name}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* 3. VOYAGER JOURNEY MANAGER */}
            {tab === "journey" && (
              <div className="grid gap-10 lg:grid-cols-[1fr_1.15fr]">
                <form
                  onSubmit={handleSaveMilestone}
                  className="space-y-4 border-t border-white/15 pt-5"
                >
                  <div className="flex items-center justify-between border-b border-white/10 pb-3">
                    <div>
                      <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#C8BEB0]">
                        Voyager 1 Log
                      </p>
                      <h2 className="mt-1 font-serif text-2xl font-normal text-[#F4F3EF]">
                        {milestoneForm.id ? "Edit Journey Milestone" : "Add Journey Milestone"}
                      </h2>
                    </div>
                    {milestoneForm.id && (
                      <button
                        type="button"
                        onClick={() => setMilestoneForm(EMPTY_MILESTONE)}
                        className="inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-[0.14em] text-[#8E8E98] hover:text-[#F4F3EF]"
                      >
                        <X className="h-3.5 w-3.5" /> Cancel
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="ms-period" className={LABEL_CLASS}>
                        Period / Year
                      </label>
                      <input
                        id="ms-period"
                        required
                        placeholder="2025 – 2026"
                        value={milestoneForm.period}
                        onChange={(e) =>
                          setMilestoneForm({ ...milestoneForm, period: e.target.value })
                        }
                        className={INPUT_CLASS}
                      />
                    </div>
                    <div>
                      <label htmlFor="ms-category" className={LABEL_CLASS}>
                        Category
                      </label>
                      <input
                        id="ms-category"
                        placeholder="Research / Startup"
                        value={milestoneForm.category}
                        onChange={(e) =>
                          setMilestoneForm({ ...milestoneForm, category: e.target.value })
                        }
                        className={INPUT_CLASS}
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="ms-title" className={LABEL_CLASS}>
                      Role / Milestone Title
                    </label>
                    <input
                      id="ms-title"
                      required
                      placeholder="Co-Founder — AthenaOS"
                      value={milestoneForm.title}
                      onChange={(e) =>
                        setMilestoneForm({ ...milestoneForm, title: e.target.value })
                      }
                      className={INPUT_CLASS}
                    />
                  </div>

                  <div>
                    <label htmlFor="ms-org" className={LABEL_CLASS}>
                      Organization / Summit
                    </label>
                    <input
                      id="ms-org"
                      placeholder="AI Impact Summit 2026"
                      value={milestoneForm.organization}
                      onChange={(e) =>
                        setMilestoneForm({ ...milestoneForm, organization: e.target.value })
                      }
                      className={INPUT_CLASS}
                    />
                  </div>

                  <div>
                    <label htmlFor="ms-desc" className={LABEL_CLASS}>
                      Impact Description
                    </label>
                    <textarea
                      id="ms-desc"
                      rows={3}
                      placeholder="Summarize what you engineered or achieved..."
                      value={milestoneForm.description}
                      onChange={(e) =>
                        setMilestoneForm({ ...milestoneForm, description: e.target.value })
                      }
                      className={INPUT_CLASS}
                    />
                  </div>

                  <button
                    disabled={saving}
                    className="flex w-full items-center justify-center gap-2 bg-[#F4F3EF] px-4 py-3 font-mono text-[11px] font-medium uppercase tracking-[0.16em] text-[#09090B] transition hover:bg-[#DFDDD6] disabled:opacity-50"
                  >
                    {milestoneForm.id ? (
                      <Save className="h-3.5 w-3.5" />
                    ) : (
                      <Plus className="h-3.5 w-3.5" />
                    )}
                    <span>
                      {saving
                        ? "Saving..."
                        : milestoneForm.id
                          ? "Update Milestone"
                          : "Add Milestone"}
                    </span>
                  </button>
                </form>

                <div className="space-y-4 border-t border-white/15 pt-5">
                  <div className="border-b border-white/10 pb-3">
                    <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#8E8E98]">
                      Chronology ({journey.length})
                    </p>
                    <h3 className="mt-1 font-serif text-2xl font-normal text-[#F4F3EF]">
                      Timeline Entries
                    </h3>
                  </div>

                  <div className="divide-y divide-white/10">
                    {journey.map((j, idx) => (
                      <div key={j.id} className="flex items-start justify-between gap-4 py-4">
                        <div>
                          <div className="flex flex-wrap items-center gap-2.5 font-mono text-[11px] text-[#9A9AA3]">
                            <span className="tabular-nums">{j.period}</span>
                            <span className="text-[#52525E]">·</span>
                            <span className="text-[10px] uppercase tracking-[0.16em] text-[#8E8E98]">
                              {j.category}
                            </span>
                          </div>
                          <h4 className="mt-1 font-sans text-[15px] font-medium text-[#F4F3EF]">
                            {j.title}
                          </h4>
                          <p className="mt-0.5 font-serif italic text-[16px] text-[#C8BEB0]">
                            {j.organization}
                          </p>
                          <p className="mt-1 text-xs leading-relaxed text-[#9A9AA3]">
                            {j.description}
                          </p>
                        </div>

                        <div className="flex shrink-0 gap-1.5 pt-1">
                          <button
                            type="button"
                            onClick={() => handleReorderMilestone(idx, -1)}
                            disabled={idx === 0}
                            className="p-1.5 text-[#8E8E98] transition hover:text-[#F4F3EF] disabled:opacity-25"
                            aria-label={`Move ${j.title} up`}
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleReorderMilestone(idx, 1)}
                            disabled={idx === journey.length - 1}
                            className="p-1.5 text-[#8E8E98] transition hover:text-[#F4F3EF] disabled:opacity-25"
                            aria-label={`Move ${j.title} down`}
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setMilestoneForm(j)}
                            className="p-1.5 text-[#8E8E98] transition hover:text-[#F4F3EF]"
                            aria-label={`Edit ${j.title}`}
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteMilestone(j.id)}
                            className="p-1.5 text-[#8E8E98] transition hover:text-rose-400"
                            aria-label={`Delete ${j.title}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* 4. WELCOME LETTER, DAWN ABOUT, RESUME & SOCIAL LINKS */}
            {tab === "about" && (
              <form
                onSubmit={handleSaveSettings}
                className="max-w-3xl space-y-6 border-t border-white/15 pt-6"
              >
                <div className="border-b border-white/10 pb-3">
                  <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#C8BEB0]">
                    Observatory &amp; Dawn Spacecraft
                  </p>
                  <h2 className="mt-1 font-serif text-2xl font-normal text-[#F4F3EF]">
                    About, Welcome Dispatch &amp; Socials
                  </h2>
                </div>

                <div>
                  <label htmlFor="set-welcome" className={LABEL_CLASS}>
                    Postbox Welcome Dispatch (Observatory Gate)
                  </label>
                  <input
                    id="set-welcome"
                    value={settings.welcomeLetter}
                    onChange={(e) =>
                      setSettings({ ...settings, welcomeLetter: e.target.value })
                    }
                    className={INPUT_CLASS}
                  />
                </div>

                <div>
                  <label htmlFor="set-headline" className={LABEL_CLASS}>
                    Dawn Spacecraft Headline
                  </label>
                  <input
                    id="set-headline"
                    value={settings.aboutHeadline}
                    onChange={(e) =>
                      setSettings({ ...settings, aboutHeadline: e.target.value })
                    }
                    className={INPUT_CLASS}
                  />
                </div>

                <div>
                  <label htmlFor="set-bio" className={LABEL_CLASS}>
                    Bio (Markdown Supported)
                  </label>
                  <textarea
                    id="set-bio"
                    rows={4}
                    value={settings.aboutBio}
                    onChange={(e) => setSettings({ ...settings, aboutBio: e.target.value })}
                    className={INPUT_CLASS}
                  />
                </div>

                <div>
                  <label htmlFor="set-focus" className={LABEL_CLASS}>
                    Focus Line
                  </label>
                  <input
                    id="set-focus"
                    value={settings.aboutFocus}
                    onChange={(e) => setSettings({ ...settings, aboutFocus: e.target.value })}
                    className={INPUT_CLASS}
                  />
                </div>

                <div className="border-y border-white/12 py-4">
                  <span className={LABEL_CLASS}>Resume PDF</span>
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
                    <label className="flex cursor-pointer items-center gap-2 font-mono text-xs text-[#D8D6D0] hover:text-[#F4F3EF]">
                      <Upload className="h-4 w-4 text-[#C8BEB0]" />
                      <span>
                        {uploadingResume
                          ? "Uploading PDF..."
                          : settings.resumeUrl
                            ? `Active: ${settings.resumeUrl}`
                            : "Upload Resume PDF"}
                      </span>
                      <input
                        type="file"
                        accept="application/pdf"
                        className="hidden"
                        onChange={async (e) => {
                          const f = e.target.files?.[0];
                          if (!f) return;
                          setUploadingResume(true);
                          try {
                            const url = await uploadFile(f);
                            if (url) {
                              setSettings((prev) => ({ ...prev, resumeUrl: url }));
                              flash("Resume uploaded. Click Save All Settings to publish.");
                            }
                          } finally {
                            setUploadingResume(false);
                          }
                        }}
                      />
                    </label>
                    {settings.resumeUrl && (
                      <div className="flex items-center gap-4">
                        <a
                          href={settings.resumeUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#C8BEB0] hover:text-[#F4F3EF]"
                        >
                          Preview PDF &rarr;
                        </a>
                        <button
                          type="button"
                          onClick={() => setSettings({ ...settings, resumeUrl: "" })}
                          className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#8E8E98] hover:text-rose-400"
                        >
                          Clear
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {/* Social Links Editor */}
                <div className="space-y-3 pt-1">
                  <p className={LABEL_CLASS}>Earth Orbit Social Links</p>
                  <div className="divide-y divide-white/10">
                    {settings.socialLinks.map((link, idx) => (
                      <div
                        key={`${link.label}-${idx}`}
                        className="flex items-center gap-4 py-2.5 text-xs"
                      >
                        <span className="font-medium text-[#F4F3EF]">{link.label}</span>
                        <span className="truncate font-mono text-[11px] text-[#8E8E98]">
                          {link.url}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleRemoveSocial(idx)}
                          className="ml-auto text-[#8E8E98] transition hover:text-rose-400"
                          aria-label={`Remove ${link.label}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                  <div className="grid grid-cols-1 gap-3 pt-2 sm:grid-cols-[1fr_2fr_auto]">
                    <input
                      placeholder="Label (e.g. GitHub)"
                      value={newSocial.label}
                      onChange={(e) => setNewSocial({ ...newSocial, label: e.target.value })}
                      className="rounded-[2px] border border-[#26262E] bg-[#0B0B0E] px-3 py-2 text-xs text-[#F4F3EF] outline-none focus:border-[#F4F3EF]"
                    />
                    <input
                      placeholder="https://..."
                      value={newSocial.url}
                      onChange={(e) => setNewSocial({ ...newSocial, url: e.target.value })}
                      className="rounded-[2px] border border-[#26262E] bg-[#0B0B0E] px-3 py-2 text-xs text-[#F4F3EF] outline-none focus:border-[#F4F3EF]"
                    />
                    <button
                      type="button"
                      onClick={handleAddSocial}
                      className="border border-[#3A3A44] px-4 py-2 font-mono text-[10px] uppercase tracking-[0.14em] text-[#F4F3EF] transition hover:border-[#F4F3EF]"
                    >
                      Add Link
                    </button>
                  </div>
                </div>

                <button
                  disabled={saving || uploadingResume}
                  className="inline-flex items-center gap-2 bg-[#F4F3EF] px-6 py-3 font-mono text-[11px] font-medium uppercase tracking-[0.16em] text-[#09090B] transition hover:bg-[#DFDDD6] disabled:opacity-50"
                >
                  <Save className="h-3.5 w-3.5" />
                  <span>{saving ? "Saving..." : "Save All Settings"}</span>
                </button>
              </form>
            )}

            {/* 5. FIRST CONTACT INBOX */}
            {tab === "contact" && (
              <div className="space-y-6 border-t border-white/15 pt-5">
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
                  <div className="flex items-center gap-5">
                    {(["all", "unread", "read"] as InboxFilter[]).map((f) => (
                      <button
                        key={f}
                        type="button"
                        onClick={() => setInboxFilter(f)}
                        className={`border-b pb-1 font-mono text-[11px] uppercase tracking-[0.16em] transition ${
                          inboxFilter === f
                            ? "border-[#F4F3EF] font-medium text-[#F4F3EF]"
                            : "border-transparent text-[#8E8E98] hover:text-[#F4F3EF]"
                        }`}
                      >
                        {f}
                      </button>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center gap-4">
                    <button
                      type="button"
                      onClick={loadAll}
                      className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-[#9A9AA3] transition hover:text-[#F4F3EF]"
                    >
                      <RefreshCw className="h-3 w-3" /> Refresh
                    </button>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={handleMarkAllRead}
                        className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-[#C8BEB0] transition hover:text-[#F4F3EF]"
                      >
                        <CheckCheck className="h-3.5 w-3.5" /> Mark All Read
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={toggleBrowserAlerts}
                      className="inline-flex items-center gap-1.5 border border-[#2A2A32] px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-[#D8D6D0] transition hover:border-[#F4F3EF]"
                    >
                      {browserAlertsEnabled ? (
                        <Bell className="h-3 w-3 text-[#C8BEB0]" />
                      ) : (
                        <BellOff className="h-3 w-3" />
                      )}
                      <span>
                        {browserAlertsEnabled
                          ? "Desktop Alerts Active"
                          : "Enable Desktop Alerts"}
                      </span>
                    </button>
                  </div>
                </div>

                {filteredMessages.length === 0 ? (
                  <p className="py-10 font-mono text-xs uppercase tracking-[0.16em] text-[#8E8E98]">
                    No transmissions match this filter.
                  </p>
                ) : (
                  <div className="divide-y divide-white/10">
                    {filteredMessages.map((m) => (
                      <div
                        key={m.id}
                        className={`flex items-start justify-between gap-4 py-5 transition ${
                          m.isRead ? "opacity-75" : "border-l-2 border-[#C8BEB0] pl-4"
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-3">
                            <span className="font-serif text-xl font-normal text-[#F4F3EF]">
                              {m.senderName}
                            </span>
                            <a
                              href={`mailto:${m.senderEmail}`}
                              className="font-mono text-xs text-[#C8BEB0] underline-offset-4 hover:underline"
                            >
                              {m.senderEmail}
                            </a>
                            <span className="font-mono text-[10px] tabular-nums text-[#7E7E88]">
                              {new Date(m.createdAt).toLocaleString()}
                            </span>
                            {!m.isRead && (
                              <span className="font-mono text-[9px] uppercase tracking-[0.2em] text-[#F4F3EF]">
                                · Unread
                              </span>
                            )}
                          </div>
                          <p className="mt-2 max-w-3xl text-sm leading-relaxed text-[#D8D6D0]">
                            {m.message}
                          </p>
                        </div>

                        <div className="flex shrink-0 gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => handleToggleRead(m)}
                            className="p-2 text-[#8E8E98] transition hover:text-[#F4F3EF]"
                            title={m.isRead ? "Mark Unread" : "Mark Read"}
                            aria-label={m.isRead ? "Mark Unread" : "Mark Read"}
                          >
                            <Check className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteMessage(m.id)}
                            className="p-2 text-[#8E8E98] transition hover:text-rose-400"
                            title="Delete transmission"
                            aria-label="Delete transmission"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}
