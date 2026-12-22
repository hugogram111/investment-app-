import { defineConfig, loadEnv, type ViteDevServer, type PreviewServer } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath, URL } from 'node:url';
import { quotes } from './supabase/functions/market-quotes/handler';
import { research } from './supabase/functions/market-research/handler';

export default defineConfig(({ mode }) => {
  const cgKey = loadEnv(mode, '.', 'COINGECKO_DEMO_KEY').COINGECKO_DEMO_KEY;
  const key = loadEnv(mode, '.', 'FINNHUB_API_KEY').FINNHUB_API_KEY;
  function mount(server: ViteDevServer | PreviewServer) {
    server.middlewares.use('/api', async (req, res) => {
      const url = new URL(req.url || '/', 'http://localhost');
      const handler =
        url.pathname === '/market-quotes' ? quotes : url.pathname === '/market-research' ? research : null;
      if (!handler || req.method !== 'GET') {
        res.statusCode = 404;
        res.end();
        return;
      }
      try {
        const response =
          url.pathname === '/market-quotes'
            ? await quotes(new Request(url), key, cgKey)
            : await research(new Request(url), key);
        res.statusCode = response.status;
        res.setHeader('content-type', 'application/json');
        res.setHeader('cache-control', 'no-store');
        res.end(await response.text());
      } catch {
        res.statusCode = 502;
        res.end('{}');
      }
    });
  }
  return {
    plugins: [react(), { name: 'klarsyn-local', configureServer: mount, configurePreviewServer: mount }],
    resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
    optimizeDeps: { exclude: ['lucide-react'] },
  };
});
