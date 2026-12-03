import test from 'node:test';
import assert from 'node:assert/strict';
import {
  connectInjectedWallet,
  ensureConfiguredNetwork
} from '../public/wallet.js';

const ACCOUNT = '0x1111111111111111111111111111111111111111';

function makeWalletHarness(initialChainId = 1n, addChainFallback = false) {
  let chainId = initialChainId;
  const calls = [];
  class MockBrowserProvider {
    constructor(rawProvider) { this.rawProvider = rawProvider; }
    async send(method, params) {
      calls.push({ method, params });
      if (method === 'eth_requestAccounts') return [ACCOUNT];
      return null;
    }
    async getSigner() { return { getAddress: async () => ACCOUNT }; }
    async getNetwork() { return { chainId }; }
  }
  const rawProvider = {
    async request({ method, params }) {
      calls.push({ method, params });
      if (method === 'wallet_switchEthereumChain') {
        if (addChainFallback) {
          const error = new Error('Unknown chain');
          error.code = 4902;
          throw error;
        }
        chainId = BigInt(parseInt(params[0].chainId, 16));
        return null;
      }
      if (method === 'wallet_addEthereumChain') {
        chainId = BigInt(parseInt(params[0].chainId, 16));
        return null;
      }
      throw new Error('Unexpected wallet RPC method: ' + method);
    }
  };
  return {
    ethersApi: { BrowserProvider: MockBrowserProvider },
    rawProvider,
    calls,
    get chainId() { return chainId; }
  };
}

test('connects an injected wallet and returns its account', async () => {
  const harness = makeWalletHarness();
  const session = await connectInjectedWallet(harness);
  assert.equal(session.address, ACCOUNT);
  assert.ok(session.provider);
  assert.ok(session.signer);
  assert.equal(harness.calls[0].method, 'eth_requestAccounts');
});

test('does not request a network change when wallet is already on target chain', async () => {
  const harness = makeWalletHarness(31337n);
  const session = await connectInjectedWallet(harness);
  const result = await ensureConfiguredNetwork({
    ...harness, ...session, chainId: 31337
  });
  assert.equal(result.provider, session.provider);
  assert.equal(harness.calls.filter((call) => call.method === 'wallet_switchEthereumChain').length, 0);
});

test('switches an injected wallet to the local Hardhat chain', async () => {
  const harness = makeWalletHarness(1n);
  const session = await connectInjectedWallet(harness);
  const result = await ensureConfiguredNetwork({
    ...harness, ...session, chainId: 31337
  });
  assert.equal(harness.chainId, 31337n);
  assert.ok(result.provider);
  assert.ok(harness.calls.some((call) => call.method === 'wallet_switchEthereumChain'));
});

test('adds the local Hardhat chain when the wallet does not know it', async () => {
  const harness = makeWalletHarness(1n, true);
  const session = await connectInjectedWallet(harness);
  await ensureConfiguredNetwork({
    ...harness, ...session, chainId: 31337
  });
  const addCall = harness.calls.find((call) => call.method === 'wallet_addEthereumChain');
  assert.ok(addCall);
  assert.equal(addCall.params[0].rpcUrls[0], 'http://127.0.0.1:8545');
  assert.equal(harness.chainId, 31337n);
});

test('rejects networks outside the supported list', async () => {
  const harness = makeWalletHarness();
  const session = await connectInjectedWallet(harness);
  await assert.rejects(
    ensureConfiguredNetwork({ ...harness, ...session, chainId: 11155111 }),
    /unsupported network/i
  );
});
