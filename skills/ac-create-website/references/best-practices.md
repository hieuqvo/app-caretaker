# Website Best Practices — Next.js App Router + Optional Payload CMS v3

Deep engineering checklist distilled from Vercel React/Next.js Best Practices (`vercel-labs/agent-skills`), Next.js App Router docs, Payload CMS v3 official docs, W3C WCAG 2.2 AA, and Web.dev Core Web Vitals.

---

## 1. Layering & Separation of Concerns
```text
src/
├── app/                # Next.js App Router pages, layouts, metadata, sitemap, robots
├── components/         # Reusable presentational UI (Server Components by default; "use client" on leaves only)
├── core/               # Pure content entities, formatting/validation helpers, Zod form schemas
├── content/            # Static MDX/Markdown/JSON content (when CMS is not enabled)
├── collections/        # Payload CMS collection configs (only when Payload CMS is enabled)
├── globals/            # Payload CMS global site settings (header, footer, SEO defaults)
├── data/               # Server-only content loaders / Payload Local API wrappers (import "server-only")
└── styles/             # Design tokens (colors, type scale, spacing)
```

- **Model content entities first (`ac-model-entities`):** define exact shapes for `Page`, `Post`, `Author`, `Navigation`, and `ContactSubmission` before writing components or Payload collections.
- **Avoid barrel-file re-exports (`index.ts`):** import components and helpers directly to keep bundle sizes small (`bundle-barrel-imports`).
- **Keep Client Components small:** push `"use client"` down to interactive leaves (mobile menu toggle, form submit state, modal) so pages stream fast HTML from the server.

## 2. Next.js Performance & Rendering (Vercel Best Practices)
- **Eliminate async waterfalls:** kick off independent data fetches in parallel (`Promise.all(...)`), defer `await` into the branch that needs it, and use `<Suspense>` boundaries for slower sections.
- **Deduplicate per-request fetches:** wrap shared server loaders (e.g., site header/metadata loader) in `React.cache(...)`.
- **Bundle hygiene:** lazy-load heavy client-only widgets with `next/dynamic`; defer third-party analytics/chat scripts until after hydration.
- **Images & fonts (Core Web Vitals / zero CLS):** always use `next/image` with explicit `width`/`height` (or `fill` inside a sized container) and `priority` only on the single above-the-fold hero image; load fonts with `next/font`.

## 3. SEO, Accessibility (WCAG 2.2 AA), & Safe Forms
- **Metadata API:** export `metadata` or `generateMetadata` on every route (unique title, concise description, Open Graph title/description/image, canonical URL); ship `src/app/sitemap.ts` and `src/app/robots.ts`.
- **Semantic HTML:** one `<h1>` per page, logical heading order (`h1 → h2 → h3`), `<header>`, `<nav>`, `<main>`, `<footer>`, descriptive link text (never "click here"), meaningful `alt` text (empty `alt=""` for decorative images).
- **Keyboard & contrast:** visible `:focus-visible` outlines, full Tab navigation (including mobile drawer & modals), ≥ 4.5:1 contrast for body text (≥ 3:1 for large text/UI icons), explicit `<label htmlFor>` on every form control.
- **Server-validated forms:** treat every Server Action or `/api/contact` route as a public endpoint — validate with Zod, add honeypot + basic rate limit, and return clean accessible error messages. Never place secrets in `NEXT_PUBLIC_*`.

## 4. Payload CMS v3 Best Practices (Only When CMS Is Enabled)
- **Access control is mandatory:** define explicit `access` (`create`, `read`, `update`, `delete`) on every collection and global. Public `read` should restrict unpublished drafts (`{ _status: { equals: 'published' } }`). Guard for `undefined` `id`/`doc` during Admin UI capability checks.
- **Local API trap (`overrideAccess`):** Payload's Local API defaults to `overrideAccess: true` (bypasses permissions!). Whenever calling `payload.find` / `payload.create` / `payload.update` on behalf of a user, **always pass `user` AND `overrideAccess: false`**.
- **Immutable migrations:** generate migrations with `npm run payload migrate:create` and run `npm run payload migrate` before starting the app in production. Never edit a migration that has already run in production.
- **Cache revalidation:** trigger `revalidatePath` / `revalidateTag` from collection `afterChange` / `afterDelete` hooks so published edits appear immediately without full rebuilds.
