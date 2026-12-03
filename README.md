# Mintora

Mintora is an NFT creation studio. Creators connect a wallet, upload artwork and metadata to IPFS, and mint an ERC-721 token from the Mintora interface.

## Current network

The studio targets **Ethereum Mainnet (chain ID 1)**. Render hosts the web application and API; it does not deploy the Solidity contract. The Factory must be deployed separately once. Its Mainnet address is then entered in the **Mintora Factory** field in the studio.

## Requirements

- Node.js 20+
- Pinata account and server-side JWT with upload permissions
- A deployed MintoraFactory contract on Ethereum Mainnet
- A wallet with ETH for Mainnet gas

## Run locally

1. Copy `.env.example` to `.env`.
2. Set `PINATA_JWT` in `.env`. Never put the JWT in frontend code or commit it.
3. Run `npm install` and `npm start`.
4. Open http://localhost:3000.

## Deploy the contract with your wallet

The sources are `contracts/MintoraFactory.sol` and `contracts/MintoraCollection.sol`. They use OpenZeppelin Contracts v5 and Solidity 0.8.24. The Factory creates a separate creator-owned collection contract for each user.

1. Open [Remix](https://remix.ethereum.org/) and create both `MintoraCollection.sol` and `MintoraFactory.sol` under a `contracts` folder.
2. Paste the matching source files from this repository, preserving the import path. Compile `MintoraFactory.sol` with Solidity 0.8.24 and OpenZeppelin Contracts v5 available in Remix.
3. In Deploy & Run, choose **Injected Provider** and confirm your wallet is on **Ethereum Mainnet**.
4. Select `MintoraFactory` and deploy it. Review the contract and estimated gas; confirm the deployment in your wallet.
5. After confirmation, verify the Factory address on Etherscan. In Mintora, connect your wallet and paste that Factory address into the **Mintora Factory** field.
6. Users can now enter a collection name and symbol, click **Create collection**, and confirm the transaction. Mintora reads the emitted collection address and fills it into the mint form. The creator then uploads artwork and mints from that collection.

Factory deployment and collection creation cost real ETH gas. **Current temporary test policy:** platform commission is disabled in `MintoraCollection.sol`; all successful collection creation and mint transactions still consume real ETH for Ethereum Mainnet gas. Deploying and minting on Mainnet uses real funds and carries risk. The contracts are starter code, have not been independently audited, and have not been verified through a complete end-to-end deployment. Do not deploy until you are comfortable with this risk.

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
- This is a starter, not an audited marketplace. Before production, add automated compilation and deployment checks, contract verification, rate limiting and abuse controls, durable logging, quotas, upload verification, terms/privacy/creator policies, and complete end-to-end testing.
- IPFS upload is subject to Pinata plan limits and fees.
