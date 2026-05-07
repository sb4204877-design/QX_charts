/**
 * scales.js - QXChart Scale Management
 * Handles coordinate transformations for time and price axes
 * Independent of indicators - pure scale logic
 */

// ======================
// TimeScale Class
// ======================
/**
 * Manages horizontal time axis: pixel ↔ candle index transformations
 * Handles zoom, scroll, and visible range calculations
 */
class TimeScale {
  constructor() {
    this.barSpacing = CONFIG.defaultBarSpacing;
    this.offset = 0;
    this.data = [];
  }

  /**
   * Set the candle data array for scale calculations
   * @param {Array} data - Array of candle objects
   */
  setData(data) {
    this.data = data;
  }

  /**
   * Convert candle index to X pixel position
   * @param {number} index - Candle index in data array
   * @param {number} width - Chart width in pixels
   * @returns {number} X coordinate in pixels
   */
  indexToX(index, width) {
    return this.offset + (index * this.barSpacing);
  }

  /**
   * Convert X pixel position to candle index
   * @param {number} x - X coordinate in pixels
   * @param {number} width - Chart width in pixels
   * @returns {number} Candle index (can be fractional)
   */
  xToIndex(x, width) {
    return (x - this.offset) / this.barSpacing;
  }

  /**
   * Get the range of visible candle indices based on current view   * @param {number} width - Chart width in pixels
   * @returns {Object} { start: number, end: number }
   */
  getVisibleRange(width) {
    const startIdx = Math.floor(this.xToIndex(0, width));
    const endIdx = Math.ceil(this.xToIndex(width, width));
    return {
      start: Math.max(0, startIdx),
      end: Math.min(this.data.length - 1, endIdx)
    };
  }

  /**
   * Scroll the view horizontally by pixel delta
   * @param {number} delta - Pixel amount to scroll (positive = right)
   * @param {number} width - Chart width for boundary checks
   */
  scroll(delta, width) {
    this.offset += delta;
    
    // Optional: Add boundary constraints if needed
    // const minOffset = width - (this.data.length * this.barSpacing);
    // this.offset = clamp(this.offset, minOffset, 0);
  }

  /**
   * Zoom in/out around a center point
   * @param {number} factor - Zoom factor (>1 = zoom in, <1 = zoom out)
   * @param {number} centerX - X coordinate of zoom center in pixels
   * @param {number} width - Chart width in pixels
   */
  zoom(factor, centerX, width) {
    const oldSpacing = this.barSpacing;
    const newSpacing = clamp(
      oldSpacing * factor,
      CONFIG.minBarSpacing,
      CONFIG.maxBarSpacing
    );
    
    // Calculate which candle is under the cursor
    const centerIdx = this.xToIndex(centerX, width);
    
    // Apply new spacing
    this.barSpacing = newSpacing;
    
    // Adjust offset to keep the center candle under cursor
    const newCenterX = this.indexToX(centerIdx, width);
    this.offset += (centerX - newCenterX);
  }
  /**
   * Reset scale to default view (all candles visible)
   * @param {number} width - Chart width in pixels
   */
  resetView(width) {
    this.barSpacing = CONFIG.defaultBarSpacing;
    this.stickToRight(width);
  }

  /**
   * Align view to show the latest candle at the right edge
   * @param {number} width - Chart width in pixels
   */
  stickToRight(width) {
    const totalWidth = this.data.length * this.barSpacing;
    this.offset = width - totalWidth;
  }

  /**
   * Get current bar spacing value
   * @returns {number} Bar spacing in pixels
   */
  getBarSpacing() {
    return this.barSpacing;
  }

  /**
   * Check if auto-scroll mode is active (follows latest candle)
   * @param {number} width - Chart width for position check
   * @returns {boolean} True if latest candle is visible at right edge
   */
  isAtRightEdge(width) {
    const lastX = this.indexToX(this.data.length - 1, width);
    return Math.abs(lastX - width) < 5; // 5px tolerance
  }
}

// ======================
// PriceScale Class
// ======================
/**
 * Manages vertical price axis: price ↔ Y pixel transformations
 * Handles auto-scaling with margin and precision
 */
class PriceScale {
  constructor() {
    this.min = 0;
    this.max = 0;
    this.margin = 0.05; // 5% padding above/below price range
  }
  /**
   * Calculate min/max price bounds from visible candles
   * @param {Array} candles - Full candle data array
   * @param {number} startIdx - Start index of visible range
   * @param {number} endIdx - End index of visible range
   */
  calculate(candles, startIdx, endIdx) {
    let min = Infinity;
    let max = -Infinity;
    
    // Ensure bounds are within array limits
    startIdx = Math.max(0, startIdx);
    endIdx = Math.min(candles.length - 1, endIdx);
    
    // Find min/max from visible candles
    for (let i = startIdx; i <= endIdx; i++) {
      const c = candles[i];
      if (c) {
        min = Math.min(min, c.low);
        max = Math.max(max, c.high);
      }
    }
    
    // Fallback if no valid data
    if (min === Infinity || max === -Infinity) {
      min = 0;
      max = 100;
    }
    
    // Add margin and ensure non-zero range
    const range = max - min;
    const safeRange = range < 0.0001 ? 0.0001 : range;
    
    this.min = min - (safeRange * this.margin);
    this.max = max + (safeRange * this.margin);
  }

  /**
   * Convert price value to Y pixel coordinate
   * @param {number} price - Price value
   * @param {number} height - Chart height in pixels
   * @returns {number} Y coordinate (0 = top, height = bottom)
   */
  priceToY(price, height) {
    const range = this.max - this.min;
    const ratio = (price - this.min) / range;
    return height - (ratio * height);
  }
  /**
   * Convert Y pixel coordinate to price value
   * @param {number} y - Y coordinate in pixels
   * @param {number} height - Chart height in pixels
   * @returns {number} Price value
   */
  yToPrice(y, height) {
    const range = this.max - this.min;
    const ratio = (height - y) / height;
    return this.min + (ratio * range);
  }

  /**
   * Get the current price range
   * @returns {Object} { min: number, max: number, range: number }
   */
  getRange() {
    return {
      min: this.min,
      max: this.max,
      range: this.max - this.min
    };
  }

  /**
   * Set manual price bounds (for fixed scale mode)
   * @param {number} min - Minimum price
   * @param {number} max - Maximum price
   */
  setBounds(min, max) {
    if (min < max) {
      this.min = min;
      this.max = max;
    }
  }

  /**
   * Adjust margin percentage for auto-scaling
   * @param {number} margin - Margin as decimal (0.05 = 5%)
   */
  setMargin(margin) {
    this.margin = clamp(margin, 0, 0.5);
  }

  /**
   * Get price label step for axis ticks
   * @param {number} preferredSteps - Desired number of tick labels
   * @returns {number} Optimal step size between labels
   */
  getLabelStep(preferredSteps = 6) {    const range = this.max - this.min;
    const rawStep = range / preferredSteps;
    
    // Round to nice number (1, 2, 5, 10, 20, 50, etc.)
    const magnitude = Math.pow(10, Math.floor(Math.log10(rawStep)));
    const normalized = rawStep / magnitude;
    
    let niceStep;
    if (normalized < 1.5) niceStep = 1;
    else if (normalized < 3.5) niceStep = 2;
    else if (normalized < 7.5) niceStep = 5;
    else niceStep = 10;
    
    return niceStep * magnitude;
  }
}

// Export for module systems (optional)
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { TimeScale, PriceScale };
}
