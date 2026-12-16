# Jitsu-Do Karate + BJJ (`jitsudo.ca`)

Static marketing site and blog for **Jitsu-Do Karate + BJJ** in Newmarket, Ontario — built with Astro, Tailwind CSS v4, and Cloudflare Pages.

## Commands

| Command | Action |
| :--- | :--- |
| `npm run dev` | Start local dev server at `localhost:4321` |
| `npm run check` | Type-check Astro and TypeScript files |
| `npm run build` | Build production static site to `./dist/` |
| `npm run preview` | Preview built `./dist/` locally |
| `npm run check:links` | Verify internal links, assets, and image hygiene in `./dist/` |

## Architecture & Integrations

- **Hosting:** Cloudflare Pages (`master` branch). Security headers live in `public/_headers`, redirects in `public/_redirects`.
- **Schedule & Trial Booking:** Embedded Gymdesk widgets (`src/components/sections/GymdeskSchedule.astro` + `src/scripts/gymdesk-loader.js`). On `localhost`, Gymdesk's widget script redirects to `gymdesk.test`, so the loader automatically shows the fallback contact block during local preview.
- **Contact Form:** Web3Forms (`src/components/forms/ContactForm.astro`). Requires `PUBLIC_WEB3FORMS_KEY` in the build environment; disables submit gracefully when unset.
- **AI Chat Widget:** `src/components/ui/ChatWidget.astro` calls same-origin `/api/chat`, proxied by Cloudflare Pages Function `functions/api/chat.js` to `jitsudo-chatbot.vercel.app`.
- **Analytics:** Cookieless Plausible Analytics (`src/scripts/tracking.js`).
- **Content:**
  - Blog posts live in `src/content/posts/*.md` (schema in `src/content.config.ts`).
  - Shared business details and membership pricing live in `src/data/business.ts` and `src/data/pricing.ts`.
- **Images:** Store site and blog images as WebP under `public/images/`. Run `scripts/convert-images.py` (or `node scripts/optimize-images.mjs`) when adding new photos so uncompressed PNGs/JPGs don't bloat deploys.
