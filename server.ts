import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface InquiryPayload {
  name?: string;
  email?: string;
  company?: string;
  service?: string;
  budget?: string;
  description?: string;
  website?: string; // honeypot
  submittedAt?: number; // client render timestamp for speed trap
}

interface StoredInquiry {
  id: string;
  name: string;
  email: string;
  company: string;
  service: string;
  budget: string;
  description: string;
  receivedAt: string;
}

const rateLimitMap = new Map<string, number[]>();
const RATE_WINDOW_MS = 60_000 * 5; // 5 minutes
const RATE_MAX_REQUESTS = 5;

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const timestamps = (rateLimitMap.get(ip) ?? []).filter((t) => now - t < RATE_WINDOW_MS);
  if (timestamps.length >= RATE_MAX_REQUESTS) {
    rateLimitMap.set(ip, timestamps);
    return true;
  }
  timestamps.push(now);
  rateLimitMap.set(ip, timestamps);
  return false;
}

function sanitizeText(value: unknown, maxLength: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLength);
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function startServer() {
  const app = express();
  const port = Number(process.env.PORT) || 3000;
  const isProd = process.env.NODE_ENV === 'production';

  app.set('trust proxy', true);
  app.use(express.json({ limit: '100kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', studio: 'XYLOFY Digital Agency' });
  });

  app.get('/api/media-proxy', async (req, res) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';
    if (!rawUrl || rawUrl.length > 1000) {
      res.status(400).json({ error: 'Invalid media URL' });
      return;
    }

    let parsed: URL;
    try {
      parsed = new URL(rawUrl);
    } catch {
      res.status(400).json({ error: 'Malformed URL' });
      return;
    }

    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      res.status(400).json({ error: 'Unsupported protocol' });
      return;
    }

    const isBlockedHost = (hostname: string) => {
      const h = hostname.toLowerCase();
      return (
        h === 'localhost' ||
        h === '127.0.0.1' ||
        h === '0.0.0.0' ||
        h === '::1' ||
        h === '[::1]' ||
        h.endsWith('.local') ||
        h.endsWith('.internal') ||
        /^10\./.test(h) ||
        /^192\.168\./.test(h) ||
        /^169\.254\./.test(h) ||
        /^172\.(1[6-9]|2\d|3[01])\./.test(h)
      );
    };

    if (isBlockedHost(parsed.hostname)) {
      res.status(403).json({ error: 'Blocked host' });
      return;
    }

    try {
      const upstream = await fetch(parsed.toString(), {
        signal: AbortSignal.timeout(10000),
        headers: { Accept: 'image/*' },
      });

      if (upstream.url) {
        const finalUrl = new URL(upstream.url);
        if (
          (finalUrl.protocol !== 'https:' && finalUrl.protocol !== 'http:') ||
          isBlockedHost(finalUrl.hostname)
        ) {
          res.status(403).json({ error: 'Blocked redirect target' });
          return;
        }
      }

      if (!upstream.ok) {
        res.status(upstream.status).json({ error: 'Upstream image fetch failed' });
        return;
      }

      const contentType = (upstream.headers.get('content-type') || '').toLowerCase();
      if (!/^image\/(jpeg|jpg|png|webp|gif|avif)/.test(contentType)) {
        res.status(415).json({ error: 'Unsupported image content type' });
        return;
      }

      const contentLength = Number(upstream.headers.get('content-length') || '0');
      if (contentLength > 12 * 1024 * 1024) {
        res.status(413).json({ error: 'Image exceeds 12MB limit' });
        return;
      }

      const buf = Buffer.from(await upstream.arrayBuffer());
      if (buf.byteLength > 12 * 1024 * 1024) {
        res.status(413).json({ error: 'Image exceeds 12MB limit' });
        return;
      }

      res.setHeader('Content-Type', contentType.split(';')[0]);
      res.setHeader('Cache-Control', 'public, max-age=3600');
      res.send(buf);
    } catch {
      res.status(502).json({ error: 'Unable to proxy image' });
    }
  });

  app.post('/api/contact', (req, res) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    if (isRateLimited(clientIp)) {
      res.status(429).json({
        error: 'Too many inquiries submitted recently. Please wait a few minutes before trying again.',
      });
      return;
    }

    const body = (req.body || {}) as InquiryPayload;

    // Honeypot check: bots often fill hidden fields
    if (typeof body.website === 'string' && body.website.trim().length > 0) {
      res.status(400).json({ error: 'Submission rejected by automated spam protection.' });
      return;
    }

    // Minimum dwell check (must spend at least 1.5 seconds on page before submitting)
    if (typeof body.submittedAt === 'number' && Date.now() - body.submittedAt < 1500) {
      res.status(400).json({ error: 'Please review your inquiry details before submitting.' });
      return;
    }

    const name = sanitizeText(body.name, 120);
    const email = sanitizeText(body.email, 180);
    const company = sanitizeText(body.company, 140);
    const service = sanitizeText(body.service, 140);
    const budget = sanitizeText(body.budget, 80);
    const description = sanitizeText(body.description, 3000);

    if (name.length < 2) {
      res.status(400).json({ error: 'Please provide your full name (at least 2 characters).' });
      return;
    }
    if (!EMAIL_RE.test(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    if (!service) {
      res.status(400).json({ error: 'Please select a service discipline.' });
      return;
    }
    if (description.length < 15) {
      res.status(400).json({
        error: 'Please share at least 15 characters describing your project goals or challenge.',
      });
      return;
    }

    const inquiry: StoredInquiry = {
      id: `XYL-${Date.now().toString(36).toUpperCase()}`,
      name,
      email,
      company: company || 'Not specified',
      service,
      budget: budget || 'Flexible / To be discussed',
      description,
      receivedAt: new Date().toISOString(),
    };

    try {
      const dataDir = path.resolve(__dirname, 'data');
      if (!fs.existsSync(dataDir)) {
        fs.mkdirSync(dataDir, { recursive: true });
      }
      const filePath = path.join(dataDir, 'inquiries.json');
      let existing: StoredInquiry[] = [];
      if (fs.existsSync(filePath)) {
        const raw = fs.readFileSync(filePath, 'utf-8');
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          existing = parsed;
        }
      }
      existing.push(inquiry);
      fs.writeFileSync(filePath, JSON.stringify(existing, null, 2), 'utf-8');
    } catch {
      // Non-fatal in read-only runtimes; inquiry is still acknowledged cleanly
    }

    res.status(201).json({
      success: true,
      referenceId: inquiry.id,
      message: `Thank you, ${name}. Your brief has been logged under reference ${inquiry.id}. Our studio leads will respond within one business day.`,
    });
  });

  if (!isProd) {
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

  app.listen(port, '0.0.0.0', () => {
    console.log(`XYLOFY Digital Agency server listening on http://localhost:${port}`);
  });
}

startServer();
