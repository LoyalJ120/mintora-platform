# Mintora

Mintora is an NFT creation studio. Creators connect a wallet, upload artwork and metadata to IPFS, and mint an ERC-721 token from the Mintora interface.

## Current network

The studio targets **Ethereum Mainnet (chain ID 1)**. Render hosts the web application and API; it does not deploy the Solidity contract. The Factory must be deployed separately once. Its Mainnet address is then entered in the **Mintora Factory** field in the studio.

## Local development and safe end-to-end validation

The example environment defaults to a local Hardhat development chain. This
does not change Render's production environment or deploy anything to Ethereum.

1. Install dependencies with `npm install`.
2. Copy `.env.example` to `.env`. Keep `NETWORK_NAME=hardhat-local` and
   `CHAIN_ID=31337`; leave the Mainnet deployment fields blank.
3. In terminal 1, run `npm run chain:local` and keep it running.
4. In terminal 2, run `npm run contracts:deploy:local`. Copy the printed local
   Factory address into Mintora's **Mintora Factory** field.
5. In terminal 3, run `npm start` and open `http://localhost:3000`.
6. Add the local network to MetaMask if prompted: RPC
   `http://127.0.0.1:8545`, chain ID `31337`, currency `ETH`. Use only the
   disposable development accounts printed by Hardhat. Never use a Mainnet
   private key or send real funds to these local test accounts.
7. To test actual IPFS uploads from your own machine, add a Pinata JWT to the
   server-only `PINATA_JWT` variable in your local `.env`. Leave it blank to
   keep uploads disabled; automated API tests use a mock and need no credentials.

Run `npm test` to compile/test the contracts and run the application API and
wallet-provider tests. The API tests use a mock Pinata client; wallet tests use
a simulated EIP-1193 provider. They do not replace a manual MetaMask /
WalletConnect QR test or a real Pinata upload test.

## Requirements

- Node.js 20+
- Pinata account and server-side JWT with upload permissions
- A deployed MintoraFactory contract on Ethereum Mainnet
- A wallet with ETH for Mainnet gas

## Contract compile and tests

Requires Node.js 20+. Run `npm install`, then `npm run contracts:check`. This compiles the Solidity contracts and runs local Hardhat tests for collection creation, creator ownership, minting without a platform fee, and invalid inputs. GitHub Actions runs the same checks on contract-related changes.

## Ethereum Mainnet Factory deployment

**Only deploy after reviewing the source and test results.** The current collection contract intentionally has no Mintora platform fee; you will still pay real Mainnet gas for Factory deployment, collection creation, and each mint. The contracts have not been independently audited.

1. Copy `.env.example` to a local `.env` file (never commit it).
2. Set `MAINNET_RPC_URL` to an Ethereum Mainnet RPC endpoint and `DEPLOYER_PRIVATE_KEY` to a dedicated deployer wallet key. Keep this file only on your own computer; never paste the key into chat, GitHub, Render, or the browser.
3. Fund that wallet with enough ETH for deployment gas. Run `npm run contracts:deploy:mainnet`; inspect the network, wallet, and transaction in your terminal and wallet/RPC provider.
4. Save the printed Factory address and transaction hash. Verify the address and contract source on Etherscan before using it.
5. Paste the Factory address into Mintora's Factory field. Create a new collection and mint a test NFT. Confirm each transaction in your wallet and verify the resulting collection and token on Etherscan.

Do not use a wallet holding significant funds for this initial deployment. Never share a seed phrase or private key.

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
