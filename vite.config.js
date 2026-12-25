import { defineConfig } from 'vite';
// Relative Pfade, damit das Spiel unter jeder GitHub-Pages-Adresse läuft.
export default defineConfig({ base: './', build: { chunkSizeWarningLimit: 900 } });
