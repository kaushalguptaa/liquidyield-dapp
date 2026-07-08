/* =============================================================
   LiquidYield — Crypto Liquidity Earn App
   Full Web3 DApp — Sepolia Testnet
   Vault Owner: 0xC5A87d826621a30CDeB9B96F01b120eBc3750Fd8
   ============================================================= */

// ─── Live Sepolia Contract Addresses ─────────────────────────
const CHAIN_ID = 11155111; // Sepolia
const VAULT_ADDRESS = "0x8eBB00f146dbBf640910956855B75B165DDDA216";
const USDC_ADDRESS  = "0x6EA78079162E74f357D5d265aD6b664da9ab6DE5";
const VAULT_OWNER   = "0xC5A87d826621a30CDeB9B96F01b120eBc3750Fd8";

const VAULT_ABI = [
  "function deposit(uint256 assets, address receiver) external returns (uint256 shares)",
  "function withdraw(uint256 assets, address receiver, address owner) external returns (uint256 shares)",
  "function redeem(uint256 shares, address receiver, address owner) external returns (uint256 assets)",
  "function previewDeposit(uint256 assets) external view returns (uint256)",
  "function previewRedeem(uint256 shares) external view returns (uint256)",
  "function balanceOf(address account) external view returns (uint256)",
  "function totalAssets() external view returns (uint256)",
  "function convertToAssets(uint256 shares) external view returns (uint256)",
  "function managementFeeBasisPoints() external view returns (uint256)",
];

const USDC_ABI = [
  "function approve(address spender, uint256 amount) external returns (bool)",
  "function balanceOf(address account) external view returns (uint256)",
  "function decimals() external view returns (uint8)",
  "function mint(address to, uint256 amount) external",
];

// ─── State ────────────────────────────────────────────────────
let provider, signer, vaultContract, usdcContract;
let activeModalPool = null;
let withdrawPositionId = null;
let earningsChart = null;

const state = {
  wallet: { connected: false, address: '' },
  usdcBalance: 0,
  vaultShares: 0,
  vaultValueUSD: 0,
  totalAssets: 0,
  decimals: 6,
  prices: {},
  activities: [],
  totalEarnings: 0,
};

const POOLS = [
  {
    id: 'liquid-usdc',
    symbolA: 'USDC', symbolB: 'vUSDC',
    protocol: 'LiquidYield Vault',
    apy: 24.8, tvl: 485000000, volume24h: 128000000,
    risk: 'low', category: 'stablecoin', feeTier: 1.0,
    description: 'Deposit USDC into the LiquidYield Vault and earn yield. Principal protected.',
  },
  {
    id: 'eth-usdc', symbolA: 'ETH', symbolB: 'USDC',
    protocol: 'Uniswap V3', apy: 18.4, tvl: 320000000,
    volume24h: 85000000, risk: 'medium', category: 'blue-chip', feeTier: 0.3,
    description: 'Provide ETH/USDC liquidity to Uniswap V3 and earn trading fees.',
  },
  {
    id: 'btc-eth', symbolA: 'BTC', symbolB: 'ETH',
    protocol: 'Curve', apy: 12.1, tvl: 890000000,
    volume24h: 210000000, risk: 'low', category: 'blue-chip', feeTier: 0.04,
    description: 'Stable BTC/ETH pool on Curve with low impermanent loss.',
  },
  {
    id: 'usdc-usdt', symbolA: 'USDC', symbolB: 'USDT',
    protocol: 'Curve 3Pool', apy: 8.2, tvl: 1200000000,
    volume24h: 450000000, risk: 'low', category: 'stablecoin', feeTier: 0.04,
    description: 'Stablecoin pool with near-zero impermanent loss and consistent yield.',
  },
  {
    id: 'arb-eth', symbolA: 'ARB', symbolB: 'ETH',
    protocol: 'SushiSwap', apy: 42.7, tvl: 95000000,
    volume24h: 32000000, risk: 'high', category: 'high-yield', feeTier: 0.3,
    description: 'High yield ARB/ETH pool on SushiSwap. Higher risk, higher reward.',
  },
  {
    id: 'link-eth', symbolA: 'LINK', symbolB: 'ETH',
    protocol: 'Uniswap V2', apy: 31.5, tvl: 145000000,
    volume24h: 48000000, risk: 'medium', category: 'high-yield', feeTier: 0.3,
    description: 'LINK/ETH pool with strong oracle-backed fundamentals.',
  },
];

const TOKEN_EMOJI = {
  USDC: '💵', ETH: '⟠', BTC: '₿', USDT: '💱', ARB: '🔵', LINK: '🔗', vUSDC: '🏦',
};

// ─── Utilities ────────────────────────────────────────────────
const fmt  = (n) => '$' + Number(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fmtM = (n) => n >= 1e9 ? '$' + (n / 1e9).toFixed(2) + 'B' : n >= 1e6 ? '$' + (n / 1e6).toFixed(2) + 'M' : '$' + n.toLocaleString();
const fmtP = (n) => Number(n).toFixed(1) + '%';
const short = (addr) => addr ? addr.slice(0, 6) + '…' + addr.slice(-4) : '';

function showToast(msg, type = 'success') {
  const c = document.getElementById('toast-container');
  const t = document.createElement('div');
  t.className = `toast ${type}`;
  t.innerHTML = `<span class="toast-icon">${type === 'success' ? '✅' : type === 'error' ? '❌' : '⏳'}</span><span>${msg}</span>`;
  c.appendChild(t);
  setTimeout(() => t.remove(), 5000);
}

function setText(id, val) {
  const el = document.getElementById(id);
  if (el) el.textContent = val;
}

// ─── Mock Prices ─────────────────────────────────────────────
function loadPrices() {
  state.prices = {
    ethereum: { usd: 3284.50, usd_24h_change: 2.14 },
    bitcoin:  { usd: 67420.00, usd_24h_change: 1.85 },
    'usd-coin': { usd: 1.00, usd_24h_change: 0.01 },
    tether:   { usd: 1.00, usd_24h_change: -0.01 },
    arbitrum: { usd: 1.24, usd_24h_change: 4.32 },
    chainlink:{ usd: 17.82, usd_24h_change: 3.11 },
  };
  renderPriceTicker();
}

// ─── Price Ticker ─────────────────────────────────────────────
function renderPriceTicker() {
  const tokens = [
    { id: 'ethereum', sym: 'ETH' }, { id: 'bitcoin', sym: 'BTC' },
    { id: 'usd-coin', sym: 'USDC' }, { id: 'arbitrum', sym: 'ARB' },
    { id: 'chainlink', sym: 'LINK' },
  ];
  const el = document.getElementById('price-ticker');
  let html = '<div class="ticker-track">';
  const items = [...tokens, ...tokens].map(t => {
    const p = state.prices[t.id];
    if (!p) return '';
    const ch = p.usd_24h_change;
    const cls = ch >= 0 ? 'positive' : 'negative';
    const sign = ch >= 0 ? '+' : '';
    return `<span class="ticker-item"><strong>${t.sym}</strong> ${fmt(p.usd)} <span class="${cls}">${sign}${fmtP(ch)}</span></span>`;
  }).join('');
  el.innerHTML = html + items + '</div>';
}

// ─── Navigation ──────────────────────────────────────────────
function initNavigation() {
  document.querySelectorAll('[data-page]').forEach(btn => {
    btn.addEventListener('click', () => navigateTo(btn.dataset.page));
  });
  document.querySelectorAll('[data-page-nav]').forEach(btn => {
    btn.addEventListener('click', () => navigateTo(btn.dataset.pageNav));
  });
}

function navigateTo(page) {
  document.querySelectorAll('.page-section').forEach(s => s.classList.remove('active'));
  document.querySelectorAll('.nav-link').forEach(l => l.classList.remove('active'));
  document.querySelectorAll('.mobile-nav-btn').forEach(l => l.classList.remove('active'));

  const section = document.getElementById('page-' + page);
  if (section) section.classList.add('active');

  const navBtn = document.querySelector(`.nav-link[data-page="${page}"]`);
  if (navBtn) navBtn.classList.add('active');

  const mobileBtn = document.querySelector(`.mobile-nav-btn[data-page="${page}"]`);
  if (mobileBtn) mobileBtn.classList.add('active');

  if (page === 'pools') renderAllPools();
  if (page === 'positions') renderPositions();
  if (page === 'dashboard') updateDashboardStats();
}

// ─── Wallet & Web3 ───────────────────────────────────────────
async function initWeb3() {
  if (typeof window.ethers === 'undefined') {
    showToast('ethers.js failed to load. Please refresh.', 'error'); return;
  }
  if (typeof window.ethereum !== 'undefined') {
    provider = new ethers.BrowserProvider(window.ethereum);
    usdcContract  = new ethers.Contract(USDC_ADDRESS,  USDC_ABI,  provider);
    vaultContract = new ethers.Contract(VAULT_ADDRESS, VAULT_ABI, provider);
    const accounts = await provider.listAccounts().catch(() => []);
    if (accounts.length > 0) await connectWallet();
    window.ethereum.on('accountsChanged', () => location.reload());
    window.ethereum.on('chainChanged',    () => location.reload());
  } else {
    showToast('MetaMask not detected. Please install it to use this app.', 'error');
  }
}

async function connectWallet() {
  try {
    if (!provider) { showToast('Web3 not ready', 'error'); return; }
    await provider.send('eth_requestAccounts', []);
    signer = await provider.getSigner();
    state.wallet.address = await signer.getAddress();
    state.wallet.connected = true;
    usdcContract  = usdcContract.connect(signer);
    vaultContract = vaultContract.connect(signer);

    // Verify chain
    const network = await provider.getNetwork();
    if (Number(network.chainId) !== CHAIN_ID) {
      showToast('Please switch MetaMask to Sepolia Testnet (Chain ID: 11155111)', 'error');
      try {
        await window.ethereum.request({
          method: 'wallet_switchEthereumChain',
          params: [{ chainId: '0xaa36a7' }],
        });
      } catch(e) { return; }
    }

    const btn = document.getElementById('wallet-btn');
    btn.innerHTML = `<div class="wallet-dot"></div><span>${short(state.wallet.address)}</span>`;
    btn.classList.add('connected');

    showToast('Wallet connected!');
    await syncChainData();
  } catch (err) {
    console.error('Wallet connection failed:', err);
    showToast('Failed to connect wallet. Did you approve in MetaMask?', 'error');
  }
}

async function syncChainData() {
  if (!state.wallet.connected) return;
  try {
    state.decimals = Number(await usdcContract.decimals());
    const rawUsdc  = await usdcContract.balanceOf(state.wallet.address);
    state.usdcBalance = parseFloat(ethers.formatUnits(rawUsdc, state.decimals));

    const rawShares = await vaultContract.balanceOf(state.wallet.address);
    state.vaultShares = parseFloat(ethers.formatUnits(rawShares, state.decimals));

    if (state.vaultShares > 0) {
      const rawValue = await vaultContract.convertToAssets(rawShares);
      state.vaultValueUSD = parseFloat(ethers.formatUnits(rawValue, state.decimals));
    } else {
      state.vaultValueUSD = 0;
    }

    const rawTotal = await vaultContract.totalAssets();
    state.totalAssets = parseFloat(ethers.formatUnits(rawTotal, state.decimals));

    updateDashboardStats();
    renderPositions();
    renderAllPools();
  } catch (err) {
    console.error('Failed to sync chain data:', err);
  }
}

function initWalletBtn() {
  document.getElementById('wallet-btn').addEventListener('click', () => {
    if (!state.wallet.connected) connectWallet();
  });
}

// ─── Dashboard Stats ─────────────────────────────────────────
function updateDashboardStats() {
  const tvl = state.vaultValueUSD;
  setText('stat-tvl', fmt(tvl));
  setText('stat-tvl-change', state.wallet.connected ? '⛓ On-Chain' : '—');
  setText('stat-earnings', fmt(state.totalEarnings));
  setText('stat-positions', state.vaultShares > 0 ? '1' : '0');
  setText('stat-avg-apy', state.vaultShares > 0 ? fmtP(POOLS[0].apy) : '0%');
  setText('pos-total-deposited', fmt(tvl));
  setText('pos-unclaimed', '$0.00');
  setText('pos-il', '$0.00');
  renderEarningsChart();
  renderActivityFeed();
  renderTrendingPools();
}

// ─── Earnings Chart ───────────────────────────────────────────
function renderEarningsChart() {
  const ctx = document.getElementById('earnings-chart');
  if (!ctx) return;
  const labels = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(); d.setDate(d.getDate() - (6 - i));
    return d.toLocaleDateString('en', { month: 'short', day: 'numeric' });
  });
  const data = labels.map((_, i) => parseFloat(((i + 1) * state.vaultValueUSD * 0.0007).toFixed(2)));
  if (earningsChart) earningsChart.destroy();
  earningsChart = new Chart(ctx, {
    type: 'line',
    data: {
      labels,
      datasets: [{
        label: 'Earnings (USD)',
        data,
        borderColor: '#8b5cf6',
        backgroundColor: 'rgba(139,92,246,0.12)',
        tension: 0.4, fill: true, pointRadius: 4,
        pointBackgroundColor: '#8b5cf6',
      }]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: {
        x: { grid: { color: 'rgba(255,255,255,0.05)' }, ticks: { color: '#94a3b8' } },
        y: { grid: { color: 'rgba(255,255,255,0.05)' }, ticks: { color: '#94a3b8', callback: v => '$' + v } },
      }
    }
  });
}

// ─── Activity Feed ────────────────────────────────────────────
function addActivity(type, title, amount) {
  state.activities.unshift({
    type, title, amount,
    time: new Date().toLocaleTimeString(),
    hash: '0x' + Math.random().toString(16).substr(2, 12),
  });
  renderActivityFeed();
}

function renderActivityFeed() {
  const el = document.getElementById('activity-feed');
  if (!el) return;
  if (!state.activities.length) {
    el.innerHTML = `<div class="empty-state" style="padding:2rem"><p class="text-muted">No activity yet. Start by adding liquidity!</p></div>`;
    return;
  }
  el.innerHTML = state.activities.slice(0, 8).map(a => {
    const icon = a.type === 'deposit' ? '⬇️' : a.type === 'withdraw' ? '⬆️' : '💰';
    return `<div class="activity-item">
      <div class="activity-icon">${icon}</div>
      <div class="activity-info">
        <div class="activity-title">${a.title}</div>
        <div class="activity-time text-muted">${a.time} · <a href="https://sepolia.etherscan.io/tx/${a.hash}" target="_blank" style="color:var(--accent-purple)">${a.hash.slice(0,10)}…</a></div>
      </div>
      <div class="activity-amount text-green">${a.type === 'deposit' ? '+' : '-'}${fmt(a.amount)}</div>
    </div>`;
  }).join('');
}

// ─── Pool Table Rendering ─────────────────────────────────────
function riskBadge(risk) {
  const cls = { low: 'green', medium: 'amber', high: 'red' }[risk] || 'green';
  return `<span class="risk-badge ${cls}">${risk.charAt(0).toUpperCase() + risk.slice(1)}</span>`;
}

function renderPoolRow(pool, showUserLiq = false) {
  const userLiq = pool.id === 'liquid-usdc' && state.vaultValueUSD > 0 ? fmt(state.vaultValueUSD) : '—';
  const userLiqCol = showUserLiq ? `<td>${userLiq}</td>` : '';
  const emojiA = TOKEN_EMOJI[pool.symbolA] || '🪙';
  const emojiB = TOKEN_EMOJI[pool.symbolB] || '🪙';
  const isLive = pool.id === 'liquid-usdc';
  const liveBadge = isLive ? `<span class="risk-badge green" style="font-size:0.65rem;margin-left:0.3rem">⛓ LIVE</span>` : '';
  return `<tr>
    <td>
      <div class="pool-pair">
        <div class="pool-icons">${emojiA}${emojiB}</div>
        <div>
          <div class="pool-name">${pool.symbolA}/${pool.symbolB}${liveBadge}</div>
          <div class="pool-protocol text-muted">${pool.protocol} · ${pool.feeTier}%</div>
        </div>
      </div>
    </td>
    <td><span class="text-green font-bold">${fmtP(pool.apy)}</span></td>
    <td>${fmtM(pool.tvl)}</td>
    <td>${fmtM(pool.volume24h)}</td>
    ${userLiqCol}
    <td>${riskBadge(pool.risk)}</td>
    <td>
      <button class="btn btn-primary btn-sm add-liq-btn" data-pool-id="${pool.id}">+ Add</button>
    </td>
  </tr>`;
}

function renderTrendingPools() {
  const tbody = document.getElementById('trending-pools-body');
  if (!tbody) return;
  tbody.innerHTML = POOLS.slice(0, 4).map(p => renderPoolRow(p, false)).join('');
  attachPoolButtons(tbody);
}

function renderAllPools(filter = 'all') {
  const tbody = document.getElementById('all-pools-body');
  if (!tbody) return;
  const filtered = filter === 'all' ? POOLS : POOLS.filter(p => p.category === filter);
  tbody.innerHTML = filtered.map(p => renderPoolRow(p, true)).join('');
  attachPoolButtons(tbody);
}

function attachPoolButtons(container) {
  container.querySelectorAll('.add-liq-btn').forEach(btn => {
    btn.addEventListener('click', () => openAddLiquidityModal(btn.dataset.poolId));
  });
}

// ─── Pool Filters ─────────────────────────────────────────────
function initPoolFilters() {
  document.querySelectorAll('.filter-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      renderAllPools(btn.dataset.filter);
    });
  });
}

// ─── Add Liquidity Modal ──────────────────────────────────────
function openAddLiquidityModal(poolId) {
  activeModalPool = POOLS.find(p => p.id === poolId);
  if (!activeModalPool) return;

  document.getElementById('modal-pool-title').textContent = `Add Liquidity — ${activeModalPool.symbolA}/${activeModalPool.symbolB}`;
  document.getElementById('modal-suffix-a').textContent = activeModalPool.symbolA;
  document.getElementById('modal-suffix-b').textContent = activeModalPool.symbolB;
  document.getElementById('modal-token-a-label').textContent = `${activeModalPool.symbolA} Amount`;
  document.getElementById('modal-token-b-label').textContent = `${activeModalPool.symbolB} Amount`;
  document.getElementById('modal-est-apy').textContent = fmtP(activeModalPool.apy);
  document.getElementById('modal-amount-a').value = '';
  document.getElementById('modal-amount-b').value = '';

  const balA = poolId === 'liquid-usdc' ? state.usdcBalance.toFixed(2) : '—';
  const balB = poolId === 'liquid-usdc' ? state.vaultShares.toFixed(2) : '—';
  document.getElementById('modal-balance-a').textContent = `Balance: ${balA}`;
  document.getElementById('modal-balance-b').textContent = `Balance: ${balB}`;

  if (poolId === 'liquid-usdc') {
    document.getElementById('modal-pool-info').innerHTML = `
      <div class="detail-row" style="background:rgba(139,92,246,0.1);border-radius:8px;padding:0.75rem 1rem;">
        <span>🔗 Live Sepolia Contract</span>
        <a href="https://sepolia.etherscan.io/address/${VAULT_ADDRESS}" target="_blank" style="color:var(--accent-purple);font-size:0.8rem;">${short(VAULT_ADDRESS)}</a>
      </div>`;
  } else {
    document.getElementById('modal-pool-info').innerHTML = `<p class="text-muted" style="font-size:0.875rem">${activeModalPool.description}</p>`;
  }

  document.getElementById('modal-add-liquidity').classList.add('active');
  document.getElementById('modal-amount-a').addEventListener('input', updateModalEstimates);
  document.getElementById('modal-amount-b').addEventListener('input', updateModalEstimates);
  updateModalEstimates();

  // MAX buttons
  document.getElementById('modal-max-a').onclick = () => {
    if (poolId === 'liquid-usdc') document.getElementById('modal-amount-a').value = state.usdcBalance.toFixed(6);
    updateModalEstimates();
  };
  document.getElementById('modal-max-b').onclick = () => {
    if (poolId === 'liquid-usdc') document.getElementById('modal-amount-b').value = state.usdcBalance.toFixed(6);
    updateModalEstimates();
  };
}

function closeAddLiquidityModal() {
  document.getElementById('modal-add-liquidity').classList.remove('active');
  activeModalPool = null;
}

function updateModalEstimates() {
  if (!activeModalPool) return;
  const amt = parseFloat(document.getElementById('modal-amount-b').value) || 0;
  const daily = (amt * activeModalPool.apy / 100) / 365;
  document.getElementById('modal-daily-earn').textContent = fmt(daily);
  document.getElementById('modal-pool-share').textContent = state.totalAssets > 0 ? fmtP((amt / state.totalAssets) * 100) : '~0.001%';
}

// ─── Deposit into Vault ───────────────────────────────────────
async function confirmAddLiquidity() {
  if (!activeModalPool) return;

  if (!state.wallet.connected) {
    showToast('Please connect your wallet first', 'error'); return;
  }

  // Only handle on-chain deposit for the live vault pool
  if (activeModalPool.id !== 'liquid-usdc') {
    showToast('This pool is for demo purposes. Only the LiquidYield Vault pool is live on-chain.', 'error'); return;
  }

  const amtUSDC = parseFloat(document.getElementById('modal-amount-b').value) || 0;
  if (amtUSDC <= 0) { showToast('Please enter an amount', 'error'); return; }
  if (amtUSDC > state.usdcBalance) { showToast(`Insufficient mUSDC balance. You have ${state.usdcBalance.toFixed(2)}`, 'error'); return; }

  try {
    const amountInWei = ethers.parseUnits(amtUSDC.toString(), state.decimals);

    showToast('Step 1/2: Approving USDC spend… confirm in MetaMask', 'info');
    const tx1 = await usdcContract.approve(VAULT_ADDRESS, amountInWei);
    await tx1.wait();

    showToast('Step 2/2: Depositing into Vault… confirm in MetaMask', 'info');
    const tx2 = await vaultContract.deposit(amountInWei, state.wallet.address);
    const receipt = await tx2.wait();

    showToast(`✅ Deposited ${amtUSDC} USDC! TX: ${receipt.hash.slice(0, 12)}…`);
    addActivity('deposit', 'Deposited USDC into LiquidYield Vault', amtUSDC);

    closeAddLiquidityModal();
    await syncChainData();
  } catch (err) {
    console.error('Deposit failed:', err);
    const msg = err?.reason || err?.message || 'Transaction failed or rejected';
    showToast(msg.slice(0, 100), 'error');
  }
}

// ─── Positions ────────────────────────────────────────────────
function renderPositions() {
  const grid = document.getElementById('positions-grid');
  if (!grid) return;

  if (!state.wallet.connected) {
    grid.innerHTML = `<div class="empty-state"><div class="empty-state-icon">🔗</div><p class="text-muted">Connect your wallet to see your on-chain positions.</p></div>`;
    return;
  }

  if (state.vaultShares <= 0) {
    grid.innerHTML = `<div class="empty-state">
      <div class="empty-state-icon">💧</div>
      <p class="text-muted">No active positions yet.</p>
      <button class="btn btn-primary" style="margin-top:1rem" onclick="navigateTo('pools')">Explore Pools →</button>
    </div>`;
    return;
  }

  const pool = POOLS[0];
  grid.innerHTML = `
    <div class="position-card">
      <div class="position-card-header">
        <div class="pool-pair">
          <div class="pool-icons">${TOKEN_EMOJI[pool.symbolA]}${TOKEN_EMOJI[pool.symbolB]}</div>
          <div>
            <div class="pool-name">${pool.symbolA}/${pool.symbolB}</div>
            <div class="pool-protocol text-muted">${pool.protocol} · ⛓ Sepolia</div>
          </div>
        </div>
        <span class="risk-badge green">Live</span>
      </div>
      <div class="position-stats">
        <div class="position-stat">
          <div class="stat-label">Vault Shares</div>
          <div class="stat-value">${state.vaultShares.toFixed(4)} vUSDC</div>
        </div>
        <div class="position-stat">
          <div class="stat-label">Current Value</div>
          <div class="stat-value">${fmt(state.vaultValueUSD)}</div>
        </div>
        <div class="position-stat">
          <div class="stat-label">APY</div>
          <div class="stat-value text-green">${fmtP(pool.apy)}</div>
        </div>
      </div>
      <div class="detail-row" style="margin-top:0.75rem;">
        <span class="detail-label text-muted">Contract</span>
        <a href="https://sepolia.etherscan.io/address/${VAULT_ADDRESS}" target="_blank" style="color:var(--accent-purple);font-size:0.8rem;">${short(VAULT_ADDRESS)} ↗</a>
      </div>
      <div class="position-actions">
        <button class="btn btn-primary btn-sm" onclick="openAddLiquidityModal('liquid-usdc')">+ Add More</button>
        <button class="btn btn-outline btn-sm" onclick="openWithdrawModal()">Withdraw</button>
      </div>
    </div>`;
}

// ─── Withdraw Modal ───────────────────────────────────────────
function openWithdrawModal() {
  document.getElementById('modal-withdraw').classList.add('active');
  updateWithdrawEstimate();
}

function closeWithdrawModal() {
  document.getElementById('modal-withdraw').classList.remove('active');
}

function updateWithdrawEstimate() {
  const pct = parseFloat(document.getElementById('withdraw-amount-input').value) || 100;
  const receive = state.vaultValueUSD * (pct / 100);
  setText('withdraw-receive', fmt(receive) + ' USDC');
}

async function confirmWithdraw() {
  if (!state.wallet.connected) { showToast('Connect wallet first', 'error'); return; }
  if (state.vaultShares <= 0) { showToast('No shares to withdraw', 'error'); return; }

  const pct = parseFloat(document.getElementById('withdraw-amount-input').value) || 100;
  const sharesToRedeem = state.vaultShares * (pct / 100);

  try {
    const sharesWei = ethers.parseUnits(sharesToRedeem.toFixed(state.decimals), state.decimals);
    showToast('Withdrawing… confirm in MetaMask', 'info');
    const tx = await vaultContract.redeem(sharesWei, state.wallet.address, state.wallet.address);
    const receipt = await tx.wait();
    const received = state.vaultValueUSD * (pct / 100);
    showToast(`✅ Withdrew ${fmt(received)} USDC! TX: ${receipt.hash.slice(0, 12)}…`);
    addActivity('withdraw', 'Withdrew from LiquidYield Vault', received);
    closeWithdrawModal();
    await syncChainData();
  } catch(err) {
    console.error('Withdraw failed:', err);
    showToast(err?.reason || 'Withdrawal failed or rejected', 'error');
  }
}

// ─── Yield Calculator ─────────────────────────────────────────
function initCalculator() {
  const update = () => {
    const amt  = parseFloat(document.getElementById('calc-amount').value) || 0;
    const apy  = parseFloat(document.getElementById('calc-apy').value)    || 0;
    const days = parseFloat(document.getElementById('calc-days').value)   || 0;
    const total   = amt * (apy / 100) * (days / 365);
    const daily   = amt * (apy / 100) / 365;
    const monthly = daily * 30;
    setText('calc-daily',   fmt(daily));
    setText('calc-monthly', fmt(monthly));
    setText('calc-total',   fmt(total));
    setText('calc-final',   fmt(amt + total));
  };
  ['calc-amount','calc-apy','calc-days'].forEach(id => {
    document.getElementById(id)?.addEventListener('input', update);
  });
  update();
}

// ─── Withdraw Percentage Tabs ─────────────────────────────────
function initWithdrawTabs() {
  document.querySelectorAll('[data-withdraw-pct]').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('[data-withdraw-pct]').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      document.getElementById('withdraw-amount-input').value = btn.dataset.withdrawPct;
      updateWithdrawEstimate();
    });
  });
  document.getElementById('withdraw-amount-input')?.addEventListener('input', updateWithdrawEstimate);
}

// ─── Chart Range Tabs ─────────────────────────────────────────
function initChartTabs() {
  document.querySelectorAll('[data-chart-range]').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('[data-chart-range]').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      renderEarningsChart();
    });
  });
}

// ─── Init ─────────────────────────────────────────────────────
async function init() {
  loadPrices();
  initNavigation();
  initWalletBtn();
  initPoolFilters();
  initCalculator();
  initWithdrawTabs();
  initChartTabs();

  // Modal close buttons
  document.getElementById('modal-close-btn')?.addEventListener('click', closeAddLiquidityModal);
  document.getElementById('modal-confirm-btn')?.addEventListener('click', confirmAddLiquidity);
  document.getElementById('modal-add-liquidity')?.addEventListener('click', (e) => {
    if (e.target === e.currentTarget) closeAddLiquidityModal();
  });
  document.getElementById('modal-withdraw-close')?.addEventListener('click', closeWithdrawModal);
  document.getElementById('withdraw-confirm-btn')?.addEventListener('click', confirmWithdraw);
  document.getElementById('modal-withdraw')?.addEventListener('click', (e) => {
    if (e.target === e.currentTarget) closeWithdrawModal();
  });

  updateDashboardStats();
  renderTrendingPools();
  await initWeb3();
}

document.addEventListener('DOMContentLoaded', init);
