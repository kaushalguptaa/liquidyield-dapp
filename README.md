# LiquidYield — Crypto Liquidity DApp

> A fully on-chain DeFi Yield Vault built with Solidity (ERC-4626), ethers.js, and deployed live on Ethereum Sepolia Testnet.

[![Live DApp](https://img.shields.io/badge/Live%20DApp-liquidyield--dapp.vercel.app-8b5cf6?style=for-the-badge)](https://liquidyield-dapp.vercel.app)
[![Sepolia](https://img.shields.io/badge/Network-Sepolia%20Testnet-06b6d4?style=for-the-badge)](https://sepolia.etherscan.io)

---

## 🌐 Live Links

| | Link |
|---|---|
| **DApp** | https://liquidyield-dapp.vercel.app |
| **Vault Contract** | https://sepolia.etherscan.io/address/0x8eBB00f146dbBf640910956855B75B165DDDA216 |
| **MockUSDC Contract** | https://sepolia.etherscan.io/address/0x6EA78079162E74f357D5d265aD6b664da9ab6DE5 |

---

## 🏗 Project Structure

```
liquidyield/
├── frontend/               # Static DApp (HTML, CSS, JS)
│   ├── index.html
│   ├── style.css
│   ├── app.js              # Full Web3 + MetaMask integration
│   └── vercel.json
│
└── contracts/              # Hardhat smart contract project
    ├── contracts/
    │   ├── LiquidYieldVault.sol   # ERC-4626 yield vault
    │   └── MockUSDC.sol           # Test token
    ├── scripts/
    │   ├── deploy.js          # Deploys contracts to Sepolia
    │   ├── mintUSDC.js        # Mint test USDC to any address
    │   ├── simulateYield.js   # Inject yield + earn your 1% fee
    │   └── collectFees.js     # Withdraw accumulated fees
    └── hardhat.config.js
```

---

## 🚀 How to Run

### Prerequisites
- Node.js 18+
- MetaMask browser extension
- Sepolia ETH (get from https://sepoliafaucet.com/)

### 1. Open the DApp
Just visit **https://liquidyield-dapp.vercel.app** in your browser!

### 2. Connect MetaMask
- Click **Connect Wallet** in the top right
- Approve connection in MetaMask (auto-switches to Sepolia)

### 3. Get Test USDC
Run as the vault owner to mint test tokens:
```bash
cd contracts
npx hardhat run scripts/mintUSDC.js --network sepolia
```

### 4. Deposit
- Go to **Pools** tab → Click **+ Add** on the LiquidYield Vault pool
- Enter USDC amount → Confirm 2 MetaMask transactions (approve + deposit)

---

## 💰 Owner Features (Earn as Creator)

The vault owner wallet `0xC5A87d826621a30CDeB9B96F01b120eBc3750Fd8` has special privileges:

### Simulate Yield (users earn, you collect 1% fee)
```bash
cd contracts
npx hardhat run scripts/simulateYield.js --network sepolia
```

### Collect Your Fees
```bash
cd contracts
npx hardhat run scripts/collectFees.js --network sepolia
```

### Mint Test USDC for Users
Edit `RECIPIENT` and `AMOUNT` in `scripts/mintUSDC.js`, then:
```bash
cd contracts
npx hardhat run scripts/mintUSDC.js --network sepolia
```

---

## 🔒 Smart Contract Architecture

- **`LiquidYieldVault.sol`** — ERC-4626 standard vault. Users deposit USDC, receive `vUSDC` shares. The owner earns a transparent **1% management fee** on yield.
- **`MockUSDC.sol`** — ERC-20 test token with minting capability (owner only).

Both contracts are deployed and verified on Sepolia Testnet.

---

## 🛠 Tech Stack

| Layer | Technology |
|---|---|
| Frontend | HTML5, Vanilla CSS, Vanilla JS |
| Web3 Library | ethers.js v6 |
| Smart Contracts | Solidity ^0.8.24, OpenZeppelin ERC-4626 |
| Development | Hardhat, Node.js |
| Hosting | Vercel |
| Network | Ethereum Sepolia Testnet |

---

## ⚙️ Local Development

```bash
# Install contract dependencies
cd contracts
npm install

# Compile contracts
npx hardhat compile

# Run local blockchain
npx hardhat node

# Deploy locally
npx hardhat run scripts/deploy.js

# Deploy to Sepolia (requires .env with PRIVATE_KEY and SEPOLIA_RPC_URL)
npx hardhat run scripts/deploy.js --network sepolia
```

---

## 🔐 Environment Setup

Create a `~/.env` file:
```
SEPOLIA_RPC_URL=https://eth-sepolia.g.alchemy.com/v2/YOUR_API_KEY
PRIVATE_KEY=your_private_key_here
```

---

Made with ❤️ — powered by Alchemy & Hardhat
