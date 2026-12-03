import { connectInjectedWallet, ensureConfiguredNetwork } from './wallet.js';

const $ = (id) => document.getElementById(id);
let provider, rawWalletProvider, signer, walletAddress, selectedFile, imageUri, walletConnectSession = false;
let appConfig = { network: 'mainnet', chainId: 1, uploadsConfigured: false };
let appConfigPromise = Promise.resolve();

function targetNetworkLabel() {
  return Number(appConfig.chainId) === 31337 ? 'Hardhat Local' : 'Ethereum Mainnet';
}
function updateNetworkLabels() {
  const local = Number(appConfig.chainId) === 31337;
  if ($('networkLabel')) $('networkLabel').textContent = targetNetworkLabel();
  if ($('factoryNetworkLabel')) $('factoryNetworkLabel').textContent = targetNetworkLabel().toUpperCase();
  if ($('chainTag')) $('chainTag').textContent = local ? 'ETH · LOCAL' : 'ETH · MAINNET';
}
const statusBox = $('status');
const factoryAbi = [
  'function createCollection(string name, string symbol) external returns (address)',
  'event CollectionCreated(address indexed creator, address indexed collection, string name, string symbol)'
];
const contractAbi = ['function safeMint(address to, string uri) external returns (uint256)'];

function showStatus(message, type = '') {
  statusBox.textContent = message;
  statusBox.className = 'status show ' + type;
}
function hideStatus() { statusBox.className = 'status'; }
function validAddress(value) { return window.ethers?.isAddress(value); }
function shortAddress(value) { return value ? value.slice(0, 6) + '…' + value.slice(-4) : 'Your wallet'; }

const REOWN_PROJECT_ID = '46c71e6923633504eb255fc27d74fea1';
async function connectWallet() {
  try {
    await appConfigPromise;
    if (window.ethereum) {
      walletConnectSession = false;
      rawWalletProvider = window.ethereum;
      const session = await connectInjectedWallet({
        ethersApi: window.ethers,
        rawProvider: rawWalletProvider
      });
      provider = session.provider;
      signer = session.signer;
      walletAddress = session.address;
    } else {
      if (Number(appConfig.chainId) !== 1) {
        throw new Error('Hardhat Local requires MetaMask or another injected wallet on this computer. WalletConnect is used for Mainnet.');
      }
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
      provider = new window.ethers.BrowserProvider(rawWalletProvider, 'any');
      signer = await provider.getSigner();
      walletAddress = await signer.getAddress();
    }

    $('connectBtn').textContent = shortAddress(walletAddress);
    $('disconnectBtn').hidden = false;
    $('creatorAddress').textContent = shortAddress(walletAddress);
    showStatus('Wallet connected: ' + walletAddress, 'success');
    validateForm();
    const network = await provider.getNetwork();
    if (network.chainId !== BigInt(appConfig.chainId)) {
      showStatus('Wallet connected. Switch to ' + targetNetworkLabel() + ' before creating a collection or minting.', 'error');
    }
  } catch (e) {
    provider = null;
    rawWalletProvider = null;
    signer = null;
    walletAddress = null;
    walletConnectSession = false;
    $('connectBtn').textContent = 'Connect wallet';
    $('disconnectBtn').hidden = true;
    $('creatorAddress').textContent = 'Your wallet';
    validateForm();
    showStatus(e.message || 'Wallet connection was cancelled.', 'error');
  }
}

$('connectBtn').addEventListener('click', connectWallet);
$('disconnectBtn').addEventListener('click', async (event) => {
  event.preventDefault();
  const disconnectBtn = $('disconnectBtn');
  disconnectBtn.disabled = true;
  showStatus('Disconnecting wallet…');
  const activeProvider = rawWalletProvider;
  const wasWalletConnect = walletConnectSession;
  try {
    if (wasWalletConnect && activeProvider && typeof activeProvider.disconnect === 'function') {
      await activeProvider.disconnect();
    }
  } catch (e) {
    // Clear Mintora's local connection even if the wallet provider cannot close its session.
    console.warn('Wallet session disconnect failed:', e);
  } finally {
    provider = null;
    rawWalletProvider = null;
    signer = null;
    walletAddress = null;
    walletConnectSession = false;
    $('connectBtn').textContent = 'Connect wallet';
    $('disconnectBtn').hidden = true;
    $('creatorAddress').textContent = 'Your wallet';
    disconnectBtn.disabled = false;
    validateForm();
    showStatus(
      wasWalletConnect
        ? 'Disconnected from Mintora. If your wallet still lists the session, close it in your wallet app.'
        : 'Disconnected from Mintora. To remove the site connection from your wallet extension, disconnect Mintora in the wallet’s connected-sites settings.',
      'success'
    );
  }
});

function previewFile(file) {
  if (!file) return;
  const allowed = ['image/png','image/jpeg','image/webp','image/gif','image/svg+xml'];
  if (!allowed.includes(file.type)) { showStatus('Unsupported image type. Choose PNG, JPG, WEBP, GIF or SVG.', 'error'); return; }
  if (file.size > 20 * 1024 * 1024) { showStatus('Image exceeds the 20 MB limit.', 'error'); return; }
  selectedFile = file;
  const url = URL.createObjectURL(file);
  $('preview').src = url;
  $('preview').hidden = false;
  $('uploadPrompt').hidden = true;
  $('fileMeta').hidden = false;
  $('fileMeta').textContent = file.name + ' · ' + (file.size / 1024 / 1024).toFixed(2) + ' MB';
  $('cardArt').innerHTML = '';
  const img = document.createElement('img'); img.src = url; img.alt = 'NFT artwork preview'; $('cardArt').append(img);
  validateForm(); hideStatus();
}
$('artwork').addEventListener('change', e => previewFile(e.target.files?.[0]));
const dropzone = $('dropzone');
dropzone.addEventListener('dragover', e => { e.preventDefault(); dropzone.style.borderColor = '#c7a7ff'; });
dropzone.addEventListener('dragleave', () => { dropzone.style.borderColor = ''; });
dropzone.addEventListener('drop', e => { e.preventDefault(); dropzone.style.borderColor = ''; previewFile(e.dataTransfer.files?.[0]); });

$('nftName').addEventListener('input', () => { $('cardName').textContent = $('nftName').value || 'Your NFT name'; validateForm(); });
$('description').addEventListener('input', () => { $('cardDesc').textContent = $('description').value || 'Your description will appear here once you add it.'; $('descCount').textContent = $('description').value.length + ' / 2000'; validateForm(); });
$('contractAddress').addEventListener('input', validateForm);
$('factoryAddress').addEventListener('input', validateCollectionForm);
$('collectionName').addEventListener('input', validateCollectionForm);
$('collectionSymbol').addEventListener('input', validateCollectionForm);

function validateCollectionForm() {
  const ok = !!walletAddress && validAddress($('factoryAddress').value.trim())
    && !!$('collectionName').value.trim() && !!$('collectionSymbol').value.trim();
  $('createCollectionBtn').disabled = !ok;
}
$('createCollectionBtn').addEventListener('click', async () => {
  validateCollectionForm();
  if ($('createCollectionBtn').disabled) return;
  const button = $('createCollectionBtn');
  button.disabled = true;
  try {
    await ensureTargetNetwork();
    const factoryAddress = $('factoryAddress').value.trim();
    const code = await provider.getCode(factoryAddress);
    if (!code || code === '0x') throw new Error('No contract code found at this Factory address on Ethereum Mainnet.');
    showStatus('Confirm collection creation in your wallet. You will pay Ethereum gas.');
    const factory = new ethers.Contract(factoryAddress, factoryAbi, signer);
    const tx = await factory.createCollection($('collectionName').value.trim(), $('collectionSymbol').value.trim());
    showStatus('Collection creation submitted. Waiting for ' + targetNetworkLabel() + ' confirmation… ' + tx.hash);
    const receipt = await tx.wait();
    const iface = new ethers.Interface(factoryAbi);
    let collectionAddress = '';
    for (const log of receipt.logs) {
      try {
        const parsed = iface.parseLog(log);
        if (parsed?.name === 'CollectionCreated' && parsed.args.creator.toLowerCase() === walletAddress.toLowerCase()) {
          collectionAddress = parsed.args.collection;
          break;
        }
      } catch (_) {}
    }
    if (!collectionAddress) throw new Error('Transaction confirmed, but Mintora could not read the collection address from its event.');
    $('contractAddress').value = collectionAddress;
    $('collectionStatus').textContent = 'Created: ' + collectionAddress;
    showStatus('Collection created successfully: ' + collectionAddress + ' · You can now mint your NFT.', 'success');
    validateForm();
  } catch (e) {
    showStatus(e?.shortMessage || e?.reason || e?.message || 'Collection creation failed.', 'error');
  } finally {
    validateCollectionForm();
  }
});

function addAttribute() {
  const row = document.createElement('div'); row.className = 'attribute-row';
  const trait = document.createElement('input'); trait.placeholder = 'Trait (e.g. Background)'; trait.maxLength = 40;
  const value = document.createElement('input'); value.placeholder = 'Value (e.g. Purple)'; value.maxLength = 100;
  const remove = document.createElement('button'); remove.type = 'button'; remove.textContent = '×'; remove.setAttribute('aria-label','Remove attribute'); remove.onclick = () => row.remove();
  row.append(trait, value, remove); $('attributes').append(row);
}
$('addAttribute').addEventListener('click', addAttribute);

function validateForm() {
  const ok = !!selectedFile && !!$('nftName').value.trim() && !!$('description').value.trim()
    && !!walletAddress && validAddress($('contractAddress').value.trim());
  $('mintBtn').disabled = !ok;
  if (typeof validateCollectionForm === 'function') validateCollectionForm();
}
function getAttributes() {
  return [...document.querySelectorAll('.attribute-row')].map(row => {
    const inputs = row.querySelectorAll('input');
    return { trait_type: inputs[0].value.trim(), value: inputs[1].value.trim() };
  }).filter(a => a.trait_type && a.value);
}
async function ensureTargetNetwork() {
  const session = await ensureConfiguredNetwork({
    ethersApi: window.ethers,
    rawProvider: rawWalletProvider,
    provider,
    signer,
    chainId: appConfig.chainId
  });
  provider = session.provider;
  signer = session.signer;
}

$('mintBtn').addEventListener('click', async () => {
  validateForm(); if ($('mintBtn').disabled) return;
  $('mintBtn').disabled = true;
  try {
    showStatus('1/3 — Uploading artwork to IPFS…');
    await ensureTargetNetwork();
    const form = new FormData(); form.append('file', selectedFile);
    const uploadRes = await fetch('/api/upload', { method:'POST', body:form });
    const uploaded = await uploadRes.json();
    if (!uploadRes.ok) throw new Error(uploaded.error || 'Artwork upload failed.');
    imageUri = uploaded.url;

    showStatus('2/3 — Saving NFT metadata to IPFS…');
    const metaRes = await fetch('/api/metadata', {
      method:'POST', headers:{'Content-Type':'application/json'},
      body:JSON.stringify({ name:$('nftName').value.trim(), description:$('description').value.trim(), image:imageUri, attributes:getAttributes() })
    });
    const metadata = await metaRes.json();
    if (!metaRes.ok) throw new Error(metadata.error || 'Metadata upload failed.');

    showStatus('3/3 — Confirm the mint transaction in your wallet. Keep this page open.');
    const collectionAddress = $('contractAddress').value.trim();
    const deployedCode = await provider.getCode(collectionAddress);
    if (!deployedCode || deployedCode === '0x') throw new Error('No contract code found at this collection address on Ethereum Mainnet. Create a collection in Mintora or verify the address first.');
    const contract = new ethers.Contract(collectionAddress, contractAbi, signer);
    // Test mode: Mintora platform commission is disabled. Wallet pays only Ethereum gas.
    const tx = await contract.safeMint(walletAddress, metadata.tokenUri);
    showStatus('Transaction sent. Waiting for Ethereum Mainnet confirmation… ' + tx.hash);
    const receipt = await tx.wait();
    showStatus('NFT minted successfully! Transaction: ' + receipt.hash + ' · Token metadata: ' + metadata.tokenUri, 'success');
  } catch (e) {
    showStatus(e?.shortMessage || e?.reason || e?.message || 'Mint failed.', 'error');
  } finally { validateForm(); }
});

appConfigPromise = (async () => {
  try {
    const response = await fetch('/api/health');
    if (!response.ok) throw new Error('Health endpoint returned ' + response.status);
    const health = await response.json();
    appConfig = {
      network: health.network || 'mainnet',
      chainId: Number(health.chainId || 1),
      uploadsConfigured: Boolean(health.uploadsConfigured)
    };
    updateNetworkLabels();
    if (!appConfig.uploadsConfigured) {
      showStatus('Studio is in setup mode. Add PINATA_JWT to the server environment to enable IPFS uploads.');
    }
  } catch (_error) {
    showStatus('Could not read Mintora API configuration. Check that the server is running.', 'error');
  }
})();
