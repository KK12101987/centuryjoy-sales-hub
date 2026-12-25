import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
// import { visualizer } from 'rollup-plugin-visualizer'

function localApiPlugin() {
  return {
    name: 'local-api-middleware',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        if (req.url && req.url.startsWith('/api/')) {
          const urlObj = new URL(req.url, 'http://localhost');
          const endpoint = urlObj.pathname.replace('/api/', '').split('?')[0];
          req.query = Object.fromEntries(urlObj.searchParams.entries());
          try {
            if (['POST', 'PUT', 'PATCH'].includes(req.method)) {
              const chunks = [];
              req.on('data', chunk => { chunks.push(chunk); });
              await new Promise(resolve => req.on('end', resolve));
              const bodyStr = Buffer.concat(chunks).toString('utf8');
              const contentType = req.headers['content-type'] || '';
              if (contentType.includes('application/json')) {
                try {
                  req.body = bodyStr ? JSON.parse(bodyStr) : {};
                } catch {
                  req.body = {};
                }
              } else if (contentType.includes('application/x-www-form-urlencoded')) {
                req.body = Object.fromEntries(new URLSearchParams(bodyStr).entries());
              } else {
                req.body = {};
              }
            }
            res.status = (code) => { res.statusCode = code; return res; };
            res.json = (data) => {
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify(data));
              return res;
            };

            const mod = await server.ssrLoadModule(`./api/${endpoint}.js`);
            if (mod && mod.default) {
              return await mod.default(req, res);
            }
          } catch (err) {
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json');
            return res.end(JSON.stringify({ error: err.message }));
          }
        }
        next();
      });
    }
  };
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), localApiPlugin()],
  build: {
    target: 'es2022',
    // Optimization for Hobby Plan: reduce bundle size
    minify: 'esbuild',
    // Enable gzip compression
    rollupOptions: {
      output: {
        manualChunks: {
          // Split vendor bundles for better caching
          vendor: ['react', 'react-dom'],
          utils: ['xlsx']
        }
      }
    }
  },
  server: {
    port: 5173,
    host: true
  }
})
