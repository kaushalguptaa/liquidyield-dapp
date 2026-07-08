import hre from "hardhat";

async function main() {
  const [deployer] = await hre.ethers.getSigners();
  console.log("Deploying contracts with the account:", deployer.address);

  // 1. Deploy MockUSDC
  const MockUSDC = await hre.ethers.getContractFactory("MockUSDC");
  const usdc = await MockUSDC.deploy();
  await usdc.waitForDeployment();
  const usdcAddress = await usdc.getAddress();
  console.log("MockUSDC deployed to:", usdcAddress);

  // 2. Deploy LiquidYieldVault
  const Vault = await hre.ethers.getContractFactory("LiquidYieldVault");
  
  const creatorAddress = "0xC5A87d826621a30CDeB9B96F01b120eBc3750Fd8";
  const managementFeeBP = 100; // 1% fee

  const vault = await Vault.deploy(
    usdcAddress,
    "LiquidYield Vault USDC",
    "vUSDC",
    creatorAddress, // Owner of the vault
    managementFeeBP
  );
  await vault.waitForDeployment();
  const vaultAddress = await vault.getAddress();
  
  console.log("LiquidYieldVault deployed to:", vaultAddress);
  console.log("Vault Owner (Creator):", creatorAddress);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
