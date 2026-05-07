/**
 * renderers.js - QXChart Canvas Renderers
 * Pure rendering layer: handles all visual drawing operations.
 * Receives pre-calculated data and scales, draws candles, grid, axes, crosshair, and overlays.
 * Independent of data generation, indicators, or business logic.
 */

// ======================
// Main Chart Renderer
// ======================
class MainRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.dpr = window.devicePixelRatio || 1;
  }

  /** Resize canvas with proper device pixel ratio scaling */
  resize(width, height) {
    this.width = width;
    this.height = height;
    this.canvas.width = Math.floor(width * this.dpr);
    this.canvas.height = Math.floor(height * this.dpr);
    this.canvas.style.width = `${width}px`;
    this.canvas.style.height = `${height}px`;
    this.ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.ctx.scale(this.dpr, this.dpr);
  }

  /** Clear canvas and fill with background color */
  clear() {
    this.ctx.fillStyle = CONFIG.colors.bg;
    this.ctx.fillRect(0, 0, this.width, this.height);
  }

  /** Draw horizontal & vertical grid lines */
  drawGrid(priceScale, timeScale, candles) {
    const { ctx, width, height } = this;
    ctx.strokeStyle = CONFIG.colors.grid;
    ctx.lineWidth = 1;
    ctx.globalAlpha = 0.4;

    // Horizontal grid lines (price)
    const priceRange = priceScale.max - priceScale.min;
    const priceStep = priceRange / 6;
    for (let i = 0; i <= 6; i++) {
      const price = priceScale.min + (priceStep * i);
      const y = priceScale.priceToY(price, height);
      ctx.beginPath();
      ctx.moveTo(0, y);      ctx.lineTo(width, y);
      ctx.stroke();
    }

    // Vertical grid lines (time)
    const visible = timeScale.getVisibleRange(width);
    const timeStep = Math.max(1, Math.floor((visible.end - visible.start) / 6));
    for (let i = visible.start; i <= visible.end; i += timeStep) {
      const x = timeScale.indexToX(i, width);
      if (x < 0 || x > width) continue;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
    }

    ctx.globalAlpha = 1.0;
  }

  /** Draw candlesticks (wicks + bodies) */
  drawCandles(candles, timeScale, priceScale) {
    const { ctx, width, height } = this;
    const visible = timeScale.getVisibleRange(width);
    const candleWidth = Math.max(2, timeScale.barSpacing * 0.7);

    for (let i = visible.start; i <= visible.end; i++) {
      const c = candles[i];
      if (!c) continue;

      const x = timeScale.indexToX(i, width);
      if (x < -candleWidth || x > width + candleWidth) continue;

      const yOpen  = priceScale.priceToY(c.open, height);
      const yHigh  = priceScale.priceToY(c.high, height);
      const yLow   = priceScale.priceToY(c.low, height);
      const yClose = priceScale.priceToY(c.close, height);

      const isUp  = c.close >= c.open;
      const color = isUp ? CONFIG.colors.up : CONFIG.colors.down;

      // Wick
      ctx.strokeStyle = color;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, yHigh);
      ctx.lineTo(x, yLow);
      ctx.stroke();

      // Body
      ctx.fillStyle = color;      const bodyTop    = Math.min(yOpen, yClose);
      const bodyHeight = Math.max(1, Math.abs(yClose - yOpen));
      ctx.fillRect(x - candleWidth / 2, bodyTop, candleWidth, bodyHeight);
    }
  }

  /** Draw Moving Average line (receives pre-calculated array) */
  drawMovingAverage(maData, timeScale, priceScale) {
    if (!CONFIG.maEnabled || !maData || maData.length === 0) return;
    
    const { ctx, width, height } = this;
    const visible = timeScale.getVisibleRange(width);

    ctx.strokeStyle = CONFIG.maColor;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([]);
    ctx.beginPath();

    let started = false;
    for (let i = visible.start; i <= visible.end; i++) {
      if (i >= maData.length || maData[i] === null || maData[i] === undefined) continue;
      const x = timeScale.indexToX(i, width);
      const y = priceScale.priceToY(maData[i], height);
      if (!started) {
        ctx.moveTo(x, y);
        started = true;
      } else {
        ctx.lineTo(x, y);
      }
    }
    ctx.stroke();
  }

  /** Draw Donchian Signal overlays (receives pre-calculated signal objects) */
  drawDonchianSignals(signals, timeScale, priceScale, candles) {
    if (!CONFIG.donchian.enabled || !signals || signals.length === 0) return;
    
    const { ctx, width, height } = this;
    let drawnCount = 0;

    signals.forEach(signal => {
      const x = timeScale.indexToX(signal.index, width);
      const candle = candles[signal.index];
      if (!candle || x < -100 || x > width + 100) return;

      drawnCount++;
      const cardWidth = 50, cardHeight = 24;
      const halfCard = cardWidth / 2;
      const arrowSize = 8, gap = 3;
      let cardY, arrowTipY, arrowBaseY;
      const signalY = signal.type === 'buy' 
        ? priceScale.priceToY(candle.low, height) 
        : priceScale.priceToY(candle.high, height);

      if (signal.type === 'buy') {
        arrowTipY   = signalY + gap;
        arrowBaseY  = arrowTipY + arrowSize;
        cardY       = arrowBaseY;
      } else {
        arrowTipY   = signalY - gap;
        arrowBaseY  = arrowTipY - arrowSize;
        cardY       = arrowBaseY - cardHeight;
      }

      ctx.save();
      ctx.shadowColor = 'rgba(0, 0, 0, 0.5)';
      ctx.shadowBlur = 8;
      ctx.shadowOffsetY = 3;

      // Signal card
      ctx.fillStyle = signal.color;
      ctx.beginPath();
      if (ctx.roundRect) {
        ctx.roundRect(x - halfCard, cardY, cardWidth, cardHeight, 4);
      } else {
        ctx.rect(x - halfCard, cardY, cardWidth, cardHeight);
      }
      ctx.fill();

      // Arrow
      ctx.shadowColor = 'transparent';
      ctx.fillStyle = signal.color;
      ctx.beginPath();
      if (signal.type === 'buy') {
        ctx.moveTo(x, arrowTipY);
        ctx.lineTo(x - 6, arrowBaseY);
        ctx.lineTo(x + 6, arrowBaseY);
      } else {
        ctx.moveTo(x, arrowTipY);
        ctx.lineTo(x - 6, arrowBaseY);
        ctx.lineTo(x + 6, arrowBaseY);
      }
      ctx.closePath();
      ctx.fill();

      // Text
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 11px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';      ctx.textBaseline = 'middle';
      ctx.fillText(signal.type.toUpperCase(), x, cardY + cardHeight / 2);
      ctx.restore();
    });
  }

  /** Draw crosshair lines at cursor position */
  drawCrosshair(x, y) {
    const { ctx, width, height } = this;
    ctx.strokeStyle = CONFIG.colors.crosshair;
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
    ctx.setLineDash([]);
  }
}

// ======================
// Price Axis Renderer
// ======================
class PriceAxisRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.dpr = window.devicePixelRatio || 1;
  }

  resize(width, height) {
    this.canvas.width = Math.floor(width * this.dpr);
    this.canvas.height = Math.floor(height * this.dpr);
    this.canvas.style.width = `${width}px`;
    this.canvas.style.height = `${height}px`;
    this.ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.ctx.scale(this.dpr, this.dpr);
  }

  render(priceScale, height) {
    const { ctx } = this;
    const width = this.canvas.width / this.dpr;
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = CONFIG.colors.bg;
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = CONFIG.colors.text;
    ctx.font = '12px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';

    const priceRange = priceScale.max - priceScale.min;
    const step = priceRange / 6;

    for (let i = 0; i <= 6; i++) {
      const price = priceScale.min + (step * i);
      const y = priceScale.priceToY(price, height);
      
      const text = formatPrice(price);
      ctx.fillText(text, 8, y);
      
      // Small tick mark
      ctx.fillStyle = CONFIG.colors.grid;
      ctx.fillRect(0, y - 0.5, 5, 1);
      ctx.fillStyle = CONFIG.colors.text;
    }
  }
}

// ======================
// Time Axis Renderer
// ======================
class TimeAxisRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.dpr = window.devicePixelRatio || 1;
  }

  resize(width, height) {
    this.canvas.width = Math.floor(width * this.dpr);
    this.canvas.height = Math.floor(height * this.dpr);
    this.canvas.style.width = `${width}px`;
    this.canvas.style.height = `${height}px`;
    this.ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.ctx.scale(this.dpr, this.dpr);
  }

  render(timeScale, candles, width) {
    const { ctx } = this;
    const height = this.canvas.height / this.dpr;
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = CONFIG.colors.bg;
    ctx.fillRect(0, 0, width, height);

    ctx.fillStyle = CONFIG.colors.text;    ctx.font = '12px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';

    const visible = timeScale.getVisibleRange(width);
    const timeStep = Math.max(1, Math.floor((visible.end - visible.start) / 6));

    for (let i = visible.start; i <= visible.end; i += timeStep) {
      const x = timeScale.indexToX(i, width);
      if (x < 30 || x > width - 30) continue;
      
      const c = candles[i];
      if (!c) continue;
      
      const text = formatTime(c.time);
      ctx.fillText(text, x, 8);
      
      // Small tick mark
      ctx.fillStyle = CONFIG.colors.grid;
      ctx.fillRect(x - 0.5, 0, 1, 5);
      ctx.fillStyle = CONFIG.colors.text;
    }
  }
}

// Export for module systems (optional compatibility)
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { MainRenderer, PriceAxisRenderer, TimeAxisRenderer };
}
