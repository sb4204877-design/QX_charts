/**
 * app.js - QXChart Application Entry Point & Simulation
 * Handles data generation, global controls, initialization, and real-time tick simulation.
 * Must be loaded AFTER all core modules (config, scales, renderers, ultrachart, modal-manager).
 */

// ======================
// Data Generator
// ======================
/**
 * Generate synthetic OHLCV candlestick data
 * @param {number} count - Number of candles to generate
 * @param {number} startPrice - Initial price level
 * @param {number} timeframeSec - Candle duration in seconds
 * @returns {Array} Array of candle objects { time, open, high, low, close }
 */
function generateBitcoinData(count = 500, startPrice = 65000, timeframeSec = 60) {
  const candles = [];
  let price = startPrice;
  let time = Math.floor(Date.now() / 1000) - (count * timeframeSec);

  for (let i = 0; i < count; i++) {
    const volatility = 0.003; // 0.3% base volatility
    const bias = -0.48; // Slight upward drift bias
    const change = (Math.random() + bias) * volatility * price;
    
    const open = price;
    const close = open + change;
    const high = Math.max(open, close) + Math.random() * volatility * price * 0.5;
    const low = Math.min(open, close) - Math.random() * volatility * price * 0.5;

    candles.push({
      time,
      open: +open.toFixed(CONFIG.priceDecimals),
      high: +high.toFixed(CONFIG.priceDecimals),
      low: +low.toFixed(CONFIG.priceDecimals),
      close: +close.toFixed(CONFIG.priceDecimals)
    });

    price = close;
    time += timeframeSec;
  }
  return candles;
}

// ======================
// Global Control Functions
// ======================
/**
 * Switch trading asset/symbol * @param {string} asset - Symbol string (e.g., "BTC/USDT")
 */
function selectAsset(asset) {
  if (!chart) return;
  
  currentAsset = asset;
  needsResetView = true;
  
  // Update UI
  const symbolEl = document.querySelector('.symbol');
  if (symbolEl) symbolEl.textContent = currentAsset;

  // Select realistic base price
  let basePrice = 65000;
  if (asset === "ETH/USDT") basePrice = 3500;
  else if (asset === "XRP/USDT") basePrice = 0.60;
  else if (asset === "SOL/USDT") basePrice = 145;
  else if (asset === "DOGE/USDT") basePrice = 0.16;

  // Load new data
  chart.setCandles(generateBitcoinData(CONFIG.candleCount, basePrice, timeframeSeconds), true);
}

/**
 * Switch chart timeframe
 * @param {string} tf - Timeframe string (e.g., "1m", "4h")
 */
function selectTimeframe(tf) {
  if (!chart) return;
  
  currentTimeframe = tf;
  needsResetView = true;
  timeframeSeconds = TIMEFRAMES[tf] || 60;

  // Update UI
  const tfEl = document.querySelector('.timeframe');
  if (tfEl) tfEl.textContent = currentTimeframe;

  // Load new data
  chart.setCandles(generateBitcoinData(CONFIG.candleCount, 65000, timeframeSeconds), true);
}

// ======================
// Application Initialization
// ======================
let chart = null;
let modalManager = null;
let simulationInterval = null;

window.addEventListener('load', () => {  // 1. Initialize Chart Engine
  chart = new UltraChart();

  // 2. Initialize UI Manager
  modalManager = new ModalManager(chart);

  // 3. Load Initial Data
  const initialData = generateBitcoinData(CONFIG.candleCount, 65000, timeframeSeconds);
  chart.setCandles(initialData, true);
  needsResetView = false;

  // 4. Start Real-time Simulation
  startRealtimeSimulation();

  // Log success
  if (typeof chartLog === 'function') {
    chartLog('Application initialized successfully', 'log');
  }
});

/**
 * Simulate live market ticks updating the last candle
 */
function startRealtimeSimulation() {
  if (simulationInterval) clearInterval(simulationInterval);

  simulationInterval = setInterval(() => {
    if (!chart || chart.candles.length === 0) return;

    const last = chart.candles[chart.candles.length - 1];
    if (!last) return;

    // Generate random price movement
    const volatility = 0.002; // 0.2%
    const change = (Math.random() - 0.48) * volatility * last.close;
    const newClose = +(last.close + change).toFixed(2);
    const newHigh = Math.max(last.high, newClose);
    const newLow = Math.min(last.low, newClose);

    // Push update to chart
    chart.updateLastCandle({
      time: last.time,
      open: last.open,
      high: newHigh,
      low: newLow,
      close: newClose
    });
  }, 1000); // Update every 1 second
}
/**
 * Graceful cleanup on page unload
 */
window.addEventListener('beforeunload', () => {
  if (simulationInterval) clearInterval(simulationInterval);
  if (typeof chartLog === 'function') chartLog('Application shutting down', 'log');
});

// Export globals for module compatibility (optional)
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { generateBitcoinData, selectAsset, selectTimeframe, startRealtimeSimulation };
}
