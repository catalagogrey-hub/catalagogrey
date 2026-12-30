import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const distDir = path.join(__dirname, 'dist');
const indexHtml = path.join(distDir, 'index.html');

app.disable('x-powered-by');

app.get('/health', (_req, res) => {
  res.status(200).json({ status: 'ok' });
});

if (fs.existsSync(distDir)) {
  app.use(
    '/assets',
    express.static(path.join(distDir, 'assets'), {
      maxAge: '1y',
      immutable: true,
    })
  );

  app.use(
    '/src/assets',
    express.static(path.join(distDir, 'src/assets'), {
      maxAge: '7d',
    })
  );

  app.use(
    express.static(distDir, {
      index: false,
      maxAge: '1h',
    })
  );
}

app.get('*', (req, res) => {
  if (req.path.startsWith('/assets/') || req.path.startsWith('/src/assets/')) {
    res.status(404).end();
    return;
  }

  if (fs.existsSync(indexHtml)) {
    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(indexHtml);
    return;
  }

  res
    .status(503)
    .send('App build not found. Run "npm run build" before starting the server.');
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Grey Beauty server running on port ${PORT}`);
});
