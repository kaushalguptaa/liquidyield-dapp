import hre from "hardhat";
import dotenv from "dotenv";
dotenv.config({ path: "/Users/kenji/.env" });

// ─── Mint USDC Script ─────────────────────────────────────────
// Run: npx hardhat run scripts/mintUSDC.js --network sepolia
// Gives test USDC to any address so users can try your DApp

const USDC_ADDRESS = "0x6EA78079162E74f357D5d265aD6b664da9ab6DE5";

// ── CONFIG: Edit these values ──────────────────────────────
const RECIPIENT = "0xC5A87d826621a30CDeB9B96F01b120eBc3750Fd8"; // Address to receive USDC
const AMOUNT    = "10000"; // Amount in USDC
// ────────────────────────────────────────────────────────────

const USDC_ABI = [
  "function mint(address to, uint256 amount) external",
  "function balanceOf(address) external view returns (uint256)",
  "function decimals() external view returns (uint8)",
];

async function main() {
  const [owner] = await hre.ethers.getSigners();
  const usdc = await hre.ethers.getContractAt(USDC_ABI, USDC_ADDRESS, owner);

  const decimals = Number(await usdc.decimals());
  const amountWei = hre.ethers.parseUnits(AMOUNT, decimals);

  const balBefore = await usdc.balanceOf(RECIPIENT);
  console.log(`💵 Balance before: ${hre.ethers.formatUnits(balBefore, decimals)} USDC`);

  console.log(`\n🪙 Minting ${AMOUNT} USDC to ${RECIPIENT}...`);
  const tx = await usdc.mint(RECIPIENT, amountWei);
  const receipt = await tx.wait();

  console.log(`✅ Done! TX: ${receipt.hash}`);
  console.log(`🔍 Etherscan: https://sepolia.etherscan.io/tx/${receipt.hash}`);

  const balAfter = await usdc.balanceOf(RECIPIENT);
  console.log(`\n💵 Balance after: ${hre.ethers.formatUnits(balAfter, decimals)} USDC`);
}

main().catch(console.error);
