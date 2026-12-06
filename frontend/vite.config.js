import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
// 127.0.0.1 (not "localhost") avoids the Windows IPv6 (::1) proxy problem.
export default defineConfig({ plugins: [react()], server: { port: 5173, proxy: { '/api': 'http://127.0.0.1:5000' } } });
