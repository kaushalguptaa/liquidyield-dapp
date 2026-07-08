import hre from "hardhat";
import dotenv from "dotenv";
dotenv.config({ path: "/Users/kenji/.env" });

// ─── Simulate Yield Script ────────────────────────────────────
// Run: npx hardhat run scripts/simulateYield.js --network sepolia
// Only the Vault Owner can call this.
// This adds yield to the pool — all depositors earn, and you collect a 1% fee.

const VAULT_ADDRESS = "0x8eBB00f146dbBf640910956855B75B165DDDA216";
const USDC_ADDRESS  = "0x6EA78079162E74f357D5d265aD6b664da9ab6DE5";

// Amount of yield to inject (in USDC). Edit this value.
const YIELD_AMOUNT_USDC = "100"; // e.g. inject 100 USDC as yield

const VAULT_ABI = [
  "function simulateYield(uint256 amount) external",
  "function totalAssets() external view returns (uint256)",
  "function totalFeesCollected() external view returns (uint256)",
  "function managementFeeBasisPoints() external view returns (uint256)",
];

const USDC_ABI = [
  "function approve(address spender, uint256 amount) external returns (bool)",
  "function balanceOf(address) external view returns (uint256)",
  "function decimals() external view returns (uint8)",
  "function mint(address to, uint256 amount) external",
];

async function main() {
  const [owner] = await hre.ethers.getSigners();
  console.log("🔑 Using wallet:", owner.address);

  const vault = await hre.ethers.getContractAt(VAULT_ABI, VAULT_ADDRESS, owner);
  const usdc  = await hre.ethers.getContractAt(USDC_ABI,  USDC_ADDRESS,  owner);

  const decimals = Number(await usdc.decimals());
  const yieldWei = hre.ethers.parseUnits(YIELD_AMOUNT_USDC, decimals);

  const totalAssetsBefore = await vault.totalAssets();
  const feeBP = await vault.managementFeeBasisPoints();
  const feeAmount = (yieldWei * feeBP) / 10000n;
  const yieldForUsers = yieldWei - feeAmount;

  console.log(`\n🌊 Injecting ${YIELD_AMOUNT_USDC} USDC yield into the vault`);
  console.log(`📊 Total assets before: ${hre.ethers.formatUnits(totalAssetsBefore, decimals)} USDC`);
  console.log(`💎 Yield for depositors: ${hre.ethers.formatUnits(yieldForUsers, decimals)} USDC`);
  console.log(`💰 Your fee (${Number(feeBP)/100}%): ${hre.ethers.formatUnits(feeAmount, decimals)} USDC`);

  // Check owner USDC balance — mint more if needed (owner can mint MockUSDC)
  const ownerBal = await usdc.balanceOf(owner.address);
  console.log(`\n💵 Your USDC balance: ${hre.ethers.formatUnits(ownerBal, decimals)}`);
  if (ownerBal < yieldWei) {
    console.log("🪙 Minting USDC for yield injection...");
    const mintTx = await usdc.mint(owner.address, yieldWei);
    await mintTx.wait();
    console.log("✅ Minted!");
  }

  // Approve vault to take USDC
  console.log("\n⏳ Approving USDC spend...");
  const approveTx = await usdc.approve(VAULT_ADDRESS, yieldWei);
  await approveTx.wait();

  // Simulate yield
  console.log("⏳ Injecting yield...");
  const tx = await vault.simulateYield(yieldWei);
  const receipt = await tx.wait();
  console.log(`✅ Yield injected! TX: ${receipt.hash}`);
  console.log(`🔍 Etherscan: https://sepolia.etherscan.io/tx/${receipt.hash}`);

  const totalAssetsAfter = await vault.totalAssets();
  const pendingFees = await vault.totalFeesCollected();
  console.log(`\n📈 Total assets after: ${hre.ethers.formatUnits(totalAssetsAfter, decimals)} USDC`);
  console.log(`💰 Accumulated fees to collect: ${hre.ethers.formatUnits(pendingFees, decimals)} USDC`);
  console.log(`\n🎯 Run 'npx hardhat run scripts/collectFees.js --network sepolia' to collect your fees!`);
}

main().catch(console.error);
