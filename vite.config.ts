import type { IncomingMessage, ServerResponse } from 'node:http';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import { handleDialogue, handleFeedback, handleHealth } from './api/_lib/aiAdapter';

function readJsonBody(req: IncomingMessage): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on('data', (chunk: Buffer) => chunks.push(chunk));
    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf8');
        resolve(raw ? JSON.parse(raw) : {});
      } catch (err) {
        reject(err);
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res: ServerResponse, status: number, payload: unknown) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(payload));
}

function unmuteApiPlugin(env: Record<string, string>): Plugin {
  const attachMiddleware = (
    middlewares: {
      use: (
        fn: (req: IncomingMessage, res: ServerResponse, next: () => void) => void | Promise<void>
      ) => void;
    }
  ) => {
    middlewares.use(async (req, res, next) => {
      const url = req.url?.split('?')[0];
      if (!url?.startsWith('/api/')) {
        next();
        return;
      }

      if (url === '/api/health' && req.method === 'GET') {
        sendJson(res, 200, handleHealth(env));
        return;
      }

      if (url === '/api/dialogue' && req.method === 'POST') {
        try {
          const body = await readJsonBody(req);
          const result = await handleDialogue(body, env);
          sendJson(res, result.status, result.data);
        } catch {
          sendJson(res, 400, { error: 'Invalid JSON payload' });
        }
        return;
      }

      if (url === '/api/feedback' && req.method === 'POST') {
        try {
          const body = await readJsonBody(req);
          const result = await handleFeedback(body, env);
          sendJson(res, result.status, result.data);
        } catch {
          sendJson(res, 400, { error: 'Invalid JSON payload' });
        }
        return;
      }

      sendJson(res, 404, { error: 'API route not found' });
    });
  };

  return {
    name: 'unmute-local-api',
    configureServer(server) {
      attachMiddleware(server.middlewares);
    },
    configurePreviewServer(server) {
      attachMiddleware(server.middlewares);
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  return {
    plugins: [react(), tailwindcss(), unmuteApiPlugin(env)],
    build: {
      // Keep the 3D engine cacheable across changes to streets and scenery.
      rollupOptions: { output: { manualChunks: { three: ['three'] } } },
    },
  };
});
