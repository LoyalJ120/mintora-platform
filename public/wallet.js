const LOCAL_CHAIN = {
  chainId: '0x7a69',
  chainName: 'Hardhat Local',
  nativeCurrency: { name: 'Test Ether', symbol: 'ETH', decimals: 18 },
  rpcUrls: ['http://127.0.0.1:8545']
};

export async function connectInjectedWallet({ ethersApi, rawProvider }) {
  if (!ethersApi?.BrowserProvider || !rawProvider?.request) {
    throw new Error('An EIP-1193 wallet provider is required.');
  }
  const provider = new ethersApi.BrowserProvider(rawProvider, 'any');
  await provider.send('eth_requestAccounts', []);
  const signer = await provider.getSigner();
  const address = await signer.getAddress();
  if (!address) throw new Error('The wallet did not return an account.');
  return { provider, signer, address };
}

export async function ensureConfiguredNetwork({
  ethersApi, rawProvider, provider, signer, chainId
}) {
  const expectedChainId = BigInt(chainId);
  if (expectedChainId !== 1n && expectedChainId !== 31337n) {
    throw new Error('Mintora is configured for an unsupported network.');
  }
  const currentNetwork = await provider.getNetwork();
  if (currentNetwork.chainId === expectedChainId) return { provider, signer };

  try {
    await rawProvider.request({
      method: 'wallet_switchEthereumChain',
      params: [{ chainId: expectedChainId === 1n ? '0x1' : LOCAL_CHAIN.chainId }]
    });
  } catch (error) {
    if (error?.code === 4902 && expectedChainId === 31337n) {
      await rawProvider.request({
        method: 'wallet_addEthereumChain',
        params: [LOCAL_CHAIN]
      });
    } else if (error?.code === 4902) {
      throw new Error('Add Ethereum Mainnet to your wallet, then try again.');
    } else if (error?.code === 4001) {
      throw new Error('Network switch was rejected in your wallet.');
    } else {
      throw error;
    }
  }

  const nextProvider = new ethersApi.BrowserProvider(rawProvider, 'any');
  const nextNetwork = await nextProvider.getNetwork();
  if (nextNetwork.chainId !== expectedChainId) {
    throw new Error('Your wallet is still connected to a different network.');
  }
  const nextSigner = await nextProvider.getSigner();
  return { provider: nextProvider, signer: nextSigner };
}
