import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import securityHeaders from './security-headers.json' with { type: 'json' };

// `vite preview` serves the production build with the same security headers as Vercel (vercel.json),
// so the Content-Security-Policy can be tested locally before deploying.
const previewHeaders = Object.fromEntries(securityHeaders.map((h) => [h.key, h.value]));

export default defineConfig({
  plugins: [react()],
  preview: { headers: previewHeaders },
});
