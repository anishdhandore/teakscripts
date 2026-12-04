# TeakScripts — AI Resume Editor (Production)

The public web version of TeakScripts: anyone can sign up, then build, tailor, and export resumes from the browser, with no install and no cost.

> The personal/local version (my own resumes + Claude Code skills) lives in `../Resume Edits Claude`. This folder holds **no personal data**.

## Plan

```
Browser (does the heavy lifting)
 ├─ Studio UI (ported from the local studio)
 ├─ Resume → PDF compiled in-browser (Typst, or real LaTeX for uploaded LaTeX)
 │     compiler files ◀── jsDelivr / Cloudflare R2 (free downloads)
 ├─ Accounts + resumes in Supabase (email code sign-in, Row Level Security)
 └─ "Tailor to this job" ──▶ Vercel Function ──▶ free-tier LLM (rate-limited)
                              (+ Turnstile, Upstash)  or the user's own API key
```

Everything happens in the website. Users never need a terminal or an install. Everyone signs up (email code, no password) from the landing page, and each account has its own private resumes.

## Tech stack

| Layer | Choice | Why |
|---|---|---|
| UI | React + TypeScript, built with Vite | One big interactive editor; components and types keep it manageable as features grow |
| Styling | The studio's existing CSS, moved to shared design tokens | Keeps the current look |
| PDF compile | Typst in the browser (`@myriaddreamin/typst.ts`); BusyTeX (real XeTeX) for uploaded LaTeX | No server needed. See the two-engine section below |
| PDF viewer | pdf.js | Already used by the studio |
| Accounts & data | Supabase: passwordless email sign-in, Postgres `resumes` table with Row Level Security (schema in `supabase/migrations/`) | Every user has their own copies on any device; the database itself blocks access to other users' rows |
| Routing | React Router: `/` landing, `/login`, `/app` (signed-in only), `/privacy`, `/terms` | Landing page leads into sign-up |
| Exports | `docx` in the browser | Word download keeps working |
| AI | Vercel Function → free-tier model with daily per-user limits; bring-your-own-key for unlimited use (key stays in the browser) | Free to try, no sign-up |
| Rate limits | Upstash Redis (free tier, via Vercel Marketplace) | Per-user daily limits on free AI |
| Abuse protection | Cloudflare Turnstile (works on any host) | Stops bots from draining the free AI quota |
| Hosting | **Vercel** (website + AI function) | Familiar, preview link per push, simple GitHub setup |
| Large files | Typst compiler from jsDelivr (it's on npm); LaTeX engine + TeX packages on **Cloudflare R2** | Free downloads, so compiler traffic doesn't use up Vercel's bandwidth |
| Tests | Vitest (logic) + Playwright (end-to-end flows) | Checks what users actually do |

**Why not Next.js?** TeakScripts's server side is Supabase (auth + database) plus one AI function, with no server-rendered pages, so Next.js's strengths don't apply, and it makes IndexedDB and WebAssembly harder. Vercel hosts a static Vite build just as well. The landing page is pre-rendered for search engines inside the Vite build. Revisit if we add accounts, cloud sync, payments, or public share links. Components are React either way, so that move wouldn't be a rewrite.

### Compile decision: Typst (tested 2026-11-25)

- **SwiftLaTeX ruled out.** Its TeX package server (`texlive2.swiftlatex.com`) times out, and the project hasn't been updated since 2024. Using it would mean hosting our own TeX Live package server.
- **Typst passed.** A Chrome test rebuilt the two-column template look in Typst with the same Lato and Raleway fonts. The first compile took about 300 ms including loading the compiler, and each edit after that about 7 ms. It produced a valid 53 KB PDF with all fonts embedded.
- **Costs to plan for:** the compiler download is about 10.8 MB gzipped (28 MB raw). Load it once, cache it, and show progress on first visit. The resume templates must be rewritten in Typst. User text must be escaped before it goes into a template (in the test, a `~` vanished because Typst treats it as a non-breaking space).

### Two engines: Typst + real LaTeX (tested 2026-11-25)

Many professionals write their resumes in LaTeX, so an uploaded LaTeX folder, `.zip`, or `.tex` must compile **exactly as written**. TeakScripts runs two compilers and picks one per resume automatically:

| Resume | Engine | Speed |
|---|---|---|
| TeakScripts templates, PDF/Word imports | Typst | ~7 ms per edit |
| Uploaded LaTeX | BusyTeX (XeTeX + dvipdfmx as WebAssembly), loaded only when a LaTeX resume is opened | ~9 s per compile today |

**BusyTeX test:** compiled the real deedy-style resume (custom `.cls`, Lato and Raleway via `fontspec`, `textpos`, `titlesec`) in Chrome. Exit code 0, and the output is **pixel-identical** to the PDF from local `xelatex`: same text, the same 4 embedded fonts, zero differing pixels at 150 dpi.

**Before it ships:**
- **Download size:** the engine is 30 MB, and the package bundles used in the test are about 160 MB. Host only the TeX Live files resumes actually use, on Cloudflare R2, fetched on demand and cached in the browser.
- **Compile speed:** each compile currently re-initializes the engine (~9 s). Keep the engine and a prebuilt XeLaTeX format alive between compiles, and debounce recompiles while the user types.
- **Maintenance:** BusyTeX's latest WebAssembly build is from February 2024. Pin and self-host the exact build we use.

### Hosting decision: Vercel + Cloudflare R2 (2026-11-25)

The app and AI function live on Vercel, which the team already knows. Compiler downloads are the one heavy cost: about 11 MB for Typst and tens of MB for LaTeX, per new visitor. Vercel's free plan includes about 100 GB of transfer a month, so those files come from jsDelivr and Cloudflare R2, which don't charge for downloads.

Vercel's Hobby plan is **non-commercial only**. If TeakScripts ever charges money, shows ads, or takes sponsorships, move to Vercel Pro (about $20/month). All of this runs on free tiers at launch. Check current Vercel, Upstash, and Cloudflare terms before deploying.

## Roadmap

1. Port the studio UI to a static site, with browser storage and in-browser compile
2. New-resume flow: start from a template or import an existing resume
3. Tailor-to-job feature: paste a JD, get a fit score, a gap analysis, and rewrites you accept or reject
4. Comments → AI apply
5. AI function with rate limiting + Turnstile + BYOK setting → deploy to Vercel
