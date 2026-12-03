import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import multer from 'multer';
import { PinataSDK } from 'pinata-web3';

const app = express();
const port = Number(process.env.PORT || 3000);
const pinataJwt = process.env.PINATA_JWT;
const gateway = process.env.PINATA_GATEWAY || '';
const allowedOrigin = process.env.ALLOWED_ORIGIN || '*';

app.set('trust proxy', 1);
const allowedOrigins = allowedOrigin.split(',').map(s => s.trim()).filter(Boolean);
if (allowedOrigins.length) app.use(cors({ origin: allowedOrigins }));
app.use(express.json({ limit: '1mb' }));
app.use(express.static('public'));

function createRateLimiter(maxRequests, windowMs) {
  const buckets = new Map();
  return (req, res, next) => {
    const now = Date.now();
    const key = req.ip || req.socket.remoteAddress || 'unknown';
    let bucket = buckets.get(key);
    if (!bucket || now - bucket.startedAt >= windowMs) bucket = { startedAt: now, count: 0 };
    bucket.count += 1;
    buckets.set(key, bucket);
    if (buckets.size > 5000) {
      for (const [ip, item] of buckets) {
        if (now - item.startedAt >= windowMs) buckets.delete(ip);
        if (buckets.size <= 4000) break;
      }
    }
    if (bucket.count > maxRequests) {
      return res.status(429).json({ error: 'Too many requests. Please wait a few minutes and try again.' });
    }
    next();
  };
}

const uploadRateLimit = createRateLimiter(20, 15 * 60 * 1000);
const metadataRateLimit = createRateLimiter(30, 15 * 60 * 1000);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 20 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => {
    const ok = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'].includes(file.mimetype);
    cb(ok ? null : new Error('Unsupported image type'), ok);
  }
});

function requirePinata(_req, res, next) {
  if (!pinataJwt) return res.status(503).json({ error: 'IPFS uploads are not configured yet. Add PINATA_JWT to the server environment.' });
  next();
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, app: 'Mintora', uploadsConfigured: Boolean(pinataJwt), network: 'mainnet', chainId: 1 });
});

app.post('/api/upload', uploadRateLimit, requirePinata, upload.single('file'), async (req, res, next) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'Please select an image file.' });
    const pinata = new PinataSDK({ pinataJwt, pinataGateway: gateway || undefined });
    const blob = new Blob([req.file.buffer], { type: req.file.mimetype });
    const result = await pinata.upload.file(new File([blob], req.file.originalname, { type: req.file.mimetype }));
    if (!result?.IpfsHash) throw new Error('IPFS provider did not return a content identifier.');
    res.json({ cid: result.IpfsHash, url: `ipfs://${result.IpfsHash}`, gatewayUrl: gateway ? `https://${gateway}/ipfs/${result.IpfsHash}` : null });
  } catch (error) { next(error); }
});

app.post('/api/metadata', metadataRateLimit, requirePinata, async (req, res, next) => {
  try {
    const { name, description, image, attributes = [] } = req.body || {};
    if (!name || typeof name !== 'string' || name.length > 100) return res.status(400).json({ error: 'A name of at most 100 characters is required.' });
    if (!description || typeof description !== 'string' || description.length > 2000) return res.status(400).json({ error: 'A description of at most 2,000 characters is required.' });
    if (!image || typeof image !== 'string' || !image.startsWith('ipfs://')) return res.status(400).json({ error: 'Upload an image to IPFS first.' });
    if (!Array.isArray(attributes) || attributes.length > 30) return res.status(400).json({ error: 'Attributes must be an array of up to 30 items.' });
    const safeAttributes = attributes.filter(a => a && typeof a === 'object' && !Array.isArray(a)).map(a => ({
      trait_type: String(a.trait_type || '').slice(0, 40),
      value: String(a.value || '').slice(0, 100)
    })).filter(a => a.trait_type && a.value);
    const pinata = new PinataSDK({ pinataJwt, pinataGateway: gateway || undefined });
    const file = new File([JSON.stringify({ name, description, image, attributes: safeAttributes }, null, 2)], 'metadata.json', { type: 'application/json' });
    const result = await pinata.upload.file(file);
    if (!result?.IpfsHash) throw new Error('IPFS provider did not return a content identifier.');
    res.json({ cid: result.IpfsHash, tokenUri: `ipfs://${result.IpfsHash}` });
  } catch (error) { next(error); }
});

app.use((err, _req, res, _next) => {
  const status = err?.code === 'LIMIT_FILE_SIZE' ? 413 : 500;
  res.status(status).json({ error: status === 413 ? 'Image exceeds the 20 MB limit.' : (err?.message || 'Unexpected server error') });
});

app.listen(port, () => console.log(`Mintora listening on :${port}`));
