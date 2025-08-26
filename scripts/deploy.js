// We require the Hardhat Runtime Environment explicitly here. This is optional
// but useful for running the script in a standalone fashion through `node <script>`.
const hre = require("hardhat");

async function main() {
  // 1. Get the contract factory for "Kadamai"
  // A ContractFactory in ethers.js is an abstraction used to deploy new smart contracts.
  const Kadamai = await hre.ethers.getContractFactory("Kadamai");

  // 2. Deploy the contract
  // This sends a transaction to the network to create our contract.
  console.log("Deploying Kadamai contract...");
  const kadamai = await Kadamai.deploy();

  // 3. Wait for the deployment to be confirmed
  await kadamai.waitForDeployment();

  // 4. Log the address of the deployed contract
  // This address is what we'll use to interact with our contract from the backend.
  console.log(`Kadamai contract deployed to: ${kadamai.target}`);
}

// We recommend this pattern to be able to use async/await everywhere
// and properly handle errors.
main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});