/**
 * UI Controller Module - Handles Theme Switcher, Tab Navigation, Dataset Table, Accordions, & Input Bindings
 */

class UIController {
  constructor(app) {
    this.app = app;
    this.initTheme();
    this.initTabs();
    this.initAccordions();
    this.initDropdownSelectors();
  }

  initTheme() {
    const btn = document.getElementById('theme-toggle');
    const isDark = localStorage.getItem('theme') === 'dark';
    if (isDark) {
      document.body.classList.add('dark-theme');
      if (btn) btn.textContent = '☀️';
    }

    if (btn) {
      btn.addEventListener('click', () => {
        document.body.classList.toggle('dark-theme');
        const darkNow = document.body.classList.contains('dark-theme');
        localStorage.setItem('theme', darkNow ? 'dark' : 'light');
        btn.textContent = darkNow ? '☀️' : '🌙';
        
        // Redraw canvases with new theme colors
        this.app.renderAllVisualizations();
      });
    }
  }

  initTabs() {
    const tabBtns = document.querySelectorAll('.tab-btn');
    tabBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        const targetTab = btn.getAttribute('data-tab');
        
        // Deactivate all tabs
        document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
        document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));

        // Activate selected tab
        btn.classList.add('active');
        const targetEl = document.getElementById(targetTab);
        if (targetEl) targetEl.classList.add('active');

        // Trigger redraw
        setTimeout(() => this.app.renderAllVisualizations(), 50);
      });
    });
  }

  initAccordions() {
    const accHeaders = document.querySelectorAll('.accordion-header');
    accHeaders.forEach(header => {
      header.addEventListener('click', () => {
        const item = header.parentElement;
        item.classList.toggle('open');
      });
    });
  }

  initDropdownSelectors() {
    // Populate select options for 3D and Heatmap weight axes based on dataset features
    const updateSelects = () => {
      const k = this.app.dataset.numFeatures;
      const selects = ['select-3d-w1', 'select-3d-w2', 'select-heatmap-w1', 'select-heatmap-w2'];

      selects.forEach(id => {
        const sel = document.getElementById(id);
        if (!sel) return;
        sel.innerHTML = '';

        for (let j = 0; j < k; j++) {
          const opt = document.createElement('option');
          opt.value = j;
          opt.textContent = `Weight w${j + 1} (${this.app.dataset.featureNames[j] || 'x'+(j+1)})`;
          sel.appendChild(opt);
        }
      });

      // Default indices (0 vs 1)
      const sel3dW1 = document.getElementById('select-3d-w1');
      const sel3dW2 = document.getElementById('select-3d-w2');
      const selHmW1 = document.getElementById('select-heatmap-w1');
      const selHmW2 = document.getElementById('select-heatmap-w2');

      if (sel3dW1) sel3dW1.value = 0;
      if (sel3dW2 && k > 1) sel3dW2.value = 1;
      if (selHmW1) selHmW1.value = 0;
      if (selHmW2 && k > 1) selHmW2.value = 1;
    };

    this.updateDropdowns = updateSelects;
  }

  updateDatasetTable(dataset) {
    const headRow = document.getElementById('dataset-table-head');
    const tbody = document.getElementById('dataset-table-body');
    const badge = document.getElementById('dataset-info-badge');

    if (badge) badge.textContent = `m=${dataset.numSamples}, k=${dataset.numFeatures}`;

    if (headRow) {
      let headersHTML = '<th>#</th>';
      dataset.featureNames.forEach(fn => {
        headersHTML += `<th>${fn}</th>`;
      });
      headersHTML += `<th>${dataset.targetName}</th>`;
      headRow.innerHTML = headersHTML;
    }

    if (tbody) {
      let bodyHTML = '';
      const limit = Math.min(dataset.numSamples, 100); // Display up to 100 rows
      for (let i = 0; i < limit; i++) {
        bodyHTML += `<tr><td>${i + 1}</td>`;
        for (let j = 0; j < dataset.numFeatures; j++) {
          bodyHTML += `<td>${dataset.X[i][j].toFixed(2)}</td>`;
        }
        bodyHTML += `<td style="font-weight:700; color:var(--primary);">${dataset.y[i].toFixed(2)}</td></tr>`;
      }
      tbody.innerHTML = bodyHTML;
    }
  }

  updateLiveModelDisplay(model, dataset) {
    const state = model.history[model.history.length - 1] || {
      weights: model.weights,
      bias: model.bias,
      cost: model.computeCost(dataset.getActiveData().X, dataset.getActiveData().y),
      epoch: 0
    };

    // Update Live Hypothesis Box
    const hypBox = document.getElementById('live-hypothesis-box');
    if (hypBox) {
      let expr = '&ycirc; = ';
      state.weights.forEach((w, j) => {
        expr += `<span class="math-value">${w >= 0 && j > 0 ? '+ ' : ''}${w.toFixed(4)}</span>x<sub>${j+1}</sub> `;
      });
      expr += `<span class="math-value">${state.bias >= 0 ? '+ ' : ''}${state.bias.toFixed(4)}</span>`;
      hypBox.innerHTML = expr;
    }

    // Update Live Weights Badges
    const weightsContainer = document.getElementById('live-weights-container');
    if (weightsContainer) {
      let html = '';
      state.weights.forEach((w, j) => {
        html += `
          <div class="glass-card" style="padding:0.75rem;">
            <div style="font-size:0.8rem; color:var(--text-muted);">w<sub>${j+1}</sub> (${dataset.featureNames[j] || 'x'+(j+1)})</div>
            <div style="font-family:var(--font-code); font-weight:700; font-size:1.1rem; color:var(--primary);">${w.toFixed(4)}</div>
          </div>
        `;
      });
      html += `
        <div class="glass-card" style="padding:0.75rem;">
          <div style="font-size:0.8rem; color:var(--text-muted);">Bias (b)</div>
          <div style="font-family:var(--font-code); font-weight:700; font-size:1.1rem; color:var(--secondary);">${state.bias.toFixed(4)}</div>
        </div>
      `;
      weightsContainer.innerHTML = html;
    }

    // Update Live Cost Display
    const costDisp = document.getElementById('live-cost-display');
    if (costDisp) costDisp.textContent = state.cost.toFixed(6);

    const epNum = document.getElementById('live-epoch-num');
    if (epNum) epNum.textContent = state.epoch;

    const maxEp = document.getElementById('live-max-epoch');
    if (maxEp) maxEp.textContent = model.maxEpochs;

    // Update Prediction Section Live Equation Box
    const eqFitted = document.getElementById('eq-fitted-str');
    if (eqFitted) eqFitted.innerHTML = hypBox ? hypBox.innerHTML.replace('&ycirc; = ', '') : '';

    this.updatePredictionInputs(dataset);
  }

  updatePredictionInputs(dataset) {
    const container = document.getElementById('predict-inputs-container');
    if (!container || container.children.length === dataset.numFeatures) return;

    container.innerHTML = '';
    for (let j = 0; j < dataset.numFeatures; j++) {
      const meanVal = dataset.featureMeans[j] || 10;
      const group = document.createElement('div');
      group.className = 'control-group';
      group.innerHTML = `
        <label class="control-label">${dataset.featureNames[j] || `Feature x${j+1}`}</label>
        <input type="number" id="predict-x-${j}" class="text-input" value="${meanVal.toFixed(2)}" step="any">
      `;
      container.appendChild(group);
    }
  }

  evaluatePrediction(model, dataset) {
    const xInputs = [];
    for (let j = 0; j < dataset.numFeatures; j++) {
      const inp = document.getElementById(`predict-x-${j}`);
      xInputs.push(inp ? parseFloat(inp.value) || 0 : 0);
    }

    let yPred = 0;
    let normX = [...xInputs];

    if (dataset.shouldStandardize) {
      for (let j = 0; j < dataset.numFeatures; j++) {
        normX[j] = (xInputs[j] - dataset.featureMeans[j]) / dataset.featureStds[j];
      }
      const normYPred = model.predictSample(normX);
      yPred = normYPred * dataset.yStd + dataset.yMean; // De-normalize output
    } else {
      yPred = model.predictSample(xInputs);
    }

    const resCard = document.getElementById('predict-result-card');
    const resVal = document.getElementById('predict-result-value');
    const resSteps = document.getElementById('predict-result-steps');

    if (resCard) resCard.style.display = 'block';
    if (resVal) resVal.textContent = yPred.toFixed(4);

    if (resSteps) {
      let stepStr = `Calculation: &ycirc; = `;
      xInputs.forEach((xVal, j) => {
        stepStr += `(${model.weights[j].toFixed(3)} &times; ${xVal.toFixed(2)}) + `;
      });
      stepStr += `${model.bias.toFixed(3)} = ${yPred.toFixed(4)}`;
      resSteps.innerHTML = stepStr;
    }
  }

  updateSummaryStats(model) {
    if (!model.history || model.history.length === 0) return;

    const initCost = model.history[0].cost;
    const finalCost = model.history[model.history.length - 1].cost;
    const dropPct = ((initCost - finalCost) / (initCost || 1)) * 100;

    const elInit = document.getElementById('sum-init-cost');
    const elFinal = document.getElementById('sum-final-cost');
    const elDrop = document.getElementById('sum-cost-drop');
    const elEpochs = document.getElementById('sum-total-epochs');

    if (elInit) elInit.textContent = initCost.toFixed(6);
    if (elFinal) elFinal.textContent = finalCost.toFixed(6);
    if (elDrop) elDrop.textContent = `${dropPct.toFixed(2)}%`;
    if (elEpochs) elEpochs.textContent = model.history.length - 1;
  }
}
