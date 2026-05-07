/**
 * ultrachart.js - QXChart Core Engine
 * Central controller class managing canvas, state, data flow, and rendering.
 * Bridges the UI (ModalManager) with the rendering engine (Renderers) and data (Scales).
 */

class UltraChart {
    constructor() {
        // DOM Elements
        this.container = document.getElementById('chart-container');
        this.mainCanvas = document.getElementById('main-canvas');
        this.priceCanvas = document.getElementById('price-canvas');
        this.timeCanvas = document.getElementById('time-canvas');
        this.infoPanel = document.getElementById('info-panel');
        this.priceLine = document.getElementById('price-line');
        this.lastPriceLabel = document.getElementById('last-price-label');

        // Components (Initialized in init)
        this.mainRenderer = new MainRenderer(this.mainCanvas);
        this.priceRenderer = new PriceAxisRenderer(this.priceCanvas);
        this.timeRenderer = new TimeAxisRenderer(this.timeCanvas);
        
        this.timeScale = new TimeScale();
        this.priceScale = new PriceScale();

        // Data & State
        this.candles = [];
        this.ma = [];
        this.crosshair = { x: -1, y: -1, active: false };
        this.isDragging = false;
        this.lastMouseX = 0;
        this.autoScroll = true;

        // Dimensions
        this.chartWidth = 0;
        this.chartHeight = 0;
        this.renderPending = false;
        this.priceScaleDirty = true;

        // Indicators (Externalized logic)
        this.donchianSignals = this._initDonchian();

        this.init();
    }

    // Initialize indicator class if available (from external file)
    _initDonchian() {
        if (typeof DonchianSignals !== 'undefined') {
            return new DonchianSignals();
        }        return null;
    }

    init() {
        if (!this.container) return;
        this.calculateDimensions();
        this.setupEvents();
        this.requestRender();
        
        // Hide loading screen
        setTimeout(() => {
            const loading = document.getElementById('loading');
            if (loading) loading.style.display = 'none';
        }, 500);
    }

    // ======================
    // Dimensions & Layout
    // ======================
    calculateDimensions() {
        const rect = this.container.getBoundingClientRect();
        const priceAxisW = 60;
        const timeAxisH = 30;

        this.chartWidth = rect.width - priceAxisW;
        this.chartHeight = rect.height - timeAxisH;

        // Resize components
        this.mainRenderer.resize(this.chartWidth, this.chartHeight);
        this.priceRenderer.resize(priceAxisW, this.chartHeight);
        this.timeRenderer.resize(this.chartWidth, timeAxisH);

        // Adjust HTML elements
        if (this.mainCanvas) {
            this.mainCanvas.style.width = `${this.chartWidth}px`;
            this.mainCanvas.style.height = `${this.chartHeight}px`;
        }
        if (this.priceCanvas) {
            this.priceCanvas.style.width = `${priceAxisW}px`;
            this.priceCanvas.style.height = `${this.chartHeight}px`;
        }
        if (this.timeCanvas) {
            this.timeCanvas.style.width = `${this.chartWidth}px`;
            this.timeCanvas.style.height = `${timeAxisH}px`;
        }

        this.priceScaleDirty = true;
        this.requestRender();
    }
    // ======================
    // Event Handling
    // ======================
    setupEvents() {
        if (!this.mainCanvas) return;

        // Mouse Down (Start Drag)
        this.mainCanvas.addEventListener('mousedown', e => {
            this.isDragging = true;
            this.autoScroll = false;
            this.lastMouseX = e.clientX;
            this.mainCanvas.style.cursor = 'grabbing';
        });

        // Mouse Move (Drag & Crosshair)
        window.addEventListener('mousemove', e => {
            const rect = this.mainCanvas.getBoundingClientRect();
            const x = e.clientX - rect.left;
            const y = e.clientY - rect.top;

            // Crosshair logic
            if (x >= 0 && x <= this.chartWidth && y >= 0 && y <= this.chartHeight) {
                this.crosshair.x = x;
                this.crosshair.y = y;
                this.crosshair.active = true;
                this.updateInfo();
            } else {
                this.crosshair.active = false;
                this.infoPanel.style.display = 'none';
            }

            // Drag logic
            if (this.isDragging) {
                const delta = e.clientX - this.lastMouseX;
                this.timeScale.scroll(delta, this.chartWidth);
                this.lastMouseX = e.clientX;
                this.priceScaleDirty = true;
            }
            this.requestRender();
        });

        // Mouse Up (Stop Drag)
        window.addEventListener('mouseup', () => {
            this.isDragging = false;
            if (this.mainCanvas) this.mainCanvas.style.cursor = 'crosshair';
        });

        // Mouse Leave
        this.mainCanvas.addEventListener('mouseleave', () => {
            this.crosshair.active = false;            this.infoPanel.style.display = 'none';
            this.requestRender();
        });

        // Wheel (Zoom)
        this.mainCanvas.addEventListener('wheel', e => {
            e.preventDefault();
            const factor = e.deltaY > 0 ? 0.9 : 1.1;
            this.timeScale.zoom(factor, this.crosshair.x, this.chartWidth);
            this.priceScaleDirty = true;
            this.requestRender();
        }, { passive: false });

        // Resize
        window.addEventListener('resize', () => {
            if (typeof debounce === 'function') {
                debounce(() => this.calculateDimensions(), 200);
            } else {
                this.calculateDimensions();
            }
        });
    }

    // ======================
    // Info Panel Logic
    // ======================
    updateInfo() {
        if (!this.crosshair.active || this.candles.length === 0) return;

        const idx = Math.round(this.timeScale.xToIndex(this.crosshair.x, this.chartWidth));
        if (idx < 0 || idx >= this.candles.length) {
            this.infoPanel.style.display = 'none';
            return;
        }

        const c = this.candles[idx];
        if (!c) return;

        // Update Header
        const symbolEl = document.querySelector('.symbol');
        if (symbolEl) symbolEl.textContent = currentAsset;
        const tfEl = document.querySelector('.timeframe');
        if (tfEl) tfEl.textContent = currentTimeframe;

        // OHLC & Change
        const change = ((c.close - c.open) / c.open) * 100;
        const isUp = change >= 0;

        const dateEl = document.getElementById('info-date');
        if (dateEl) dateEl.textContent = new Date(c.time * 1000).toLocaleString();
        const changeEl = document.getElementById('info-change');
        if (changeEl) {
            changeEl.textContent = `${isUp ? '+' : ''}${change.toFixed(2)}%`;
            changeEl.className = `info-value ${isUp ? 'up' : 'down'}`;
        }

        ['o', 'h', 'l', 'c'].forEach(k => {
            const el = document.getElementById(`info-${k}`);
            if (el) {
                el.textContent = formatPrice(c[k]);
                el.className = `ohlc-value ${isUp ? 'up' : 'down'}`;
            }
        });

        this.infoPanel.style.display = 'block';
    }

    // ======================
    // Price Line & Timer
    // ======================
    updatePriceLineAndLabel() {
        if (this.candles.length === 0) return;

        const lastCandle = this.candles[this.candles.length - 1];
        const lastPrice = lastCandle.close;
        const isUp = lastCandle.close >= lastCandle.open;

        let y = this.priceScale.priceToY(lastPrice, this.chartHeight);
        y = Math.max(0, Math.min(this.chartHeight, y));

        // Price Line
        if (this.priceLine) {
            this.priceLine.style.top = `${y}px`;
            this.priceLine.style.color = isUp ? CONFIG.colors.up : CONFIG.colors.down;
        }

        // Price Label
        if (this.lastPriceLabel) {
            this.lastPriceLabel.style.top = `${y}px`;
            this.lastPriceLabel.style.background = isUp ? CONFIG.colors.up : CONFIG.colors.down;
            
            const priceEl = this.lastPriceLabel.querySelector('.price');
            if (priceEl) priceEl.textContent = formatPrice(lastPrice);

            // Countdown Timer
            if (typeof timeframeSeconds === 'number') {
                const timerEl = this.lastPriceLabel.querySelector('.timer');
                if (timerEl) timerEl.textContent = getCountdown(lastCandle.time, timeframeSeconds);
            }        }
    }

    // ======================
    // Data Management
    // ======================
    setCandles(candles, resetView = false) {
        this.candles = candles;
        this.timeScale.setData(this.candles);
        this.calculateMA();

        if (resetView || this.autoScroll) {
            // Use TimeScale's built-in stick method if available
            if (this.timeScale.stickToRight) {
                this.timeScale.stickToRight(this.chartWidth);
            } else {
                // Fallback manual logic
                const totalWidth = this.candles.length * this.timeScale.barSpacing;
                this.timeScale.offset = this.chartWidth - totalWidth;
            }
        }

        this.recalculateIndicators();
        this.priceScaleDirty = true;
        this.requestRender();
    }

    updateLastCandle(candle) {
        const lastIdx = this.candles.length - 1;
        const last = this.candles[lastIdx];

        if (!last || candle.time > last.time) {
            // New candle
            this.candles.push({
                index: this.candles.length,
                time: candle.time,
                open: candle.open,
                high: candle.high,
                low: candle.low,
                close: candle.close
            });
            if (this.autoScroll) {
                 if (this.timeScale.stickToRight) {
                    this.timeScale.stickToRight(this.chartWidth);
                } else {
                    const totalWidth = this.candles.length * this.timeScale.barSpacing;
                    this.timeScale.offset = this.chartWidth - totalWidth;
                }
            }
        } else {            // Update existing candle
            last.open = candle.open;
            last.high = Math.max(last.high, candle.high);
            last.low = Math.min(last.low, candle.low);
            last.close = candle.close;
        }

        // Efficient MA update
        this.calculateMA();
        this.recalculateIndicators();
        this.priceScaleDirty = true;
        this.requestRender();
    }

    // ======================
    // Indicators Logic
    // ======================
    calculateMA() {
        this.ma = [];
        if (!CONFIG.maEnabled || this.candles.length < CONFIG.maPeriod) {
            for (let i = 0; i < this.candles.length; i++) this.ma.push(null);
            return;
        }

        // Sliding window SMA calculation
        let sum = 0;
        const period = CONFIG.maPeriod;
        
        // Initial sum
        for (let i = 0; i < period; i++) sum += this.candles[i].close;
        for (let i = 0; i < period - 1; i++) this.ma.push(null);
        this.ma.push(sum / period);

        // Subsequent values
        for (let i = period; i < this.candles.length; i++) {
            sum += this.candles[i].close;
            sum -= this.candles[i - period].close;
            this.ma.push(sum / period);
        }
    }

    recalculateIndicators() {
        if (this.donchianSignals && CONFIG.donchian.enabled) {
            this.donchianSignals.processAll(this.candles);
        }
    }

    // ======================
    // Render Loop
    // ======================    requestRender() {
        if (this.renderPending) return;
        this.renderPending = true;
        requestAnimationFrame(() => {
            this.renderPending = false;
            this.render();
        });
    }

    render() {
        // 1. Main Canvas
        this.mainRenderer.clear();
        
        // Calculate Price Scale if dirty
        if (this.priceScaleDirty) {
            const visible = this.timeScale.getVisibleRange(this.chartWidth);
            this.priceScale.calculate(this.candles, visible.start, visible.end);
            this.priceScaleDirty = false;
        }

        // Draw layers
        this.mainRenderer.drawGrid(this.priceScale, this.timeScale, this.candles);
        this.mainRenderer.drawCandles(this.candles, this.timeScale, this.priceScale);
        this.mainRenderer.drawMovingAverage(this.ma, this.timeScale, this.priceScale);
        
        if (this.donchianSignals && CONFIG.donchian.enabled) {
            this.mainRenderer.drawDonchianSignals(this.donchianSignals.getSignals(), this.timeScale, this.priceScale, this.candles);
        }

        if (this.crosshair.active) {
            this.mainRenderer.drawCrosshair(this.crosshair.x, this.crosshair.y);
        }

        // 2. Axes
        this.priceRenderer.render(this.priceScale, this.chartHeight);
        this.timeRenderer.render(this.timeScale, this.candles, this.chartWidth);

        // 3. UI Overlays
        this.updatePriceLineAndLabel();
    }
}
