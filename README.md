# Resumelo — AI Resume Editor (Production)

The public web version of Resumelo: anyone can build, tailor, and export a resume from the browser, with no install, no account, and no cost to run.

> The personal/local version (my own resumes + Claude Code skills) lives in `../Resume Edits Claude`. This folder holds **no personal data**.

## Plan

```
Browser (does the heavy lifting)
 ├─ Studio UI (ported from the local studio)
 ├─ Resume → PDF compiled in-browser (WebAssembly)
 ├─ Resumes stored locally (IndexedDB), never on a server
 └─ "Tailor to this job" ──▶ Cloudflare Worker ──▶ free-tier LLM (rate-limited)
                              (+ Turnstile)         or the user's own API key
```

| Concern | Approach | Cost |
|---|---|---|
| Hosting | Cloudflare Pages (static) | Free |
| PDF compile | In-browser WASM: SwiftLaTeX or Typst (decision pending) | Free |
| Storage | IndexedDB in the user's browser | Free |
| AI | Worker proxy → free-tier model, per-user limits; optional bring-your-own-key | Free |

## Roadmap

1. Port the studio UI to a static site, with browser storage and in-browser compile
2. New-resume flow: start from a template or import an existing resume
3. Tailor-to-job feature: paste a JD, get a fit score, a gap analysis, and rewrites you accept or reject
4. Comments → AI apply
5. Worker with rate limiting + Turnstile + BYOK setting → deploy
