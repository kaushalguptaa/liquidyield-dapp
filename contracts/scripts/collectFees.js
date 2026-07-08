import hre from "hardhat";
import dotenv from "dotenv";
dotenv.config({ path: "/Users/kenji/.env" });

// ─── Fee Collection Script ────────────────────────────────────
// Run: npx hardhat run scripts/collectFees.js --network sepolia
// Only the Vault Owner (0xC5A87d826621a30CDeB9B96F01b120eBc3750Fd8) can call this

const VAULT_ADDRESS = "0x8eBB00f146dbBf640910956855B75B165DDDA216";
const USDC_ADDRESS  = "0x6EA78079162E74f357D5d265aD6b664da9ab6DE5";

const VAULT_ABI = [
  "function withdrawFees() external",
  "function totalFeesCollected() external view returns (uint256)",
  "function owner() external view returns (address)",
];

const USDC_ABI = [
  "function balanceOf(address) external view returns (uint256)",
  "function decimals() external view returns (uint8)",
];

async function main() {
  const [owner] = await hre.ethers.getSigners();
  console.log("🔑 Using wallet:", owner.address);

  const vault = await hre.ethers.getContractAt(VAULT_ABI, VAULT_ADDRESS, owner);
  const usdc  = await hre.ethers.getContractAt(USDC_ABI,  USDC_ADDRESS,  owner);

  const decimals = Number(await usdc.decimals());
  const pendingFees = await vault.totalFeesCollected();
  const pendingFormatted = hre.ethers.formatUnits(pendingFees, decimals);

  console.log(`\n💰 Pending fees: ${pendingFormatted} USDC`);

  if (pendingFees === 0n) {
    console.log("⚠️  No fees to collect yet. Wait for deposits and yield simulation.");
    return;
  }

  const balBefore = await usdc.balanceOf(owner.address);
  console.log(`📦 Your USDC balance before: ${hre.ethers.formatUnits(balBefore, decimals)}`);

  console.log("\n⏳ Collecting fees...");
  const tx = await vault.withdrawFees();
  const receipt = await tx.wait();
  console.log(`✅ Fees collected! TX: ${receipt.hash}`);
  console.log(`🔍 Etherscan: https://sepolia.etherscan.io/tx/${receipt.hash}`);

  const balAfter = await usdc.balanceOf(owner.address);
  console.log(`\n💵 Your USDC balance after: ${hre.ethers.formatUnits(balAfter, decimals)}`);
  console.log(`📈 Earned: ${hre.ethers.formatUnits(balAfter - balBefore, decimals)} USDC`);
}

main().catch(console.error);
