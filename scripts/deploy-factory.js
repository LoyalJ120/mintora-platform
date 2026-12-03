import hre from "hardhat";

async function main() {
  if (hre.network.name !== "mainnet") {
    throw new Error("Refusing deployment: use --network mainnet explicitly.");
  }
  if (!process.env.MAINNET_RPC_URL || !process.env.DEPLOYER_PRIVATE_KEY) {
    throw new Error("Set MAINNET_RPC_URL and DEPLOYER_PRIVATE_KEY in your local .env file.");
  }
  const [deployer] = await hre.ethers.getSigners();
  const balance = await hre.ethers.provider.getBalance(deployer.address);
  console.log("Network: Ethereum Mainnet");
  console.log("Deployer:", deployer.address);
  console.log("Balance:", hre.ethers.formatEther(balance), "ETH");
  if (balance === 0n) throw new Error("Deployer wallet has no ETH for gas.");

  const Factory = await hre.ethers.getContractFactory("MintoraFactory");
  const factory = await Factory.deploy();
  await factory.waitForDeployment();
  const address = await factory.getAddress();
  console.log("MintoraFactory deployed:", address);
  console.log("Verify this address on Etherscan, then paste it into Mintora's Factory field.");
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
