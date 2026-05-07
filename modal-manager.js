/**
 * modal-manager.js - QXChart UI & Modal Management
 * Handles all menu interactions, settings panels, indicators list,
 * timeframe selection, symbol search, and UI controls.
 * Strictly UI-focused: updates CONFIG and triggers chart refreshes.
 * Does NOT contain indicator calculation logic.
 */

class ModalManager {
  constructor(chartInstance) {
    this.chart = chartInstance;
    this.modals = {
      menu: document.getElementById('menu-modal'),
      indicators: document.getElementById('indicators-modal'),
      settings: document.getElementById('settings-modal'),
      timeframes: document.getElementById('timeframes-modal'),
      symbols: document.getElementById('symbols-modal'),
      donchianSettings: document.getElementById('donchian-settings-panel')
    };
    this.init();
  }

  init() {
    this.initModals();
    this.initTimeframes();
    this.initSettings();
    this.initIndicators();
    this.initSymbols();
    this.initDonchianSettings();
  }

  // ======================
  // Core Modal Logic
  // ======================
  initModals() {
    // Open main menu
    document.getElementById('menu-button').addEventListener('click', () => this.showModal('menu'));

    // Close buttons
    const closeMap = {
      menu: 'menu-close', indicators: 'indicators-close', settings: 'settings-close',
      timeframes: 'timeframes-close', symbols: 'symbols-close', donchianSettings: 'donchian-settings-close'
    };
    Object.entries(closeMap).forEach(([name, btnId]) => {
      const btn = document.getElementById(btnId);
      if (btn) btn.addEventListener('click', () => this.hideModal(name));
    });

    // Settings panel close
    document.getElementById('settings-panel-close').addEventListener('click', () => {      document.getElementById('indicator-settings-panel').classList.remove('active');
    });

    // Menu items routing
    document.querySelectorAll('.menu-item').forEach(item => {
      item.addEventListener('click', (e) => {
        const action = e.currentTarget.dataset.action;
        this.hideModal('menu');
        if (this.modals[action]) this.showModal(action);
      });
    });

    // Click outside to close
    Object.values(this.modals).forEach(modal => {
      modal.addEventListener('click', (e) => {
        if (e.target === modal) this.hideAllModals();
      });
    });
  }

  // ======================
  // Timeframes
  // ======================
  initTimeframes() {
    const grid = document.getElementById('timeframes-grid');
    Object.keys(TIMEFRAMES).forEach(tf => {
      const btn = document.createElement('div');
      btn.className = 'timeframe-btn';
      btn.textContent = tf;
      if (tf === currentTimeframe) btn.classList.add('active');

      btn.addEventListener('click', () => {
        document.querySelectorAll('.timeframe-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        if (typeof selectTimeframe === 'function') selectTimeframe(tf);
        this.hideModal('timeframes');
      });
      grid.appendChild(btn);
    });
  }

  // ======================
  // Global Settings (Colors)
  // ======================
  initSettings() {
    const bindColorPicker = (id, configPath) => {
      document.getElementById(id).addEventListener('change', e => {
        CONFIG.colors[configPath] = e.target.value;
        this.chart.requestRender();
      });    };
    bindColorPicker('bg-color', 'bg');
    bindColorPicker('up-color', 'up');
    bindColorPicker('down-color', 'down');
  }

  // ======================
  // Indicators List & Toggles
  // ======================
  initIndicators() {
    const indicatorsList = document.getElementById('indicators-list');
    const applyBtn = document.getElementById('apply-ma-settings');
    const maPeriodInput = document.getElementById('ma-period');
    const maPeriodValue = document.getElementById('ma-period-value');
    const maColorInput = document.getElementById('ma-color');

    this.renderIndicatorList(indicatorsList);

    applyBtn.onclick = () => {
      CONFIG.maPeriod = parseInt(maPeriodInput.value);
      CONFIG.maColor = maColorInput.value;
      document.getElementById('indicator-settings-panel').classList.remove('active');
      if (this.chart && typeof this.chart.calculateMA === 'function') this.chart.calculateMA();
      this.chart.requestRender();
    };

    maPeriodInput.oninput = e => maPeriodValue.textContent = e.target.value;
  }

  renderIndicatorList(container) {
    container.innerHTML = `
      <div class="indicator-item">
        <div class="indicator-info">
          <div class="indicator-badge">MA</div><span>Moving Average</span>
        </div>
        <div class="indicator-actions">
          <button class="indicator-btn settings ma-settings-btn" title="Settings">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>
          </button>
          <button class="indicator-btn toggle ma-toggle-btn ${CONFIG.maEnabled ? '' : 'hidden'}" title="Toggle Visibility">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
          </button>
        </div>
      </div>
      <div class="indicator-item">
        <div class="indicator-info">
          <div class="indicator-badge" style="background: #1ecb4f; color: #000;">DC</div><span>Donchian Signals</span>
        </div>
        <div class="indicator-actions">
          <button class="indicator-btn settings donchian-settings-btn" title="Settings">            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>
          </button>
          <button class="indicator-btn toggle donchian-toggle-btn ${CONFIG.donchian.enabled ? '' : 'hidden'}" title="Toggle Visibility">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
          </button>
        </div>
      </div>
    `;

    // MA Events
    container.querySelector('.ma-settings-btn').onclick = () => 
      document.getElementById('indicator-settings-panel').classList.add('active');
    container.querySelector('.ma-toggle-btn').onclick = (e) => {
      CONFIG.maEnabled = !CONFIG.maEnabled;
      e.currentTarget.classList.toggle('hidden', !CONFIG.maEnabled);
      this.chart.requestRender();
    };

    // Donchian Events
    container.querySelector('.donchian-settings-btn').onclick = () => 
      document.getElementById('donchian-settings-panel').classList.add('active');
    container.querySelector('.donchian-toggle-btn').onclick = (e) => {
      CONFIG.donchian.enabled = !CONFIG.donchian.enabled;
      e.currentTarget.classList.toggle('hidden', !CONFIG.donchian.enabled);
      if (CONFIG.donchian.enabled && typeof this.chart.recalculateIndicators === 'function') {
        this.chart.recalculateIndicators();
      }
      this.chart.requestRender();
    };
  }

  // ======================
  // Donchian Settings Panel
  // ======================
  initDonchianSettings() {
    const lengthInput = document.getElementById('donchian-length');
    const maInput = document.getElementById('donchian-ma');
    const buyColorInput = document.getElementById('donchian-buy-color');
    const sellColorInput = document.getElementById('donchian-sell-color');
    const applyBtn = document.getElementById('apply-donchian-settings');

    lengthInput.oninput = e => document.getElementById('donchian-length-value').textContent = e.target.value;
    maInput.oninput = e => document.getElementById('donchian-ma-value').textContent = e.target.value;

    applyBtn.onclick = () => {
      CONFIG.donchian.donchianLength = parseInt(lengthInput.value);
      CONFIG.donchian.maLength = parseInt(maInput.value);
      CONFIG.donchian.buyColor = buyColorInput.value;
      CONFIG.donchian.sellColor = sellColorInput.value;
      this.hideModal('donchianSettings');      if (typeof this.chart.recalculateIndicators === 'function') this.chart.recalculateIndicators();
      this.chart.requestRender();
    };
  }

  // ======================
  // Symbols List & Search
  // ======================
  initSymbols() {
    const searchInput = document.getElementById('symbol-search');
    const symbolsList = document.getElementById('symbols-list');

    const renderSymbols = (filter = '') => {
      const filtered = AVAILABLE_SYMBOLS.filter(s => s.toLowerCase().includes(filter.toLowerCase()));
      if (filtered.length === 0) {
        symbolsList.innerHTML = '<div class="no-results">No symbols found</div>';
        return;
      }
      symbolsList.innerHTML = '';
      filtered.forEach((s, index) => {
        const item = document.createElement('div');
        item.className = 'symbol-item';
        item.dataset.symbol = s;
        item.innerHTML = `<span class="symbol-name">${s}</span>`;
        item.style.animationDelay = `${index * 0.05}s`;
        symbolsList.appendChild(item);
      });

      symbolsList.querySelectorAll('.symbol-item').forEach(item => {
        item.addEventListener('click', () => {
          if (typeof selectAsset === 'function') selectAsset(item.dataset.symbol);
          this.hideModal('symbols');
        });
      });
    };

    searchInput.addEventListener('input', e => renderSymbols(e.target.value));
    renderSymbols();
  }

  // ======================
  // Visibility Helpers
  // ======================
  showModal(modalName) {
    if (this.modals[modalName]) this.modals[modalName].classList.add('active');
  }

  hideModal(modalName) {
    if (this.modals[modalName]) this.modals[modalName].classList.remove('active');
  }
  hideAllModals() {
    Object.values(this.modals).forEach(modal => modal.classList.remove('active'));
  }
}

// Export for module systems (optional)
if (typeof module !== 'undefined' && module.exports) {
  module.exports = ModalManager;
}
