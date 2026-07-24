/**
 * Canvas 2D Renderer Engine - Custom Charting & Heatmap Visualizer (Zero External Dependencies)
 */

class Canvas2DRenderer {
  constructor() {
    this.colorPalette = ['#4f46e5', '#06b6d4', '#f59e0b', '#10b981', '#ec4899', '#8b5cf6'];
  }

  isDarkMode() {
    return document.body.classList.contains('dark-theme');
  }

  getThemeColors() {
    const dark = this.isDarkMode();
    return {
      text: dark ? '#cbd5e1' : '#334155',
      grid: dark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.06)',
      axis: dark ? '#475569' : '#cbd5e1',
      bg: dark ? '#0f172a' : '#ffffff'
    };
  }

  // Setup HiDPI Canvas Context
  setupCanvas(canvas) {
    if (!canvas) return null;
    const ctx = canvas.getContext('2d');
    const rect = canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;

    if (rect.width > 0 && rect.height > 0) {
      if (canvas.width !== rect.width * dpr || canvas.height !== rect.height * dpr) {
        canvas.width = rect.width * dpr;
        canvas.height = rect.height * dpr;
      }
      ctx.resetTransform();
      ctx.scale(dpr, dpr);
    }
    return { ctx, width: rect.width, height: rect.height };
  }

  // Generic Grid & Axes Drawing Helper
  drawAxes(ctx, width, height, padding, xLabel, yLabel, xRange, yRange) {
    const colors = this.getThemeColors();
    const chartW = width - padding.left - padding.right;
    const chartH = height - padding.top - padding.bottom;

    ctx.clearRect(0, 0, width, height);

    // Draw Grid Lines
    ctx.strokeStyle = colors.grid;
    ctx.lineWidth = 1;
    const gridSteps = 5;

    for (let i = 0; i <= gridSteps; i++) {
      // Y Grid
      const y = padding.top + (chartH * i) / gridSteps;
      ctx.beginPath();
      ctx.moveTo(padding.left, y);
      ctx.lineTo(padding.left + chartW, y);
      ctx.stroke();

      // Y Label
      const yVal = yRange[1] - (i / gridSteps) * (yRange[1] - yRange[0]);
      ctx.fillStyle = colors.text;
      ctx.font = '10px sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(yVal < 0.01 && yVal > 0 ? yVal.toExponential(1) : yVal.toFixed(2), padding.left - 8, y + 3);

      // X Grid
      const x = padding.left + (chartW * i) / gridSteps;
      ctx.beginPath();
      ctx.moveTo(x, padding.top);
      ctx.lineTo(x, padding.top + chartH);
      ctx.stroke();

      // X Label
      const xVal = xRange[0] + (i / gridSteps) * (xRange[1] - xRange[0]);
      ctx.textAlign = 'center';
      ctx.fillText(xVal.toFixed(0), x, height - padding.bottom + 18);
    }

    // Main Axes
    ctx.strokeStyle = colors.axis;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(padding.left, padding.top);
    ctx.lineTo(padding.left, padding.top + chartH);
    ctx.lineTo(padding.left + chartW, padding.top + chartH);
    ctx.stroke();

    // Axis Title Labels
    ctx.fillStyle = colors.text;
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(xLabel, padding.left + chartW / 2, height - 5);

    ctx.save();
    ctx.translate(12, padding.top + chartH / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.fillText(yLabel, 0, 0);
    ctx.restore();

    return { chartW, chartH };
  }

  // A. Line Chart (Error vs Epoch / Gradient vs Epoch)
  drawLineChart(canvas, history, key, title, xLabel, yLabel, isLog = false) {
    const setup = this.setupCanvas(canvas);
    if (!setup || history.length === 0) return;
    const { ctx, width, height } = setup;

    const padding = { top: 30, right: 20, bottom: 40, left: 55 };
    const epochs = history.map(h => h.epoch);
    let values = history.map(h => typeof key === 'function' ? key(h) : h[key]);

    if (isLog) {
      values = values.map(v => Math.log10(Math.max(1e-10, v)));
    }

    const minX = 0;
    const maxX = Math.max(10, Math.max(...epochs));
    let minY = Math.min(...values);
    let maxY = Math.max(...values);
    if (minY === maxY) { minY *= 0.9; maxY *= 1.1; }
    const yMargin = (maxY - minY) * 0.1 || 1;
    minY -= yMargin; maxY += yMargin;

    const { chartW, chartH } = this.drawAxes(ctx, width, height, padding, xLabel, yLabel, [minX, maxX], [minY, maxY]);

    // Plot Line Curve
    ctx.strokeStyle = '#4f46e5';
    ctx.lineWidth = 2.5;
    ctx.beginPath();

    for (let i = 0; i < history.length; i++) {
      const x = padding.left + ((epochs[i] - minX) / (maxX - minX)) * chartW;
      const y = padding.top + chartH - ((values[i] - minY) / (maxY - minY)) * chartH;

      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // Highlight Current Point
    if (history.length > 0) {
      const lastIdx = history.length - 1;
      const lastX = padding.left + ((epochs[lastIdx] - minX) / (maxX - minX)) * chartW;
      const lastY = padding.top + chartH - ((values[lastIdx] - minY) / (maxY - minY)) * chartH;

      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(lastX, lastY, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // B. Weight Trajectories Chart
  drawWeightChart(canvas, history, featureNames) {
    const setup = this.setupCanvas(canvas);
    if (!setup || history.length === 0) return;
    const { ctx, width, height } = setup;

    const padding = { top: 30, right: 100, bottom: 40, left: 55 };
    const epochs = history.map(h => h.epoch);
    const numWeights = history[0].weights.length;

    let allW = [];
    history.forEach(h => {
      allW.push(...h.weights, h.bias);
    });

    const minX = 0;
    const maxX = Math.max(10, Math.max(...epochs));
    let minY = Math.min(...allW);
    let maxY = Math.max(...allW);
    if (minY === maxY) { minY -= 1; maxY += 1; }
    const yMargin = (maxY - minY) * 0.1 || 1;
    minY -= yMargin; maxY += yMargin;

    const { chartW, chartH } = this.drawAxes(ctx, width, height, padding, 'Epoch', 'Parameter Value', [minX, maxX], [minY, maxY]);

    // Draw lines for each weight and bias
    for (let wIdx = 0; wIdx <= numWeights; wIdx++) {
      const isBias = wIdx === numWeights;
      const label = isBias ? 'bias (b)' : (featureNames[wIdx] || `w${wIdx+1}`);
      const color = this.colorPalette[wIdx % this.colorPalette.length];

      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.beginPath();

      for (let i = 0; i < history.length; i++) {
        const val = isBias ? history[i].bias : history[i].weights[wIdx];
        const x = padding.left + ((epochs[i] - minX) / (maxX - minX)) * chartW;
        const y = padding.top + chartH - ((val - minY) / (maxY - minY)) * chartH;

        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      // Legend entry
      const legY = padding.top + wIdx * 20 + 10;
      ctx.fillStyle = color;
      ctx.fillRect(width - padding.right + 10, legY - 8, 12, 12);
      ctx.fillStyle = this.getThemeColors().text;
      ctx.font = '11px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(label.length > 12 ? label.substring(0, 10) + '..' : label, width - padding.right + 28, legY + 2);
    }
  }

  // D. Prediction vs Actual Scatter Plot
  drawPredictionScatter(canvas, activeData, model) {
    const setup = this.setupCanvas(canvas);
    if (!setup || !model || model.history.length === 0) return;
    const { ctx, width, height } = setup;

    const padding = { top: 30, right: 30, bottom: 45, left: 55 };
    const { X, y } = activeData;
    const predictions = model.predict(X);

    const allVals = [...y, ...predictions];
    let minVal = Math.min(...allVals);
    let maxVal = Math.max(...allVals);
    if (minVal === maxVal) { minVal -= 1; maxVal += 1; }
    const margin = (maxVal - minVal) * 0.1;
    minVal -= margin; maxVal += margin;

    const { chartW, chartH } = this.drawAxes(ctx, width, height, padding, 'Actual Target (y)', 'Predicted Target (ŷ)', [minVal, maxVal], [minVal, maxVal]);

    // Ideal Diagonal Line y = x
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(padding.left, padding.top + chartH);
    ctx.lineTo(padding.left + chartW, padding.top);
    ctx.stroke();
    ctx.setLineDash([]);

    // Draw Scatter Points
    for (let i = 0; i < y.length; i++) {
      const act = y[i];
      const pred = predictions[i];

      const xPixel = padding.left + ((act - minVal) / (maxVal - minVal)) * chartW;
      const yPixel = padding.top + chartH - ((pred - minVal) / (maxVal - minVal)) * chartH;

      ctx.fillStyle = '#4f46e5';
      ctx.beginPath();
      ctx.arc(xPixel, yPixel, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.7)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }

  // E. Residual Plot (Residual vs Predicted)
  drawResidualPlot(canvas, activeData, model) {
    const setup = this.setupCanvas(canvas);
    if (!setup || !model || model.history.length === 0) return;
    const { ctx, width, height } = setup;

    const padding = { top: 30, right: 30, bottom: 45, left: 55 };
    const { X, y } = activeData;
    const predictions = model.predict(X);
    const residuals = predictions.map((p, i) => p - y[i]);

    let minPred = Math.min(...predictions);
    let maxPred = Math.max(...predictions);
    let maxAbsRes = Math.max(...residuals.map(r => Math.abs(r))) || 1;

    const { chartW, chartH } = this.drawAxes(ctx, width, height, padding, 'Predicted Output (ŷ)', 'Residual (ŷ - y)', [minPred, maxPred], [-maxAbsRes * 1.2, maxAbsRes * 1.2]);

    // Zero Residual Reference Line
    const zeroY = padding.top + chartH / 2;
    ctx.strokeStyle = '#10b981';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(padding.left, zeroY);
    ctx.lineTo(padding.left + chartW, zeroY);
    ctx.stroke();
    ctx.setLineDash([]);

    // Draw Residual Dots
    for (let i = 0; i < residuals.length; i++) {
      const pred = predictions[i];
      const res = residuals[i];

      const xPixel = padding.left + ((pred - minPred) / (maxPred - minPred)) * chartW;
      const yPixel = padding.top + chartH - ((res - (-maxAbsRes * 1.2)) / (maxAbsRes * 2.4)) * chartH;

      ctx.fillStyle = res >= 0 ? '#ef4444' : '#06b6d4';
      ctx.beginPath();
      ctx.arc(xPixel, yPixel, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // G. 2D Contour Error Heatmap (w_a vs w_b)
  drawContourHeatmap(canvas, activeData, model, featureIdx1 = 0, featureIdx2 = 1) {
    const setup = this.setupCanvas(canvas);
    if (!setup || !model) return;
    const { ctx, width, height } = setup;

    const padding = { top: 30, right: 20, bottom: 45, left: 55 };
    const { X, y } = activeData;

    // Bounds for w1 and w2 around history or true values
    let historyW1 = model.history.map(h => h.weights[featureIdx1]);
    let historyW2 = model.history.map(h => h.weights[featureIdx2]);
    if (historyW1.length === 0) { historyW1 = [-2, 2]; historyW2 = [-2, 2]; }

    let minW1 = Math.min(...historyW1) - 1.0;
    let maxW1 = Math.max(...historyW1) + 1.0;
    let minW2 = Math.min(...historyW2) - 1.0;
    let maxW2 = Math.max(...historyW2) + 1.0;

    const chartW = width - padding.left - padding.right;
    const chartH = height - padding.top - padding.bottom;

    // Build Cost Mesh Matrix for Heatmap
    const cols = 40;
    const rows = 40;
    const cellW = chartW / cols;
    const cellH = chartH / rows;

    const costs = [];
    for (let r = 0; r < rows; r++) {
      const w2 = maxW2 - (r / rows) * (maxW2 - minW2);
      for (let c = 0; c < cols; c++) {
        const w1 = minW1 + (c / cols) * (maxW1 - minW1);

        // Temp weights array
        const tempW = [...model.weights];
        tempW[featureIdx1] = w1;
        tempW[featureIdx2] = w2;

        const cost = model.computeCost(X, y, tempW, model.bias);
        costs.push(cost);
      }
    }

    const maxCost = Math.max(...costs);
    const minCost = Math.min(...costs);

    // Color interpolation (Purple/Blue low cost to Yellow/Red high cost)
    const getColor = (cost) => {
      const t = Math.min(1, Math.max(0, (cost - minCost) / (maxCost - minCost || 1)));
      // HSL hue from 240 (blue) down to 0 (red)
      const hue = (1 - Math.sqrt(t)) * 240;
      return `hsl(${hue}, 85%, 55%)`;
    };

    // Draw Heatmap Cells
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const cost = costs[r * cols + c];
        ctx.fillStyle = getColor(cost);
        ctx.fillRect(padding.left + c * cellW, padding.top + r * cellH, cellW + 0.5, cellH + 0.5);
      }
    }

    // Draw Axes Grid Overlay
    this.drawAxes(ctx, width, height, padding, `Weight w${featureIdx1+1}`, `Weight w${featureIdx2+1}`, [minW1, maxW1], [minW2, maxW2]);

    // Draw Optimization Trajectory Path
    if (model.history.length > 1) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      ctx.beginPath();

      model.history.forEach((h, idx) => {
        const w1Val = h.weights[featureIdx1];
        const w2Val = h.weights[featureIdx2];

        const x = padding.left + ((w1Val - minW1) / (maxW1 - minW1)) * chartW;
        const y = padding.top + chartH - ((w2Val - minW2) / (maxW2 - minW2)) * chartH;

        if (idx === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();

      // Current location dot
      const lastH = model.history[model.history.length - 1];
      const curX = padding.left + ((lastH.weights[featureIdx1] - minW1) / (maxW1 - minW1)) * chartW;
      const curY = padding.top + chartH - ((lastH.weights[featureIdx2] - minW2) / (maxW2 - minW2)) * chartH;

      ctx.fillStyle = '#10b981';
      ctx.beginPath();
      ctx.arc(curX, curY, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }
}
