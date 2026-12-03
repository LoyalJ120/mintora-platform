# Mintora

Mintora is an NFT creation studio. Creators connect a wallet, upload artwork and metadata to IPFS, and mint ERC-721 NFTs directly to their own wallet.

## Live application

- Studio and API: https://mintora-api.onrender.com
- Hosting: Render web service, connected to this repository's \`main\` branch with automatic deploys.

## Ethereum Mainnet contracts

- Network: Ethereum Mainnet (chain ID 1)
- Mintora Factory: \`0x1c66e9e1c448f4714fe7cf6281072477e7baa044\`
- The Factory is deployed once. Each creator can create one or more independent collections owned by their connected wallet.
- Initial creator collection: \`0x80C7af175725a376C7b010d06A6227fC40052336\`

The application has the Factory address preconfigured. Once a wallet connects, Mintora reads that wallet's collections from the Factory and lists only collections the connected wallet currently owns. A new collection can be created in the app; the wallet must approve the transaction and pay Ethereum gas.

## Minting flow

1. Connect MetaMask or another WalletConnect-compatible wallet.
2. Mintora detects the collections created by that wallet.
3. Select an existing collection, or create a new one.
4. Upload artwork (PNG, JPG, WEBP or GIF; maximum 20 MB), name, description and optional attributes.
5. The server uploads the artwork and ERC-721 metadata JSON to IPFS through Pinata.
6. The connected wallet signs \`safeMint\`; the NFT is minted directly to that wallet.
7. Mintora shows the transaction and token ID when it can read the Transfer event.

Mintora does not request, store or handle seed phrases or private keys. The current contract validation mode has no Mintora platform fee; Ethereum Mainnet gas still applies to collection creation and minting.

## Required private configuration

The Render service requires a server-side Pinata JWT before IPFS upload and minting can work.

1. Open the [Mintora service in Render](https://dashboard.render.com/web/srv-dc8ovn49v7es739rlsv0).
2. Go to **Environment**.
3. Add \`PINATA_JWT\` with the JWT from your Pinata account. Do not put it in frontend code, GitHub, or a chat.
4. Optionally add \`PINATA_GATEWAY\` (gateway hostname only) if you have a dedicated gateway.
5. Save the changes. Render restarts the service.
6. Visit \`https://mintora-api.onrender.com/api/health\`. The response must show \`"uploadsConfigured": true\`.

The application disables its mint button until the API reports that IPFS uploads are configured. The JWT is read only by the server.

## Local development

Requirements: Node.js 20+.

\`\`\`bash
npm install
cp .env.example .env
# Add PINATA_JWT to .env locally; never commit .env
npm start
\`\`

Open http://localhost:3000.

## Contracts: compile and tests

\`\`\`bash
npm run contracts:check
\`\`

The local Hardhat tests cover collection creation, creator ownership, minting without a platform fee, and invalid inputs. GitHub Actions also runs Solidity checks and JavaScript syntax checks for server and browser code.

## Security and production limitations

- These starter contracts have **not** been independently audited.
- Mainnet collection creation and minting are irreversible blockchain transactions and consume real ETH for gas.
- The IPFS upload endpoints have basic per-IP rate limits. These are a first layer for early access, not a substitute for production abuse prevention.
- Before public commercial launch, add independent contract review, stronger abuse prevention, persistent creator records, monitoring, backup/recovery procedures, and legal/privacy/creator policies.
- Do not use a wallet holding significant funds for initial tests.
- Never share a seed phrase, private key, or Pinata JWT.
