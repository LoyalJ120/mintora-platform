# Mintora

Mintora is an NFT creation studio. Creators connect a wallet, upload artwork and metadata to IPFS, and mint an ERC-721 token from the Mintora interface.

## Current network

The studio targets **Ethereum Mainnet (chain ID 1)**. Render hosts the web application and API; it does not deploy the Solidity contract. A contract must be deployed separately, and its Mainnet address must be entered in the studio's contract-address field.

## Requirements

- Node.js 20+
- Pinata account and server-side JWT with upload permissions
- A deployed MintoraCollection contract on Ethereum Mainnet
- A wallet with ETH for Mainnet gas

## Run locally

1. Copy `.env.example` to `.env`.
2. Set `PINATA_JWT` in `.env`. Never put the JWT in frontend code or commit it.
3. Run `npm install` and `npm start`.
4. Open http://localhost:3000.

## Deploy the contract with your wallet

The source is `contracts/MintoraCollection.sol`. The contract uses OpenZeppelin Contracts v5 and Solidity 0.8.24.

1. Open [Remix](https://remix.ethereum.org/) and create a file named `MintoraCollection.sol`.
2. Paste the contract source. In Remix, compile with Solidity 0.8.24.
3. In the Deploy & Run panel, choose **Injected Provider** and confirm that your wallet is on **Ethereum Mainnet**.
4. Enter the public wallet address that should own the collection as the constructor's `initialOwner` argument.
5. Review the contract name, network, constructor address, and estimated gas. Click Deploy and confirm the transaction in your wallet.
6. After confirmation, copy the deployed contract address. Verify it on Etherscan and enter that address in Mintora's contract-address field.

Deployment and minting cost real ETH. Never share a seed phrase or private key. This starter contract has not been audited; deploying it does not make it audited or production-safe. Test the full flow and obtain an independent security review before relying on it for a public collection.

## Deploy the app

Deploy this repository as a Node web service (for example, Render):
- Build command: `npm install`
- Start command: `npm start`
- Environment variables: `PINATA_JWT`, optionally `PINATA_GATEWAY`, `ALLOWED_ORIGIN`

Set `ALLOWED_ORIGIN` to the deployed site origin. The `/api/health` endpoint reports Mainnet (chain ID 1); this is informational and does not prove a contract has been deployed.

## Security and production notes

- The Pinata JWT is read only by the server. Never put it in HTML, JavaScript, GitHub, or browser storage.
- The user's wallet signs mint transactions. Mintora must never request seed phrases or private keys.
- This is a starter, not an audited marketplace. Before production, add rate limiting and abuse controls, durable logging, quotas, upload verification, terms/privacy/creator policies, and end-to-end testing.
- IPFS upload is subject to Pinata plan limits and fees.
