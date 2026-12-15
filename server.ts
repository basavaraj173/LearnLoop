import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { getDatabase } from './server/db.ts';
import { ensureSeededDatabase } from './server/seed.ts';
import { createApiRouter } from './server/routes.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Trust reverse proxy in hosted / Cloud Run / iframe environments so req.secure & X-Forwarded-* work
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '1mb' }));

  const db = await getDatabase();
  await ensureSeededDatabase(db);

  app.use('/api', createApiRouter());

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`LearnLoop server listening on http://localhost:${PORT} (storage: ${db.mode})`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start LearnLoop server:', err);
  process.exit(1);
});
