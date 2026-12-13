// Vite sert le site React pendant le développement (http://localhost:5173)
// et transmet tout ce qui commence par /api à Express (http://localhost:3001).
// Ainsi le navigateur ne voit qu'une seule adresse : les cookies de session fonctionnent sans réglage CORS.
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: { '/api': 'http://localhost:3001' },
  },
});
