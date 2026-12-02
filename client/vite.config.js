import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
const clientRoot = fileURLToPath(new URL('.', import.meta.url));
const publicRoot = fileURLToPath(new URL('../public', import.meta.url));
const apiTarget = process.env.API_PROXY_TARGET || 'http://127.0.0.1:8787';
export default defineConfig({ root: clientRoot, publicDir: publicRoot, plugins: [react()], server: { host: '0.0.0.0', proxy: { '/api/meeting-signal': { target: apiTarget, ws: true }, '/api/chat/voice': { target: apiTarget, ws: true }, '/api/chat/presence': { target: apiTarget, ws: true }, '/api/device-edit-locks': { target: apiTarget, ws: true }, '/api': apiTarget } }, build: { outDir: 'dist', emptyOutDir: true } });
