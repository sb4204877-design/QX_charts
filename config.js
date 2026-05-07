/**
 * config.js - QXChart Configuration & Global Variables
 * This file must be loaded before all other JavaScript files
 */

// ======================
// Global Variables
// ======================
let currentAsset = "BTC/USDT";
let currentTimeframe = "1m";
let timeframeSeconds = 60;
let serverTimeOffset = 0;
let allCategories = null;
let countdownTimer = null;
let lastCandleTimeGlobal = 0;
let needsResetView = true;

// ======================
// Chart Configuration
// ======================
const CONFIG = {
  // Data & Performance
  candleCount: 500,
  defaultBarSpacing: 8,
  minBarSpacing: 2,
  maxBarSpacing: 50,
  priceDecimals: 2,
  
  // Colors Scheme
  colors: {
    bg: '#0f172a',        // Chart background
    grid: '#334155',      // Grid lines
    crosshair: '#94a3b8', // Crosshair lines
    up: '#00C510',        // Bullish candle
    down: '#ff0000',      // Bearish candle
    wick: '#64748b',      // Candle wicks
    text: '#94a3b8',      // Secondary text
    textBright: '#cbd5e1',// Primary text
    ma: '#4dffcc'         // Moving Average line
  },
  
  // Moving Average Settings
  maPeriod: 20,
  maColor: '#4dffcc',
  maEnabled: false,
  
  // Donchian Signals Settings
  donchian: {
    enabled: false,
    donchianLength: 30,   // Donchian channel period    maLength: 8,          // EMA period for signal filter
    buyColor: '#1ecb4f',  // Buy signal badge color
    sellColor: '#e02424'  // Sell signal badge color
  }
};

// ======================
// Timeframe Mapping
// ======================
const TIMEFRAMES = {
  "5s": 5,
  "10s": 10,
  "15s": 15,
  "30s": 30,
  "1m": 60,
  "2m": 120,
  "3m": 180,
  "5m": 300,
  "10m": 600,
  "15m": 900,
  "30m": 1800,
  "1h": 3600,
  "4h": 14400
};

// ======================
// Available Symbols List
// ======================
const AVAILABLE_SYMBOLS = [
  "BTC/USDT", "ETH/USDT", "BNB/USDT", "XRP/USDT", "SOL/USDT",
  "ADA/USDT", "DOGE/USDT", "AVAX/USDT", "DOT/USDT", "MATIC/USDT"
];

// ======================
// Utility Functions
// ======================

/**
 * Format price based on value magnitude
 * @param {number} price - The price to format
 * @returns {string} Formatted price string
 */
function formatPrice(price) {
  if (price >= 1000) return price.toFixed(0);
  return price.toFixed(CONFIG.priceDecimals);
}

/**
 * Format time as HH:MM
 * @param {number} timestamp - Unix timestamp in seconds * @returns {string} Formatted time string
 */
function formatTime(timestamp) {
  const date = new Date(timestamp * 1000);
  return `${date.getHours().toString().padStart(2, '0')}:${date.getMinutes().toString().padStart(2, '0')}`;
}

/**
 * Calculate countdown to next candle
 * @param {number} candleStart - Candle open time in seconds
 * @param {number} timeframeSec - Timeframe duration in seconds
 * @returns {string} Formatted countdown MM:SS
 */
function getCountdown(candleStart, timeframeSec) {
  const elapsed = (Date.now() / 1000) - candleStart;
  const remaining = Math.max(0, timeframeSec - elapsed);
  const minutes = Math.floor(remaining / 60);
  const seconds = Math.floor(remaining % 60);
  return `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
}

/**
 * Generate unique signal key for deduplication
 * @param {number} index - Candle index
 * @param {string} type - Signal type: 'buy' or 'sell'
 * @returns {string} Unique key string
 */
function getSignalKey(index, type) {
  return `idx_${index}_${type}`;
}

/**
 * Clamp value between min and max
 * @param {number} value - Value to clamp
 * @param {number} min - Minimum value
 * @param {number} max - Maximum value
 * @returns {number} Clamped value
 */
function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

/**
 * Debounce function to limit execution frequency
 * @param {Function} func - Function to debounce
 * @param {number} wait - Wait time in milliseconds
 * @returns {Function} Debounced function
 */
function debounce(func, wait) {
  let timeout;  return function executedFunction(...args) {
    const later = () => {
      clearTimeout(timeout);
      func(...args);
    };
    clearTimeout(timeout);
    timeout = setTimeout(later, wait);
  };
}

/**
 * Log with timestamp for debugging
 * @param {string} message - Log message
 * @param {string} level - Log level: 'log', 'warn', 'error'
 */
function chartLog(message, level = 'log') {
  const timestamp = new Date().toISOString().split('T')[1].split('.')[0];
  console[level](`[${timestamp}] [QXChart] ${message}`);
}

// Export for module systems (optional compatibility)
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { CONFIG, TIMEFRAMES, AVAILABLE_SYMBOLS, formatPrice, formatTime, getCountdown, getSignalKey, clamp, debounce, chartLog };
}
