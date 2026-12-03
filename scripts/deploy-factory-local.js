import hre from 'hardhat';

async function main() {
  if (hre.network.name !== 'localhost') {
    throw new Error('Refusing deployment: this script is only for the local Hardhat node.');
  }
  const [deployer] = await hre.ethers.getSigners();
  const balance = await hre.ethers.provider.getBalance(deployer.address);
  console.log('Network: Hardhat Local (chain ID 31337)');
  console.log('Local test account:', deployer.address);
  console.log('Local test balance:', hre.ethers.formatEther(balance), 'ETH');

  const Factory = await hre.ethers.getContractFactory('MintoraFactory');
  const factory = await Factory.deploy();
  await factory.waitForDeployment();
  console.log('Local MintoraFactory:', await factory.getAddress());
  console.log('This address exists only on the local Hardhat chain.');
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
