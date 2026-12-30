import express from 'express';
import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const distDir = path.join(__dirname, 'dist');
const indexHtml = path.join(distDir, 'index.html');

const gzipCache = new Map();

function serveGzippedStatic(filePath, contentType, cacheControl, req, res) {
  const acceptsGzip = /\bgzip\b/.test(req.headers['accept-encoding'] || '');
  res.setHeader('Content-Type', contentType);
  res.setHeader('Cache-Control', cacheControl);
  res.setHeader('Vary', 'Accept-Encoding');

  if (!acceptsGzip) {
    res.sendFile(filePath);
    return;
  }

  let cached = gzipCache.get(filePath);
  if (!cached) {
    const raw = fs.readFileSync(filePath);
    cached = zlib.gzipSync(raw, { level: 6 });
    gzipCache.set(filePath, cached);
  }
  res.setHeader('Content-Encoding', 'gzip');
  res.setHeader('Content-Length', cached.length);
  res.end(cached);
}

app.disable('x-powered-by');

app.get('/health', (_req, res) => {
  res.status(200).json({ status: 'ok' });
});

if (fs.existsSync(distDir)) {
  // Serve gzipped JS/CSS bundles with long immutable cache headers
  app.use('/assets', (req, res, next) => {
    if (req.method !== 'GET' || !/\.(js|css|svg|json)$/.test(req.path)) {
      next();
      return;
    }
    const candidate = path.normalize(path.join(distDir, 'assets', req.path));
    if (
      !candidate.startsWith(path.join(distDir, 'assets')) ||
      !fs.existsSync(candidate)
    ) {
      next();
      return;
    }
    const ext = path.extname(candidate);
    const mime =
      ext === '.js'
        ? 'application/javascript; charset=utf-8'
        : ext === '.css'
        ? 'text/css; charset=utf-8'
        : ext === '.svg'
        ? 'image/svg+xml'
        : 'application/json; charset=utf-8';
    serveGzippedStatic(
      candidate,
      mime,
      'public, max-age=31536000, immutable',
      req,
      res
    );
  });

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
      maxAge: '30d',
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
    serveGzippedStatic(
      indexHtml,
      'text/html; charset=utf-8',
      'no-cache',
      req,
      res
    );
    return;
  }

  res
    .status(503)
    .send('App build not found. Run "npm run build" before starting the server.');
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Grey Beauty server running on port ${PORT}`);
});
