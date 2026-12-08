import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { handleChatRequest, validateChatPayload } from './server/geminiChat.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3050;

app.disable('x-powered-by');
app.use(express.json({ limit: '16kb' }));

// Security headers for static & API responses
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  next();
});

// Block direct exposure of private server files, env files, and node_modules
app.use((req, res, next) => {
  const blocked = /^\/(\.env|\.git|server\.js|server\/|scripts\/|package(-lock)?\.json|netlify\.toml|netlify\/|!DOCTYPE)/i;
  if (blocked.test(req.path)) {
    return res.status(404).end();
  }
  return next();
});

app.get('/api/health', (_req, res) => {
  const key = (process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || '').trim();
  res.json({
    ok: true,
    geminiConfigured: Boolean(key && !key.includes('your_gemini_api_key_here'))
  });
});

app.post('/api/chat', async (req, res) => {
  const validation = validateChatPayload(req.body);
  if (!validation.ok) {
    return res.status(validation.status).json({ error: validation.error });
  }

  const clientKey = req.ip || req.headers['x-forwarded-for'] || 'local';
  const result = await handleChatRequest({
    message: validation.message,
    history: validation.history,
    clientKey
  });
  return res.status(result.status).json(result.payload);
});

app.get('/resume', (_req, res) => {
  res.sendFile(path.join(__dirname, 'resume.html'));
});

app.use(express.static(__dirname, { extensions: ['html'] }));

app.listen(PORT, () => {
  console.log(`Portfolio server running at http://localhost:${PORT}`);
});
