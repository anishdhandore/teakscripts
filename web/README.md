# Resumelo web app

React + TypeScript + Vite. Resumes compile to PDF in the browser with Typst and are stored in IndexedDB.

```bash
npm install
npm run dev     # http://localhost:5173
npm test        # unit tests (Vitest)
npm run build   # type-check + production build into dist/
```

- `src/lib/resume/`: resume data model and pure, immutable update functions
- `src/lib/typst/`: in-browser compiler (WASM loaded from jsDelivr, pinned version)
- `src/lib/storage/`: IndexedDB persistence
- `src/templates/`: Typst templates; resume data arrives as JSON via `sys.inputs.resume`
- `public/fonts/`: Lato and Raleway (SIL Open Font License)

Requires Node 20.19+.
