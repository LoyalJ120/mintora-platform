import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createApp } from '../server/index.js';

function makePinataMock() {
  const uploads = [];
  const pinataFactory = () => ({
    upload: {
      public: {
        file: async (file) => {
          uploads.push({
            name: file.name,
            type: file.type,
            text: await file.text()
          });
          return { cid: 'bafy-test-' + uploads.length };
        }
      }
    }
  });
  return { uploads, pinataFactory };
}

async function withServer(app, callback) {
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const origin = 'http://127.0.0.1:' + server.address().port;
  try {
    await callback(origin);
  } finally {
    server.closeAllConnections?.();
    await new Promise((resolve) => server.close(resolve));
  }
}

test('health reports the configured local chain without exposing secrets', async () => {
  const app = createApp({
    pinataJwt: 'test-only-secret',
    networkName: 'hardhat-local',
    chainId: 31337
  });
  await withServer(app, async (origin) => {
    const response = await fetch(origin + '/api/health');
    const body = await response.json();
    assert.equal(response.status, 200);
    assert.equal(body.ok, true);
    assert.equal(body.uploadsConfigured, true);
    assert.equal(body.network, 'hardhat-local');
    assert.equal(body.chainId, 31337);
    assert.equal(JSON.stringify(body).includes('test-only-secret'), false);
  });
});

test('upload stores an image through the injected Pinata client', async () => {
  const mock = makePinataMock();
  const app = createApp({ pinataJwt: 'test-only-secret', pinataFactory: mock.pinataFactory });
  await withServer(app, async (origin) => {
    const form = new FormData();
    form.set('file', new Blob(['fake image bytes'], { type: 'image/png' }), 'art.png');
    const response = await fetch(origin + '/api/upload', { method: 'POST', body: form });
    const body = await response.json();
    assert.equal(response.status, 200);
    assert.equal(body.cid, 'bafy-test-1');
    assert.equal(body.url, 'ipfs://bafy-test-1');
    assert.equal(mock.uploads.length, 1);
    assert.equal(mock.uploads[0].name, 'art.png');
  });
});

test('upload rejects unsupported file types', async () => {
  const mock = makePinataMock();
  const app = createApp({ pinataJwt: 'test-only-secret', pinataFactory: mock.pinataFactory });
  await withServer(app, async (origin) => {
    const form = new FormData();
    form.set('file', new Blob(['not an image'], { type: 'text/plain' }), 'notes.txt');
    const response = await fetch(origin + '/api/upload', { method: 'POST', body: form });
    const body = await response.json();
    assert.equal(response.status, 400);
    assert.match(body.error, /invalid upload/i);
    assert.equal(mock.uploads.length, 0);
  });
});

test('IPFS upload is disabled when PINATA_JWT is not configured', async () => {
  const app = createApp({ pinataJwt: '' });
  await withServer(app, async (origin) => {
    const form = new FormData();
    form.set('file', new Blob(['fake image bytes'], { type: 'image/png' }), 'art.png');
    const response = await fetch(origin + '/api/upload', { method: 'POST', body: form });
    const body = await response.json();
    assert.equal(response.status, 503);
    assert.match(body.error, /not configured/i);
  });
});

test('metadata validation rejects non-IPFS image URLs', async () => {
  const mock = makePinataMock();
  const app = createApp({ pinataJwt: 'test-only-secret', pinataFactory: mock.pinataFactory });
  await withServer(app, async (origin) => {
    const response = await fetch(origin + '/api/metadata', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        name: 'Test NFT',
        description: 'Description',
        image: 'https://example.com/image.png',
        attributes: []
      })
    });
    const body = await response.json();
    assert.equal(response.status, 400);
    assert.match(body.error, /upload an image to ipfs/i);
    assert.equal(mock.uploads.length, 0);
  });
});

test('metadata is normalized and stored through the injected Pinata client', async () => {
  const mock = makePinataMock();
  const app = createApp({ pinataJwt: 'test-only-secret', pinataFactory: mock.pinataFactory });
  await withServer(app, async (origin) => {
    const response = await fetch(origin + '/api/metadata', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        name: '  Test NFT  ',
        description: '  A description  ',
        image: 'ipfs://bafy-image',
        attributes: [
          { trait_type: '  Color  ', value: '  Purple  ' },
          { trait_type: '', value: 'Ignored' }
        ]
      })
    });
    const body = await response.json();
    const metadata = JSON.parse(mock.uploads[0].text);
    assert.equal(response.status, 200);
    assert.equal(body.tokenUri, 'ipfs://bafy-test-1');
    assert.equal(metadata.name, 'Test NFT');
    assert.equal(metadata.description, 'A description');
    assert.deepEqual(metadata.attributes, [{ trait_type: 'Color', value: 'Purple' }]);
  });
});
