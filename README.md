# Astral Observatory — Seamless 3D Cosmic Portfolio

**Live Site:** [my-portfolio-cyan-one-8thy61p7n6.vercel.app](https://my-portfolio-cyan-one-8thy61p7n6.vercel.app/)

An interactive, zero-cut 3D web portfolio that guides visitors on a continuous scroll journey from an Earth-bound Observatory through deep space and back—backed dynamically by **Next.js 14 (App Router)**, **Three.js / React Three Fiber**, **Prisma**, **Supabase (PostgreSQL + Storage)**, and a stealth **Admin Mission Control** panel.

---

## Key Features

- **Zero-Cut Cosmic Loop (`0.00 → 1.00 → 0.00`):** One continuous `CatmullRomCurve3` camera path driven by Lenis smooth scroll with a sunrise horizon bloom loop reset back to the Observatory gate.
- **Hero Entry Gate & Theme Soundtrack:** Matte-obsidian opening screen featuring progressive `.glb` preloading, *"Code Is My Craft. Curiosity Is My Fuel."*, and a **START** button that unlocks scroll and fades in the *Interstellar* theme (`0:10` start offset) with a synchronized `AUDIO` / `AUDIO ON` toggle.
- **Database-Driven 3D Sections:** Every project planet, skill star, journey milestone, bio/resume link, and contact message is stored in **Supabase PostgreSQL** and editable live without touching 3D models or code.
- **Matte Editorial Typography (Zero Glow):** Paired `Instrument Serif` (editorial headings), `Space Grotesk` (high-contrast interactive guides for Project Universe & Skill Constellation), `Plus Jakarta Sans` (body), and `JetBrains Mono` (coordinates & indices).
- **2D Lite Mode Fallback:** Full-feature accessible 2D view (`2D LITE` toggle) for low-power devices and mobile screens.
- **Stealth Admin Portal:** Public visitors see zero `ADMIN` links and receive `404 Not Found` at `/admin` and `/admin/login`; owner access opens directly via `Ctrl + Shift + A` (`Cmd + Shift + A`) or a secret URL path configured via environment variables.

---

## Cosmic Scroll Architecture (`/`)

1. **0% – 22% | Observatory Approach & Telescope Eyepiece (`observatory_master.glb`)**
   - Begins outside on stone mountain steps, opens the animated Postbox (`Welcome` dispatch), enters the Observatory, climbs the helical staircase, and aligns coaxially into the telescope eyepiece.
2. **~22% | Optical Eyepiece Portal Transition**
   - Smooth vignette, bloom pulse, and subtle chromatic dispersion crossfade from the telescope lens into deep space.
3. **22% – 43% | Project Universe (`star_system.glb`)**
   - Orbiting planets (`Planet_Slot_01`–`Planet_Slot_04`, expandable up to `Planet_Slot_10`) bound to Supabase projects (**NAUTILUS**, **TerraSight**, **AthenaOS**, **Aegis AI**). Clicking any planet or HUD selector locks scroll, frames the planet, and opens its Markdown Case Study modal with live demo & source links.
4. **43% – 56% | Skill Constellation (`SkillConst_Root` in `star_system.glb`)**
   - Interactive star map across **Programming**, **Web Development**, and **AI, ML & Data**. Hovering any star node reveals proficiency, category, role notes, and constellation connections.
5. **56% – 70% | Outer Solar System — Voyager 1 (`voyager_1.glb`)**
   - Interactive draggable Voyager 1 spacecraft framed on the left alongside the **My Journey** timeline (Education & Hackathons) on the right.
6. **70% – 84% | Asteroid Corridor & Inner Solar System — Dawn (`asteroids.glb` + `dawn_craft.glb`)**
   - Glides past tumbling asteroids to frame Dawn on the left while displaying the **About** summary, focus areas, and downloadable **Resume PDF** on the right.
7. **84% – 100% | Earth Orbit ("First Contact") & Sunrise Loop (`earth_10k.glb`)**
   - 10K Earth with atmospheric limb glow beside the **First Contact** form (`POST /api/contact` → Supabase inbox) and dynamic social links, finishing with a sunrise whiteout reset back to `0.00`.

---

## Tech Stack

- **Framework:** Next.js 14 (App Router), React 18, TypeScript
- **3D & Post-Processing:** Three.js, React Three Fiber (`@react-three/fiber`), `@react-three/drei`, `@react-three/postprocessing`
- **Scroll & Styling:** Lenis, Tailwind CSS (`Instrument Serif`, `Space Grotesk`, `Plus Jakarta Sans`, `JetBrains Mono`)
- **Database & ORM:** Prisma ORM + Supabase PostgreSQL (`DATABASE_URL` Transaction Pooler + `DIRECT_URL`)
- **File Storage:** Dual-mode `POST /api/upload` — **Supabase Storage** in production/Vercel (`SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY`) with local `public/uploads/` fallback in development
- **Auth & Security:** HMAC-SHA256 HTTP-only cookies (`src/lib/auth.ts` + Edge verification in `src/middleware.ts`), fail-closed credential checks, and `X-Robots-Tag: noindex, nofollow, noarchive` on admin routes
- **Analytics:** Privacy-friendly **Vercel Web Analytics** (`@vercel/analytics/next` scoped strictly to `/` so admin routes remain untracked)

---

## Project Structure

```text
├── prisma/
│   ├── schema.prisma          # PostgreSQL Prisma schema
│   └── seed.ts                # Idempotent resume/portfolio seed script
├── public/
│   ├── audio/                 # interstellar-theme.webm
│   ├── models/                # 6 active .glb scenes (observatory, star system, spacecraft, Earth)
│   └── uploads/               # Shubham_Kumar_Resume.pdf & local dev uploads
└── src/
    ├── middleware.ts          # Edge HMAC auth + stealth 404 + secret URL rewrite
    ├── lib/                   # auth.ts, prisma.ts, cosmicConfig.ts, proceduralTextures.ts, planetShaders.ts
    ├── types/                 # portfolio.ts shared DTOs
    ├── components/
    │   ├── scene/             # 3D canvas, camera rig, observatory, projects, skills & solar system
    │   └── ui/                # CosmicPreloader, AmbientAudioToggle, HudOverlays (3D + 2D Lite)
    └── app/
        ├── page.tsx           # Dynamic SSR portfolio entry
        ├── icon.svg / apple-icon.png
        ├── admin/             # Stealth Admin Dashboard & Login
        └── api/               # Auth, Portfolio, Projects, Skills, Journey, Settings, Contact, Upload
```

---

## Local Setup

### 1. Configure Environment Variables
Copy `.env.example` to `.env` and fill in your credentials (never commit `.env` to Git):

```env
DATABASE_URL="postgresql://postgres.<project-ref>:<encoded-password>@<pooler-host>:6543/postgres?pgbouncer=true"
DIRECT_URL="postgresql://postgres.<project-ref>:<encoded-password>@<pooler-host>:5432/postgres"

ADMIN_USERNAME="admin"
ADMIN_PASSWORD="your_strong_admin_password"
ADMIN_SESSION_SECRET="your_64_char_random_hex_secret"
ADMIN_SECRET_PATH="/your-secret-admin-path"

SUPABASE_URL="https://<project-ref>.supabase.co"
SUPABASE_SERVICE_ROLE_KEY="your_supabase_service_role_key"
SUPABASE_STORAGE_BUCKET="portfolio-uploads"
```

Generate a random `ADMIN_SESSION_SECRET`:

```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

### 2. Install Dependencies, Push Schema & Seed

```bash
pnpm install
pnpm run db:push
pnpm run db:seed
```

To reset and re-seed baseline portfolio data cleanly:

```powershell
$env:SEED_RESET="true"; pnpm run db:seed
```

### 3. Run Locally

```bash
pnpm dev
# or production preview:
pnpm run build
pnpm start
```

Open [http://localhost:3000](http://localhost:3000).

---

## Stealth Admin Access

- Press **`Ctrl + Shift + A`** (`Cmd + Shift + A` on Mac) anywhere on `/` to jump directly to the Admin Login, **or** visit your configured `ADMIN_SECRET_PATH`.
- Unauthenticated requests directly to `/admin` or `/admin/login` return **`404 Not Found`**.
- Only a signed-in admin browser sees the `ADMIN` link in the top-right header; clicking **Logout** clears both cookies and restores stealth mode.

---

## Deploying to Vercel

1. Push the repository to GitHub (`.gitignore` excludes `.env`, `.env.*`, `node_modules/`, `.next/`, `.vercel/`, and local SQLite files).
2. Import the project into **Vercel** and add all 9 variables from `.env.example` under **Project Settings → Environment Variables** (do not set `NODE_ENV` manually).
3. Leave Vercel **Build & Output Settings** at their defaults (`pnpm run build` runs `prisma generate && next build`, and `next.config.mjs` excludes heavy `./public/models/**` and `./public/audio/**` from serverless function tracing so they serve directly from Vercel's CDN).
