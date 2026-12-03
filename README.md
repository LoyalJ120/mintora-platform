# Mintora

Mintora is a self-contained NFT creation studio. Creators connect a wallet, upload artwork, enter collection metadata, and mint an ERC-721 token from the Mintora interface.

## Included in this starter

- Responsive creator studio UI.
- Wallet connection using injected EVM wallets (MetaMask and compatible wallets).
- Artwork upload and metadata upload to IPFS through a server-side Pinata JWT.
- ERC-721 mint flow through the user's connected wallet.
- Solidity contract for a basic ERC-721 collection.
- Sepolia testnet configuration as the initial test target.

## Requirements

- Node.js 20+
- A Pinata account and server-side JWT with upload permissions.
- A deployed MintoraCollection contract address on Sepolia.
- A browser wallet with Sepolia ETH for test minting.

## Run locally

1. Copy `.env.example` to `.env`.
2. Set `PINATA_JWT` in `.env`. Do not put the JWT in frontend code or commit it.
3. Install and start:

```bash
npm install
npm start
```

4. Open http://localhost:3000.

## Deploy the contract

The contract is in `contracts/MintoraCollection.sol`. Compile/deploy it with a Solidity toolchain using OpenZeppelin Contracts v5. Set the owner to the collection administrator. Record the deployed address and configure it in the studio settings (the UI currently accepts the address locally; the server does not store a private key).

## Deploy the app

Deploy this repository as a Node web service (e.g. Render):
- Build command: `npm install`
- Start command: `npm start`
- Environment variables: `PINATA_JWT`, optionally `PINATA_GATEWAY`, `ALLOWED_ORIGIN`.

Set `ALLOWED_ORIGIN` to your deployed site origin.

## Important security and production notes

- The Pinata JWT is only read by the server. Never put it in HTML, JavaScript, GitHub, or browser local storage.
- The user's wallet signs the mint transaction; Mintora never asks users for seed phrases or private keys.
- This is a test-ready starter, not a fully audited marketplace. Before mainnet use: audit contracts, add rate limiting and abuse controls, configure durable logging, implement per-user quotas, verify uploaded content, add terms/privacy/creator policies, and perform end-to-end testing.
- IPFS upload is not free; Pinata plan limits and network fees may apply.
- This version targets Sepolia for testing. Mainnet deployment must be an intentional configuration change after review.
