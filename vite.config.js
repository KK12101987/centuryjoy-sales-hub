import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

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
              try {
                req.body = bodyStr ? JSON.parse(bodyStr) : {};
              } catch {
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
    target: 'es2022'
  },
  server: {
    port: 5173,
    host: true
  }
})
