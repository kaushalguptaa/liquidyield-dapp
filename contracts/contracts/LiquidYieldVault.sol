// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC20/extensions/ERC4626.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

/**
 * @title LiquidYieldVault
 * @dev A legitimate ERC4626 yield vault.
 * Users deposit an underlying asset (e.g., USDC) and receive Vault Shares (vUSDC).
 * The owner can simulate yield generation for testing and collect a transparent fee on the yield.
 * User principal deposits are protected.
 */
contract LiquidYieldVault is ERC4626, Ownable {
    uint256 public managementFeeBasisPoints; // e.g. 100 = 1%
    uint256 public totalFeesCollected;

    constructor(
        IERC20 asset_,
        string memory name_,
        string memory symbol_,
        address initialOwner,
        uint256 _managementFeeBasisPoints
    ) ERC4626(asset_) ERC20(name_, symbol_) Ownable(initialOwner) {
        require(_managementFeeBasisPoints <= 1000, "Fee too high"); // Max 10%
        managementFeeBasisPoints = _managementFeeBasisPoints;
    }

    /**
     * @dev Allows the owner to change the fee percentage (up to 10%).
     */
    function setManagementFee(uint256 _newFeeBP) external onlyOwner {
        require(_newFeeBP <= 1000, "Fee too high");
        managementFeeBasisPoints = _newFeeBP;
    }

    /**
     * @dev Simulates yield being added to the vault (for demo/testing purposes).
     * In a real vault, this happens when the underlying strategy earns profit.
     * The owner deposits tokens, and a portion is taken as a fee.
     */
    function simulateYield(uint256 amount) external onlyOwner {
        require(amount > 0, "Amount must be greater than 0");
        
        // Calculate fee on the yield
        uint256 fee = (amount * managementFeeBasisPoints) / 10000;
        uint256 yieldForUsers = amount - fee;

        // Transfer tokens from owner to the vault
        IERC20(asset()).transferFrom(msg.sender, address(this), amount);

        totalFeesCollected += fee;
        
        // The rest of the yield (yieldForUsers) increases the assets/shares ratio
        // benefitting all current depositors automatically per ERC4626 standard.
    }

    /**
     * @dev Allows the owner to withdraw collected fees.
     */
    function withdrawFees() external onlyOwner {
        uint256 amount = totalFeesCollected;
        require(amount > 0, "No fees to withdraw");
        
        totalFeesCollected = 0;
        IERC20(asset()).transfer(owner(), amount);
    }
}
