---
name: ac-create-website
description: Guide non-technical builders through planning, structuring, and launching a website (landing page, portfolio, business site, blog, or docs) with best practices for layout, mobile responsiveness, accessibility, SEO, speed, and forms.
---

# ac-create-website — Build a Clean, Fast Website

Use for marketing sites, portfolios, small-business sites, blogs, and documentation sites. If the site needs user logins, private dashboards, or complex saved data, switch to `ac-create-web-app`. For deep Next.js App Router, Payload CMS v3, WCAG 2.2, and Core Web Vitals rules, read [best-practices.md](./references/best-practices.md).

## 1. Quick Plain-English Interview
Ask 4–5 short questions (via `ac-plan` rules):
1. **What kind of site & who visits it?** (landing page, portfolio, business site, blog, docs)
2. **What is the #1 action a visitor should take?** (sign up, book a call, buy, read, contact you)
3. **Who will edit text/images later?** (rarely changes / Markdown files, or non-technical editors wanting a visual admin dashboard via Payload CMS)
4. **Need a contact/waitlist form, blog, or multi-language pages?**
5. **Custom domain & budget?** (free static hosting is usually enough to start)

## 2. Recommended Boring Stack
- **Default for websites:** **Next.js (App Router)** + **Tailwind CSS v4** + **`shadcn/ui`** (Radix/Base UI headless primitives copy-owned in `src/components/ui/`, themed via `design-tokens.json`) — built-in image/font optimization, metadata & sitemap APIs, accessible UI components out of the box, and a smooth path if the site grows into a web app later.
- **Optional visual CMS (when editors want an admin panel for pages, blog posts, or media):** **Payload CMS** embedded in the same Next.js project (backed by Postgres or SQLite) — one repo, typed content collections, no separate CMS server to host.
- **Tiny single-page flyer (only if no build step is wanted):** plain HTML/CSS/JS.
- **Hosting:** **Vercel**, **Node/Docker VPS**, or **Cloudflare / Netlify** (pair with SQLite or standard Postgres if Payload CMS is enabled; the same Next.js repo upgrades directly into `ac-create-web-app` later without a rewrite).

## 3. Website Best Practices (Bake In From Day 1)
- **Clean folder map:** `src/app/` (Next.js pages & layouts), `src/components/` (reusable header/footer/sections), `src/content/` (static copy/MDX) or `src/collections/` + `src/globals/` (when Payload CMS is enabled), `src/styles/` (colors, fonts, spacing tokens), `public/` (favicon, static assets).
- **Mobile-first responsive layout:** design for phone widths first, then tablet/desktop; no horizontal scrolling or cramped tap targets.
- **Accessibility (everyone can use it):** semantic HTML (`<header>`, `<nav>`, `<main>`, `<footer>`, proper `<h1>→<h2>→<h3>`), strong color contrast, meaningful `alt` text on images, visible keyboard focus, labels on every form input.
- **SEO & sharing basics:** Next.js `metadata` / `generateMetadata` per route (unique title, description, Open Graph image, canonical URL), plus `app/sitemap.ts` and `app/robots.ts`.
- **Speed & visual stability:** use `next/image` and `next/font` (WebP/AVIF, explicit dimensions so layouts don't jump), keep pages as Server Components by default, and minimize client-side JavaScript.
- **Safe forms & CMS security:** never put secret API keys in browser code (`NEXT_PUBLIC_*` is public); validate form inputs on the server with honeypot/rate-limit spam protection. When **Payload CMS** is enabled, keep `PAYLOAD_SECRET` and database URLs in gitignored `.env` (with `.env.example`), enforce explicit collection `access` rules (public read for published entries only; authenticated admin for writes), and lock collection field names as Do-Not-Break Contracts.

## 4. Boilerplate Setup & Build Order
1. Run **`ac-plan`** to confirm the recap and scaffold the living docs (`APP_PLAN.md`, `ARCHITECTURE.md`, `DOMAIN_MODEL.md`, `DESIGN.md`, `DECISIONS.md`, `AGENTS.md` — or run `node <plugin-root>/scripts/init-guardrails.mjs --type website --name "<App Name>"`).
2. Run **`ac-model-entities`** (content entities, safe DTOs, Payload access rules in `DOMAIN_MODEL.md`) and **`ac-design-ui`** (`DESIGN.md`, user-customized `design-tokens.json`, generated `src/styles/tokens.css` imported by `src/app/globals.css`, `next/font`, and default **`shadcn/ui` + Tailwind CSS v4** primitives in `src/components/ui/`) *before* building feature pages. Sync via `node <plugin-root>/scripts/sync-design-tokens.mjs --root <dir> --target website` (or pass `--source` to match an existing companion app).
3. **Initialize from the official boilerplate + default UI library** (see `ac-plan/references/boilerplates.md` — never hand-roll Next.js config from scratch):
   - Standard website: `npx create-next-app@latest <app-name> --ts --tailwind --eslint --app --src-dir --import-alias "@/*"` then `npx shadcn@latest init -d` + `npx shadcn@latest add button input card badge dialog tabs -y` and import `../styles/tokens.css` in `src/app/globals.css`.
   - With Payload CMS: `npx create-payload-app@latest <app-name> --template website` (choose SQLite or Postgres; wire `tokens.css` into Tailwind + `shadcn/ui` primitives).
   - Keep `src/core/` pure (content entities & Zod form validation), `src/data/` server-only (`import "server-only"`; Payload Local API with `overrideAccess: false` when passing `user`), and `src/components/` presentational. Verify `npm run build` passes before adding features.
4. Build the **home page + navigation + footer** as Milestone 1, then add each remaining page/section with **`ac-build-feature`** (and optionally `ac-pi-helper` if enabled for repeating sections or copy edits).
5. **Pre-launch check:** run **`ac-architecture-check`** (`scripts/check-boundaries.mjs --type website`), check mobile view, broken links, form validation, metadata/OG tags, keyboard/contrast accessibility, and `npm run build`.
