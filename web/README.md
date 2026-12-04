# TeakScripts web app

React + TypeScript + Vite. Resumes compile to PDF in the browser with Typst and are stored in each user's Supabase account.

```bash
cp .env.example .env.local   # then fill in the Supabase URL and publishable key
npm install
npm run dev     # http://localhost:5173
npm test        # unit tests (Vitest)
npm run build   # type-check + production build into dist/
```

- `src/lib/resume/`: resume data model and pure, immutable update functions
- `src/lib/typst/`: in-browser compiler (WASM loaded from jsDelivr, pinned version)
- `src/lib/supabase/`: Supabase client and the resume repository (all reads/writes)
- `src/lib/sync/`: works out which resumes changed, so only those are saved
- `src/lib/storage/`: one-time import of resumes saved in the browser by older versions
- `src/pages/`: landing, login (email code), studio, legal pages
- `vercel.json` / `security-headers.json`: SPA routing and security headers (CSP); `npm run preview` serves the same headers
- `src/templates/`: Typst templates; resume data arrives as JSON via `sys.inputs.resume`
- `public/fonts/`: Lato and Raleway (SIL Open Font License)

Requires Node 20.19+.
