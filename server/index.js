import 'dotenv/config';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import multer from 'multer';
import { PinataSDK } from 'pinata-web3';

const DEFAULT_PORT = 3000;
const MAX_FILE_SIZE = 20 * 1024 * 1024;
const SUPPORTED_CHAIN_IDS = new Set([1, 31337]);

/**
 * Build the HTTP application without opening a port. This makes the API easy
 * to exercise in automated tests and keeps secrets in server-side config.
 */
export function createApp(options = {}) {
  const pinataJwt = options.pinataJwt ?? process.env.PINATA_JWT ?? '';
  const gateway = options.gateway ?? process.env.PINATA_GATEWAY ?? '';
  const allowedOrigin = options.allowedOrigin ?? process.env.ALLOWED_ORIGIN ?? '';
  const networkName = options.networkName ?? process.env.NETWORK_NAME ?? 'mainnet';
  const chainId = Number(options.chainId ?? process.env.CHAIN_ID ?? 1);
  const pinataFactory = options.pinataFactory ?? ((config) => new PinataSDK(config));

  if (!SUPPORTED_CHAIN_IDS.has(chainId)) {
    throw new Error('Unsupported CHAIN_ID. Use 1 for Mainnet or 31337 for local Hardhat.');
  }
  if ((chainId === 1 && networkName !== 'mainnet') ||
      (chainId === 31337 && networkName !== 'hardhat-local')) {
    throw new Error('NETWORK_NAME and CHAIN_ID do not describe the same supported network.');
  }

  const app = express();
  if (allowedOrigin.trim()) {
    const origins = allowedOrigin.split(',').map((value) => value.trim()).filter(Boolean);
    app.use(cors({ origin: origins.includes('*') ? true : origins }));
  }
  app.use(express.json({ limit: '1mb' }));
  app.use(express.static('public'));

  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: MAX_FILE_SIZE, files: 1 },
    fileFilter: (_req, file, callback) => {
      const supported = [
        'image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/svg+xml'
      ].includes(file.mimetype);
      callback(supported ? null : new Error('Unsupported image type'), supported);
    }
  });

  function requirePinata(_req, res, next) {
    if (!pinataJwt) {
      return res.status(503).json({
        error: 'IPFS uploads are not configured. Add PINATA_JWT to the server environment.'
      });
    }
    return next();
  }

  function createPinataClient() {
    return pinataFactory({
      pinataJwt,
      pinataGateway: gateway || undefined
    });
  }

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      app: 'Mintora',
      uploadsConfigured: Boolean(pinataJwt),
      network: networkName,
      chainId
    });
  });

  app.post('/api/upload', requirePinata, upload.single('file'), async (req, res, next) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: 'Please select an image file.' });
      }
      const file = new File([req.file.buffer], req.file.originalname, {
        type: req.file.mimetype
      });
      const result = await createPinataClient().upload.file(file);
      if (!result?.IpfsHash) {
        throw new Error('IPFS provider did not return a content identifier.');
      }
      return res.json({
        cid: result.IpfsHash,
        url: 'ipfs://' + result.IpfsHash,
        gatewayUrl: gateway ? 'https://' + gateway + '/ipfs/' + result.IpfsHash : null
      });
    } catch (error) {
      return next(error);
    }
  });

  app.post('/api/metadata', requirePinata, async (req, res, next) => {
    try {
      const { name, description, image, attributes = [] } = req.body || {};
      if (typeof name !== 'string' || !name.trim() || name.length > 100) {
        return res.status(400).json({ error: 'A name of at most 100 characters is required.' });
      }
      if (typeof description !== 'string' || !description.trim() || description.length > 2000) {
        return res.status(400).json({ error: 'A description of at most 2,000 characters is required.' });
      }
      if (typeof image !== 'string' || !image.startsWith('ipfs://')) {
        return res.status(400).json({ error: 'Upload an image to IPFS first.' });
      }
      if (!Array.isArray(attributes) || attributes.length > 30) {
        return res.status(400).json({ error: 'Attributes must be an array of up to 30 items.' });
      }
      if (attributes.some((item) => !item || typeof item !== 'object' || Array.isArray(item))) {
        return res.status(400).json({ error: 'Each attribute must be an object.' });
      }

      const safeAttributes = attributes.map((item) => ({
        trait_type: String(item.trait_type || '').trim().slice(0, 40),
        value: String(item.value || '').trim().slice(0, 100)
      })).filter((item) => item.trait_type && item.value);
      const metadata = {
        name: name.trim(),
        description: description.trim(),
        image,
        attributes: safeAttributes
      };
      const file = new File(
        [JSON.stringify(metadata, null, 2)],
        'metadata.json',
        { type: 'application/json' }
      );
      const result = await createPinataClient().upload.file(file);
      if (!result?.IpfsHash) {
        throw new Error('IPFS provider did not return a content identifier.');
      }
      return res.json({
        cid: result.IpfsHash,
        tokenUri: 'ipfs://' + result.IpfsHash
      });
    } catch (error) {
      return next(error);
    }
  });

  app.use((error, _req, res, _next) => {
    const tooLarge = error?.code === 'LIMIT_FILE_SIZE';
    const badUpload = error?.message === 'Unsupported image type' ||
      error?.name === 'MulterError';
    const status = tooLarge ? 413 : (badUpload ? 400 : 500);
    if (status === 500) console.error('Mintora API error:', error);
    const message = tooLarge
      ? 'Image exceeds the 20 MB limit.'
      : badUpload
        ? 'Invalid upload. Use one PNG, JPG, WEBP, GIF or SVG image up to 20 MB.'
        : 'Unexpected server error. Check the server logs for details.';
    res.status(status).json({ error: message });
  });

  return app;
}

// Only listen when this module is executed directly. Imports in tests do not
// start an unexpected background server.
const isDirectRun = process.argv[1] &&
  fileURLToPath(import.meta.url) === resolve(process.argv[1]);
if (isDirectRun) {
  const port = Number(process.env.PORT || DEFAULT_PORT);
  createApp().listen(port, () => {
    console.log('Mintora listening on :' + port);
  });
}
