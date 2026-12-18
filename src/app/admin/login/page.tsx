"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";

export default function AdminLoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      if (!res.ok) {
        setError("Invalid credentials. Verify ADMIN_USERNAME / ADMIN_PASSWORD in .env.");
        return;
      }
      router.push("/admin");
      router.refresh();
    } catch {
      setError("Network error while authenticating.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-[#070709] px-6 py-12 text-[#F4F3EF]">
      <div className="w-full max-w-sm">
        <Link
          href="/"
          className="mb-8 inline-flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.22em] text-[#8E8E98] transition hover:text-[#F4F3EF]"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Return to Observatory
        </Link>

        <div className="border-t border-white/20 bg-[#0B0B0E] p-7 sm:p-8">
          <div className="border-b border-white/12 pb-5">
            <p className="font-mono text-[10px] uppercase tracking-[0.26em] text-[#C8BEB0]">
              Mission Control
            </p>
            <h1 className="mt-1.5 font-serif text-3xl font-normal leading-none tracking-[-0.015em] text-[#F4F3EF]">
              Observatory Admin
            </h1>
          </div>

          <form onSubmit={onSubmit} className="mt-6 space-y-5">
            <div>
              <label
                htmlFor="admin-username"
                className="block font-mono text-[10px] uppercase tracking-[0.18em] text-[#8E8E98]"
              >
                Username
              </label>
              <input
                id="admin-username"
                required
                autoComplete="username"
                value={username}
                placeholder="Username"
                onChange={(e) => setUsername(e.target.value)}
                className="mt-1 w-full rounded-none border-0 border-b border-white/25 bg-transparent px-0 py-2 text-sm text-[#F4F3EF] placeholder:text-[#55555F] outline-none transition focus:border-[#F4F3EF]"
              />
            </div>

            <div>
              <label
                htmlFor="admin-password"
                className="block font-mono text-[10px] uppercase tracking-[0.18em] text-[#8E8E98]"
              >
                Password
              </label>
              <input
                id="admin-password"
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
                className="mt-1 w-full rounded-none border-0 border-b border-white/25 bg-transparent px-0 py-2 text-sm text-[#F4F3EF] placeholder:text-[#55555F] outline-none transition focus:border-[#F4F3EF]"
              />
            </div>

            {error && (
              <p role="alert" className="text-xs text-rose-400">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="mt-2 flex w-full items-center justify-between bg-[#F4F3EF] px-4 py-3 font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-[#09090B] transition hover:bg-[#DFDDD6] disabled:opacity-50"
            >
              <span>{loading ? "Authenticating..." : "Enter Mission Control"}</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </form>
        </div>
      </div>
    </main>
  );
}
