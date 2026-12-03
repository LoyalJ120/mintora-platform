const $ = (id) => document.getElementById(id);
const FACTORY_ADDRESS = '0x1c66e9e1c448f4714fe7cf6281072477e7baa044';
let provider, rawWalletProvider, signer, walletAddress, selectedFile, previewObjectUrl;
let walletConnectSession = false;
let uploadsConfigured = false;
let collections = [];

const statusBox = $('status');
const factoryAbi = [
  'function createCollection(string name, string symbol) external returns (address)',
  'function creatorCollectionCount(address creator) external view returns (uint256)',
  'function creatorCollectionAt(address creator, uint256 index) external view returns (address)',
  'event CollectionCreated(address indexed creator, address indexed collection, string name, string symbol)'
];
const collectionAbi = [
  'function safeMint(address to, string uri) external returns (uint256)',
  'function owner() external view returns (address)',
  'function name() external view returns (string)',
  'function symbol() external view returns (string)',
  'event Transfer(address indexed from, address indexed to, uint256 indexed tokenId)'
];

$('factoryAddress').textContent = FACTORY_ADDRESS;

function showStatus(message, type = '') {
  statusBox.textContent = message;
  statusBox.className = 'status show ' + type;
}
function hideStatus() { statusBox.className = 'status'; }
function validAddress(value) { return window.ethers?.isAddress(value); }
function shortAddress(value) { return value ? value.slice(0, 6) + '…' + value.slice(-4) : 'Your wallet'; }

function setNoCollection(message) {
  $('collectionSelect').innerHTML = '';
  const option = new Option('Select or create a collection', '');
  $('collectionSelect').add(option);
  $('collectionSelect').disabled = true;
  $('contractAddress').value = '';
  $('collectionStatus').textContent = message;
  validateForm();
}

async function loadCreatorCollections(preferredAddress = '') {
  if (!provider || !walletAddress) {
    setNoCollection('Connect your wallet to load your collections.');
    return;
  }

  const network = await provider.getNetwork();
  if (network.chainId !== 1n) {
    setNoCollection('Switch to Ethereum Mainnet to load your collections.');
    return;
  }

  const code = await provider.getCode(FACTORY_ADDRESS);
  if (!code || code === '0x') {
    throw new Error('Mintora Factory was not found at the configured Mainnet address. Contact Mintora support.');
  }

  const factory = new ethers.Contract(FACTORY_ADDRESS, factoryAbi, provider);
  const total = Number(await factory.creatorCollectionCount(walletAddress));
  if (!Number.isSafeInteger(total) || total < 0) throw new Error('Could not read your collection count.');

  collections = [];
  const first = Math.max(0, total - 100);
  for (let index = first; index < total; index += 1) {
    const address = await factory.creatorCollectionAt(walletAddress, index);
    const collection = new ethers.Contract(address, collectionAbi, provider);
    const [name, symbol, owner] = await Promise.all([
      collection.name(),
      collection.symbol(),
      collection.owner()
    ]);
    collections.push({
      address,
      name,
      symbol,
      canMint: owner.toLowerCase() === walletAddress.toLowerCase()
    });
  }

  const select = $('collectionSelect');
  select.innerHTML = '';
  if (!collections.length) {
    const option = new Option('No collection yet — create one below', '');
    select.add(option);
    select.disabled = true;
    $('contractAddress').value = '';
    $('collectionStatus').textContent = 'Your wallet does not have a collection on this Factory yet. Create one below; it will belong to your wallet.';
    validateForm();
    return;
  }

  const placeholder = new Option('Choose one of your collections', '');
  select.add(placeholder);
  for (const item of collections) {
    const label = item.name + ' (' + item.symbol + ') · ' + shortAddress(item.address)
      + (item.canMint ? '' : ' · ownership changed');
    const option = new Option(label, item.address);
    option.disabled = !item.canMint;
    select.add(option);
  }
  select.disabled = false;

  const selected = collections.find(item =>
    item.canMint && item.address.toLowerCase() === preferredAddress.toLowerCase()
  ) || [...collections].reverse().find(item => item.canMint);

  if (selected) {
    select.value = selected.address;
    $('contractAddress').value = selected.address;
    $('collectionStatus').textContent = collections.length + ' collection(s) found. Selected: ' + selected.name + '.';
  } else {
    select.value = '';
    $('contractAddress').value = '';
    $('collectionStatus').textContent = 'Collections found, but your connected wallet is not their current owner. Create a new collection to mint.';
  }
  validateForm();
}

async function syncConnectedWallet() {
  if (!rawWalletProvider) return;
  const accounts = await rawWalletProvider.request({ method: 'eth_accounts' });
  if (!accounts || !accounts.length) {
    walletAddress = null;
    signer = null;
    $('connectBtn').textContent = 'Connect wallet';
    $('disconnectBtn').hidden = true;
    $('creatorAddress').textContent = 'Your wallet';
    setNoCollection('Connect your wallet to load your collections.');
    validateCollectionForm();
    return;
  }

  provider = new ethers.BrowserProvider(rawWalletProvider, 'any');
  signer = await provider.getSigner();
  walletAddress = await signer.getAddress();
  $('connectBtn').textContent = shortAddress(walletAddress);
  $('disconnectBtn').hidden = false;
  $('creatorAddress').textContent = shortAddress(walletAddress);

  const network = await provider.getNetwork();
  if (network.chainId !== 1n) {
    setNoCollection('Switch to Ethereum Mainnet to load your collections.');
    showStatus('Wallet connected. Switch to Ethereum Mainnet before creating a collection or minting.', 'error');
  } else {
    await loadCreatorCollections();
    showStatus('Wallet connected: ' + walletAddress, 'success');
  }
  validateCollectionForm();
  validateForm();
}

function attachWalletEvents() {
  if (!rawWalletProvider || typeof rawWalletProvider.on !== 'function') return;
  rawWalletProvider.removeListener?.('accountsChanged', handleAccountsChanged);
  rawWalletProvider.removeListener?.('chainChanged', handleChainChanged);
  rawWalletProvider.removeListener?.('disconnect', handleProviderDisconnect);
  rawWalletProvider.on('accountsChanged', handleAccountsChanged);
  rawWalletProvider.on('chainChanged', handleChainChanged);
  rawWalletProvider.on('disconnect', handleProviderDisconnect);
}

async function handleAccountsChanged() {
  try {
    await syncConnectedWallet();
  } catch (error) {
    showStatus(error?.shortMessage || error?.message || 'Could not refresh the connected wallet.', 'error');
  }
}

async function handleChainChanged() {
  try {
    provider = new ethers.BrowserProvider(rawWalletProvider, 'any');
    await syncConnectedWallet();
  } catch (error) {
    showStatus(error?.shortMessage || error?.message || 'Could not refresh the selected network.', 'error');
  }
}

const REOWN_PROJECT_ID = '46c71e6923633504eb255fc27d74fea1';
async function connectWallet() {
  try {
    if (window.ethereum) {
      walletConnectSession = false;
      rawWalletProvider = window.ethereum;
      provider = new ethers.BrowserProvider(rawWalletProvider, 'any');
      await provider.send('eth_requestAccounts', []);
    } else {
      walletConnectSession = true;
      showStatus('Opening secure wallet connection…');
      const { EthereumProvider } = await import('https://esm.sh/@walletconnect/ethereum-provider@2.21.1');
      rawWalletProvider = await EthereumProvider.init({
        projectId: REOWN_PROJECT_ID,
        chains: [1],
        showQrModal: true,
        methods: ['eth_sendTransaction', 'personal_sign', 'eth_signTypedData', 'eth_signTypedData_v4'],
        events: ['chainChanged', 'accountsChanged'],
        metadata: {
          name: 'Mintora',
          description: 'Create and mint NFTs on Ethereum',
          url: window.location.origin,
          icons: [window.location.origin + '/favicon.ico']
        }
      });
      await rawWalletProvider.connect();
      provider = new ethers.BrowserProvider(rawWalletProvider, 'any');
    }
    attachWalletEvents();
    await syncConnectedWallet();
  } catch (error) {
    showStatus(error?.shortMessage || error?.message || 'Wallet connection was cancelled.', 'error');
  }
}
$('connectBtn').addEventListener('click', connectWallet);

$('disconnectBtn').addEventListener('click', async (event) => {
  event.preventDefault();
  const disconnectBtn = $('disconnectBtn');
  disconnectBtn.disabled = true;
  const activeProvider = rawWalletProvider;
  const wasWalletConnect = walletConnectSession;
  try {
    if (wasWalletConnect && activeProvider && typeof activeProvider.disconnect === 'function') {
      await activeProvider.disconnect();
    }
  } catch (error) {
    console.warn('Wallet session disconnect failed:', error);
  } finally {
    activeProvider?.removeListener?.('accountsChanged', handleAccountsChanged);
    activeProvider?.removeListener?.('chainChanged', handleChainChanged);
    provider = null;
    rawWalletProvider = null;
    signer = null;
    walletAddress = null;
    walletConnectSession = false;
    $('connectBtn').textContent = 'Connect wallet';
    $('disconnectBtn').hidden = true;
    $('creatorAddress').textContent = 'Your wallet';
    disconnectBtn.disabled = false;
    setNoCollection('Connect your wallet to load your collections.');
    validateCollectionForm();
    validateForm();
    showStatus('Disconnected from Mintora. To remove the site connection, use your wallet’s connected-sites settings.', 'success');
  }
});

function previewFile(file) {
  if (!file) return;
  const allowed = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'];
  if (!allowed.includes(file.type)) {
    showStatus('Unsupported image type. Choose PNG, JPG, WEBP or GIF.', 'error');
    return;
  }
  if (file.size > 20 * 1024 * 1024) {
    showStatus('Image exceeds the 20 MB limit.', 'error');
    return;
  }
  selectedFile = file;
  if (previewObjectUrl) URL.revokeObjectURL(previewObjectUrl);
  previewObjectUrl = URL.createObjectURL(file);
  $('preview').src = previewObjectUrl;
  $('preview').hidden = false;
  $('uploadPrompt').hidden = true;
  $('fileMeta').hidden = false;
  $('fileMeta').textContent = file.name + ' · ' + (file.size / 1024 / 1024).toFixed(2) + ' MB';
  $('cardArt').innerHTML = '';
  const image = document.createElement('img');
  image.src = previewObjectUrl;
  image.alt = 'NFT artwork preview';
  $('cardArt').append(image);
  validateForm();
  hideStatus();
}
$('artwork').addEventListener('change', event => previewFile(event.target.files?.[0]));
const dropzone = $('dropzone');
dropzone.addEventListener('dragover', event => {
  event.preventDefault();
  dropzone.style.borderColor = '#c7a7ff';
});
dropzone.addEventListener('dragleave', () => { dropzone.style.borderColor = ''; });
dropzone.addEventListener('drop', event => {
  event.preventDefault();
  dropzone.style.borderColor = '';
  previewFile(event.dataTransfer.files?.[0]);
});

$('nftName').addEventListener('input', () => {
  $('cardName').textContent = $('nftName').value || 'Your NFT name';
  validateForm();
});
$('description').addEventListener('input', () => {
  $('cardDesc').textContent = $('description').value || 'Your description will appear here once you add it.';
  $('descCount').textContent = $('description').value.length + ' / 2000';
  validateForm();
});
$('collectionName').addEventListener('input', validateCollectionForm);
$('collectionSymbol').addEventListener('input', validateCollectionForm);
$('collectionSelect').addEventListener('change', () => {
  $('contractAddress').value = $('collectionSelect').value;
  const selected = collections.find(item => item.address.toLowerCase() === $('collectionSelect').value.toLowerCase());
  if (selected) $('collectionStatus').textContent = 'Selected: ' + selected.name + ' (' + selected.symbol + ').';
  validateForm();
});

function validateCollectionForm() {
  const valid = !!walletAddress
    && !!validAddress(FACTORY_ADDRESS)
    && !!$('collectionName').value.trim()
    && $('collectionName').value.trim().length <= 100
    && !!$('collectionSymbol').value.trim()
    && $('collectionSymbol').value.trim().length <= 12;
  $('createCollectionBtn').disabled = !valid;
}
$('createCollectionBtn').addEventListener('click', async () => {
  validateCollectionForm();
  if ($('createCollectionBtn').disabled) return;
  const button = $('createCollectionBtn');
  button.disabled = true;
  try {
    await ensureMainnet();
    const code = await provider.getCode(FACTORY_ADDRESS);
    if (!code || code === '0x') throw new Error('Mintora Factory was not found at the configured Ethereum Mainnet address.');
    showStatus('Confirm collection creation in your wallet. You will pay Ethereum Mainnet gas.');
    const factory = new ethers.Contract(FACTORY_ADDRESS, factoryAbi, signer);
    const transaction = await factory.createCollection(
      $('collectionName').value.trim(),
      $('collectionSymbol').value.trim()
    );
    showStatus('Collection creation submitted. Waiting for Mainnet confirmation… ' + transaction.hash);
    const receipt = await transaction.wait();
    const iface = new ethers.Interface(factoryAbi);
    let collectionAddress = '';
    for (const log of receipt.logs) {
      try {
        const parsed = iface.parseLog(log);
        if (parsed?.name === 'CollectionCreated'
          && parsed.args.creator.toLowerCase() === walletAddress.toLowerCase()) {
          collectionAddress = parsed.args.collection;
          break;
        }
      } catch (_) {}
    }
    if (!collectionAddress) throw new Error('Transaction confirmed, but Mintora could not read the collection address from the event.');
    $('collectionName').value = '';
    $('collectionSymbol').value = '';
    await loadCreatorCollections(collectionAddress);
    showStatus('Collection created successfully: ' + collectionAddress + '. It is now selected for minting.', 'success');
  } catch (error) {
    showStatus(error?.shortMessage || error?.reason || error?.message || 'Collection creation failed.', 'error');
  } finally {
    validateCollectionForm();
  }
});

function addAttribute() {
  const row = document.createElement('div');
  row.className = 'attribute-row';
  const trait = document.createElement('input');
  trait.placeholder = 'Trait (e.g. Background)';
  trait.maxLength = 40;
  const value = document.createElement('input');
  value.placeholder = 'Value (e.g. Purple)';
  value.maxLength = 100;
  const remove = document.createElement('button');
  remove.type = 'button';
  remove.textContent = '×';
  remove.setAttribute('aria-label', 'Remove attribute');
  remove.onclick = () => row.remove();
  row.append(trait, value, remove);
  $('attributes').append(row);
}
$('addAttribute').addEventListener('click', addAttribute);

function validateForm() {
  const valid = !!uploadsConfigured
    && !!selectedFile
    && !!$('nftName').value.trim()
    && !!$('description').value.trim()
    && !!walletAddress
    && validAddress($('contractAddress').value.trim());
  $('mintBtn').disabled = !valid;
}
function getAttributes() {
  return [...document.querySelectorAll('.attribute-row')].map(row => {
    const inputs = row.querySelectorAll('input');
    return { trait_type: inputs[0].value.trim(), value: inputs[1].value.trim() };
  }).filter(attribute => attribute.trait_type && attribute.value);
}

async function ensureMainnet() {
  if (!rawWalletProvider || !provider) throw new Error('Connect your wallet first.');
  const network = await provider.getNetwork();
  if (network.chainId !== 1n) {
    try {
      await rawWalletProvider.request({
        method: 'wallet_switchEthereumChain',
        params: [{ chainId: '0x1' }]
      });
    } catch (error) {
      throw new Error(error.code === 4902
        ? 'Add Ethereum Mainnet to your wallet, then try again.'
        : 'Please switch your wallet to Ethereum Mainnet.');
    }
    provider = new ethers.BrowserProvider(rawWalletProvider, 'any');
    signer = await provider.getSigner();
    walletAddress = await signer.getAddress();
    $('connectBtn').textContent = shortAddress(walletAddress);
    $('creatorAddress').textContent = shortAddress(walletAddress);
  }
}

async function verifyCollectionOwner(collectionAddress) {
  if (!validAddress(collectionAddress)) throw new Error('Select one of your collections first.');
  const code = await provider.getCode(collectionAddress);
  if (!code || code === '0x') throw new Error('No NFT collection contract was found at the selected address on Ethereum Mainnet.');
  const collection = new ethers.Contract(collectionAddress, collectionAbi, provider);
  const owner = await collection.owner();
  if (owner.toLowerCase() !== walletAddress.toLowerCase()) {
    throw new Error('Your connected wallet is not the owner of this collection. Select a collection you own or create a new one.');
  }
  return collection;
}

$('mintBtn').addEventListener('click', async () => {
  validateForm();
  if ($('mintBtn').disabled) return;
  $('mintBtn').disabled = true;
  const mintingAccount = walletAddress;
  try {
    await ensureMainnet();
    if (!walletAddress || walletAddress.toLowerCase() !== mintingAccount.toLowerCase()) {
      throw new Error('Your connected wallet changed. Please review the wallet and try again.');
    }
    const collectionAddress = $('contractAddress').value.trim();
    await verifyCollectionOwner(collectionAddress);

    showStatus('1/3 — Uploading your artwork to IPFS…');
    const form = new FormData();
    form.append('file', selectedFile);
    const uploadResponse = await fetch('/api/upload', { method: 'POST', body: form });
    const uploaded = await uploadResponse.json();
    if (!uploadResponse.ok) throw new Error(uploaded.error || 'Artwork upload failed.');
    if (!uploaded.url || !uploaded.url.startsWith('ipfs://')) throw new Error('The IPFS service returned an invalid image URI.');

    showStatus('2/3 — Saving NFT metadata to IPFS…');
    const metadataResponse = await fetch('/api/metadata', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: $('nftName').value.trim(),
        description: $('description').value.trim(),
        image: uploaded.url,
        attributes: getAttributes()
      })
    });
    const metadata = await metadataResponse.json();
    if (!metadataResponse.ok) throw new Error(metadata.error || 'Metadata upload failed.');
    if (!metadata.tokenUri || !metadata.tokenUri.startsWith('ipfs://')) {
      throw new Error('The IPFS service returned an invalid metadata URI.');
    }

    await ensureMainnet();
    if (!walletAddress || walletAddress.toLowerCase() !== mintingAccount.toLowerCase()) {
      throw new Error('Your connected wallet changed during upload. No mint transaction was sent.');
    }
    await verifyCollectionOwner(collectionAddress);

    showStatus('3/3 — Confirm the mint transaction in your wallet. You will pay Ethereum gas.');
    const contract = new ethers.Contract(collectionAddress, collectionAbi, signer);
    const transaction = await contract.safeMint(mintingAccount, metadata.tokenUri);
    showStatus('Mint transaction submitted. Waiting for Mainnet confirmation… ' + transaction.hash);
    const receipt = await transaction.wait();

    const transferInterface = new ethers.Interface([
      'event Transfer(address indexed from, address indexed to, uint256 indexed tokenId)'
    ]);
    let tokenId = '';
    for (const log of receipt.logs) {
      try {
        const parsed = transferInterface.parseLog(log);
        if (parsed?.name === 'Transfer'
          && parsed.args.from === ethers.ZeroAddress
          && parsed.args.to.toLowerCase() === mintingAccount.toLowerCase()) {
          tokenId = parsed.args.tokenId.toString();
          break;
        }
      } catch (_) {}
    }
    const tokenMessage = tokenId ? ' Token ID: #' + tokenId + '.' : '';
    showStatus(
      'NFT minted successfully!' + tokenMessage + ' Transaction: ' + receipt.hash
      + ' · View on Etherscan: https://etherscan.io/tx/' + receipt.hash,
      'success'
    );
  } catch (error) {
    showStatus(error?.shortMessage || error?.reason || error?.message || 'Mint failed.', 'error');
  } finally {
    validateForm();
  }
});

async function loadApiStatus() {
  try {
    const response = await fetch('/api/health', { cache: 'no-store' });
    if (!response.ok) throw new Error('Mintora API health check failed.');
    const health = await response.json();
    uploadsConfigured = Boolean(health.uploadsConfigured);
    if (!uploadsConfigured) {
      showStatus('Mintora is online, but IPFS is not configured. The administrator must add PINATA_JWT in the private Render environment before users can upload or mint.', 'error');
    } else {
      showStatus('Mintora is online. IPFS uploads are ready; connect your wallet to begin.', 'success');
    }
  } catch (error) {
    uploadsConfigured = false;
    showStatus('Could not verify Mintora upload service. Please reload or contact support.', 'error');
  }
  validateForm();
}
loadApiStatus();

function handleProviderDisconnect() {
  walletAddress = null;
  signer = null;
  provider = null;
  rawWalletProvider = null;
  walletConnectSession = false;
  $('connectBtn').textContent = 'Connect wallet';
  $('disconnectBtn').hidden = true;
  $('creatorAddress').textContent = 'Your wallet';
  setNoCollection('Connect your wallet to load your collections.');
  validateCollectionForm();
  validateForm();
}
