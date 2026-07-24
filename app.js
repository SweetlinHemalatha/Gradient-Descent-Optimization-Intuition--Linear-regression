/**
 * App Module - Main Application Orchestrator & Animation Controller
 */

class App {
  constructor() {
    // Instantiate Core Modules
    this.dataset = new DatasetGenerator();
    this.model = new LinearRegressionModel(this.dataset.numFeatures);
    this.stepEngine = new StepEngine();
    this.flowchart = new FlowchartController();
    this.canvas2d = new Canvas2DRenderer();
    this.canvas3d = new Canvas3DRenderer('canvas-3d');
    this.ui = new UIController(this);

    this.isTraining = false;
    this.animationTimer = null;
    this.animationSpeed = 300; // ms per epoch

    this.initControls();
    this.initDataset();
    this.initHeroCanvas();

    window.addEventListener('resize', () => this.renderAllVisualizations());
  }

  initDataset() {
    this.ui.updateDropdowns();
    this.ui.updateDatasetTable(this.dataset);
    this.resetModel();
  }

  resetModel() {
    this.pauseTraining();
    const initType = document.getElementById('select-init')?.value || 'random';
    this.model.init(this.dataset.numFeatures, initType);
    
    // Record initial step 0
    const activeData = this.dataset.getActiveData();
    this.model.recordState(activeData.X, activeData.y);

    this.updateAllUI();
  }

  initControls() {
    // Dataset Controls
    document.getElementById('dataset-preset')?.addEventListener('change', (e) => {
      this.dataset.setParams({ preset: e.target.value });
      this.initDataset();
    });

    document.getElementById('slider-samples')?.addEventListener('input', (e) => {
      const val = parseInt(e.target.value);
      document.getElementById('val-samples').textContent = val;
      this.dataset.setParams({ numSamples: val });
      this.initDataset();
    });

    document.getElementById('slider-features')?.addEventListener('input', (e) => {
      const val = parseInt(e.target.value);
      document.getElementById('val-features').textContent = val;
      this.dataset.setParams({ numFeatures: val });
      this.initDataset();
    });

    document.getElementById('slider-noise')?.addEventListener('input', (e) => {
      const val = parseFloat(e.target.value);
      document.getElementById('val-noise').textContent = val;
      this.dataset.setParams({ noiseLevel: val });
      this.initDataset();
    });

    document.getElementById('check-standardize')?.addEventListener('change', (e) => {
      this.dataset.setParams({ shouldStandardize: e.target.checked });
      this.initDataset();
    });

    document.getElementById('btn-gen-dataset')?.addEventListener('click', () => {
      this.dataset.generate();
      this.initDataset();
    });

    document.getElementById('btn-export-csv')?.addEventListener('click', () => {
      this.dataset.exportCSV();
    });

    // Model Controls
    document.getElementById('slider-lr')?.addEventListener('input', (e) => {
      const lr = parseFloat(e.target.value);
      document.getElementById('val-lr').textContent = lr;
      this.model.learningRate = lr;
    });

    document.getElementById('slider-epochs')?.addEventListener('input', (e) => {
      const epochs = parseInt(e.target.value);
      document.getElementById('val-epochs').textContent = epochs;
      this.model.maxEpochs = epochs;
    });

    document.getElementById('slider-speed')?.addEventListener('input', (e) => {
      const spd = parseInt(e.target.value);
      const labels = ['Very Slow', 'Slow', 'Medium', 'Fast', 'Ultra'];
      document.getElementById('val-speed').textContent = labels[spd - 1];
      const speeds = [1000, 600, 300, 100, 30];
      this.animationSpeed = speeds[spd - 1];
      if (this.isTraining) {
        this.pauseTraining();
        this.startTraining();
      }
    });

    document.getElementById('select-init')?.addEventListener('change', () => {
      this.resetModel();
    });

    // Buttons
    document.getElementById('btn-start')?.addEventListener('click', () => this.toggleTraining());
    document.getElementById('btn-pause')?.addEventListener('click', () => this.pauseTraining());
    document.getElementById('btn-step-fwd')?.addEventListener('click', () => this.stepForward());
    document.getElementById('btn-step-bwd')?.addEventListener('click', () => this.stepBackward());
    document.getElementById('btn-reset')?.addEventListener('click', () => this.resetModel());
    document.getElementById('btn-random-init')?.addEventListener('click', () => {
      document.getElementById('select-init').value = 'random';
      this.resetModel();
    });

    // Step Engine Slider Controls
    const sliderStep = document.getElementById('slider-step-epoch');
    if (sliderStep) {
      sliderStep.addEventListener('input', (e) => {
        const ep = parseInt(e.target.value);
        this.renderStepDecomposition(ep);
      });
    }

    document.getElementById('btn-step-prev')?.addEventListener('click', () => {
      const curEp = this.stepEngine.selectedEpoch;
      this.renderStepDecomposition(curEp - 1);
    });

    document.getElementById('btn-step-next')?.addEventListener('click', () => {
      const curEp = this.stepEngine.selectedEpoch;
      this.renderStepDecomposition(curEp + 1);
    });

    // Prediction Button
    document.getElementById('btn-predict-now')?.addEventListener('click', () => {
      this.ui.evaluatePrediction(this.model, this.dataset);
    });

    // Dropdown change triggers for 3D & Heatmap
    ['select-3d-w1', 'select-3d-w2', 'select-heatmap-w1', 'select-heatmap-w2'].forEach(id => {
      document.getElementById(id)?.addEventListener('change', () => this.renderAllVisualizations());
    });
  }

  toggleTraining() {
    if (this.isTraining) {
      this.pauseTraining();
    } else {
      this.startTraining();
    }
  }

  startTraining() {
    if (this.model.currentEpoch >= this.model.maxEpochs) {
      this.resetModel();
    }

    this.isTraining = true;
    const btnStart = document.getElementById('btn-start');
    const btnPause = document.getElementById('btn-pause');
    if (btnStart) btnStart.textContent = '⏸ Pause Training';
    if (btnPause) btnPause.disabled = false;

    this.animationTimer = setInterval(() => {
      if (this.model.currentEpoch < this.model.maxEpochs) {
        const activeData = this.dataset.getActiveData();
        this.model.step(activeData.X, activeData.y);
        
        // Highlight flowchart node
        this.flowchart.highlightStep(this.model.currentEpoch);
        this.updateAllUI();
      } else {
        this.pauseTraining();
      }
    }, this.animationSpeed);
  }

  pauseTraining() {
    this.isTraining = false;
    if (this.animationTimer) clearInterval(this.animationTimer);
    const btnStart = document.getElementById('btn-start');
    const btnPause = document.getElementById('btn-pause');
    if (btnStart) btnStart.textContent = '▶ Start Training';
    if (btnPause) btnPause.disabled = true;
  }

  stepForward() {
    this.pauseTraining();
    if (this.model.currentEpoch < this.model.maxEpochs) {
      const activeData = this.dataset.getActiveData();
      this.model.step(activeData.X, activeData.y);
      this.flowchart.highlightStep(this.model.currentEpoch);
      this.updateAllUI();
    }
  }

  stepBackward() {
    this.pauseTraining();
    if (this.model.currentEpoch > 0) {
      this.model.currentEpoch--;
      this.model.history.pop();
      const lastState = this.model.history[this.model.history.length - 1];
      if (lastState) {
        this.model.weights = [...lastState.weights];
        this.model.bias = lastState.bias;
      }
      this.flowchart.highlightStep(this.model.currentEpoch);
      this.updateAllUI();
    }
  }

  updateAllUI() {
    this.ui.updateLiveModelDisplay(this.model, this.dataset);
    this.ui.updateSummaryStats(this.model);

    // Sync Step Engine Slider
    const sliderStep = document.getElementById('slider-step-epoch');
    const stepBadge = document.getElementById('step-epoch-badge');
    if (sliderStep) {
      sliderStep.max = Math.max(0, this.model.history.length - 1);
      sliderStep.value = this.model.history.length - 1;
    }
    if (stepBadge) {
      stepBadge.textContent = `Epoch ${this.model.currentEpoch} / ${this.model.history.length - 1}`;
    }

    this.renderStepDecomposition(this.model.history.length - 1);
    this.renderAllVisualizations();
    this.renderHeroCanvas();
  }

  renderStepDecomposition(epochIndex) {
    const container = document.getElementById('step-decomposition-container');
    if (container) {
      container.innerHTML = this.stepEngine.renderStepDetails(this.model, this.dataset, epochIndex);
    }
    const sliderStep = document.getElementById('slider-step-epoch');
    const stepBadge = document.getElementById('step-epoch-badge');
    if (sliderStep) sliderStep.value = this.stepEngine.selectedEpoch;
    if (stepBadge) stepBadge.textContent = `Epoch ${this.stepEngine.selectedEpoch} / ${Math.max(0, this.model.history.length - 1)}`;
  }

  renderAllVisualizations() {
    const history = this.model.history;
    const activeData = this.dataset.getActiveData();

    // 1. Line Chart Error vs Epoch
    const canvasError = document.getElementById('canvas-error');
    if (canvasError) {
      this.canvas2d.drawLineChart(canvasError, history, 'cost', 'Cost J(w, b) vs Epoch', 'Epoch', 'MSE Cost J');
    }

    // 2. Weights Trajectories Chart
    const canvasWeights = document.getElementById('canvas-weights');
    if (canvasWeights) {
      this.canvas2d.drawWeightChart(canvasWeights, history, this.dataset.featureNames);
    }

    // 3. Gradient Norm Chart
    const canvasGrad = document.getElementById('canvas-gradients');
    if (canvasGrad) {
      this.canvas2d.drawLineChart(canvasGrad, history, 'normGrad', 'Gradient Norm vs Epoch', 'Epoch', 'Gradient Norm ||∇J||', true);
    }

    // 4. Prediction vs Actual Scatter
    const canvasPred = document.getElementById('canvas-prediction');
    if (canvasPred) {
      this.canvas2d.drawPredictionScatter(canvasPred, activeData, this.model);
    }

    // 5. Residual Plot
    const canvasRes = document.getElementById('canvas-residuals');
    if (canvasRes) {
      this.canvas2d.drawResidualPlot(canvasRes, activeData, this.model);
    }

    // 6. 2D Contour Heatmap
    const canvasHm = document.getElementById('canvas-heatmap');
    if (canvasHm) {
      const w1Idx = parseInt(document.getElementById('select-heatmap-w1')?.value || '0');
      const w2Idx = parseInt(document.getElementById('select-heatmap-w2')?.value || '1');
      this.canvas2d.drawContourHeatmap(canvasHm, activeData, this.model, w1Idx, w2Idx);
    }

    // 7. 3D Cost Surface
    if (this.canvas3d) {
      const w1Idx = parseInt(document.getElementById('select-3d-w1')?.value || '0');
      const w2Idx = parseInt(document.getElementById('select-3d-w2')?.value || '1');
      this.canvas3d.render(activeData, this.model, w1Idx, w2Idx);
    }
  }

  // Animated Hero Canvas Fit Preview
  initHeroCanvas() {
    this.renderHeroCanvas();
  }

  renderHeroCanvas() {
    const canvas = document.getElementById('hero-canvas');
    if (!canvas) return;
    const setup = this.canvas2d.setupCanvas(canvas);
    if (!setup) return;

    const { ctx, width, height } = setup;
    const activeData = this.dataset.getActiveData();

    this.canvas2d.drawPredictionScatter(canvas, activeData, this.model);
  }
}

// Instantiate App on DOM Ready
document.addEventListener('DOMContentLoaded', () => {
  window.app = new App();
});
