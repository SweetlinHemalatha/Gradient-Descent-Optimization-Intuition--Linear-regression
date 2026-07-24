/**
 * Step Engine Module - Generates detailed numerical derivations for Section 6 (Core Feature)
 */

class StepEngine {
  constructor() {
    this.selectedEpoch = 0;
  }

  renderStepDetails(model, dataset, epochIndex) {
    if (!model || model.history.length === 0) {
      return '<div class="text-muted">No training data yet. Click "Start Training" or "Step Forward" to begin.</div>';
    }

    const epochIdx = Math.max(0, Math.min(epochIndex, model.history.length - 1));
    this.selectedEpoch = epochIdx;

    const currState = model.history[epochIdx];
    const prevState = epochIdx > 0 ? model.history[epochIdx - 1] : currState;

    const lr = model.learningRate;
    const numFeatures = model.numFeatures;
    const activeData = dataset.getActiveData();
    const X = activeData.X;
    const y = activeData.y;
    const m = X.length;

    let html = `
      <div class="step-card-header" style="display:flex; justify-content:space-between; align-items:center; margin-bottom:1.5rem;">
        <div>
          <h3>Iteration / Epoch #${currState.epoch}</h3>
          <p style="margin:0;">Detailed mathematical decomposition & Parameter update calculations</p>
        </div>
        <div style="text-align:right;">
          <span class="badge badge-primary" style="font-size:1rem;">Cost J(w,b) = ${currState.cost.toFixed(6)}</span>
        </div>
      </div>

      <!-- Current State Summary Grid -->
      <div class="grid-3" style="margin-bottom: 1.5rem;">
        <div class="glass-card" style="padding: 1rem;">
          <div style="font-size:0.85rem; color:var(--text-muted);">Current Weights (w)</div>
          <div style="font-family:var(--font-code); font-weight:700; font-size:1.1rem; color:var(--primary);">
            ${prevState.weights.map((w, i) => `w<sub>${i+1}</sub> = ${w.toFixed(4)}`).join(', ')}
          </div>
        </div>
        <div class="glass-card" style="padding: 1rem;">
          <div style="font-size:0.85rem; color:var(--text-muted);">Current Bias (b)</div>
          <div style="font-family:var(--font-code); font-weight:700; font-size:1.1rem; color:var(--secondary);">
            b = ${prevState.bias.toFixed(4)}
          </div>
        </div>
        <div class="glass-card" style="padding: 1rem;">
          <div style="font-size:0.85rem; color:var(--text-muted);">Learning Rate (&alpha;)</div>
          <div style="font-family:var(--font-code); font-weight:700; font-size:1.1rem; color:var(--accent);">
            &alpha; = ${lr}
          </div>
        </div>
      </div>

      <!-- Prediction & Residual Sample Decomposition (First 3 samples preview) -->
      <h4 style="margin-top:1.5rem;">1. Sample Residuals Calculation (First 3 of ${m} samples)</h4>
      <div class="table-container" style="margin-bottom: 1.5rem;">
        <table class="custom-table">
          <thead>
            <tr>
              <th>Sample i</th>
              <th>Inputs (x)</th>
              <th>Actual y</th>
              <th>Predicted &ycirc; = &sum;(w<sub>j</sub>x<sub>j</sub>) + b</th>
              <th>Residual e = &ycirc; - y</th>
            </tr>
          </thead>
          <tbody>
    `;

    const sampleLimit = Math.min(3, m);
    for (let i = 0; i < sampleLimit; i++) {
      const xRow = X[i];
      const actualY = y[i];
      const predY = currState.predictions[i];
      const residual = currState.residuals[i];

      const predExpr = xRow.map((xj, j) => `(${prevState.weights[j].toFixed(3)} &times; ${xj.toFixed(2)})`).join(' + ') + ` + ${prevState.bias.toFixed(3)}`;

      html += `
        <tr>
          <td>#${i + 1}</td>
          <td>[${xRow.map(v => v.toFixed(2)).join(', ')}]</td>
          <td>${actualY.toFixed(3)}</td>
          <td>${predExpr} = <strong>${predY.toFixed(3)}</strong></td>
          <td style="color:${residual >= 0 ? 'var(--danger)' : 'var(--success)'}; font-weight:700;">
            ${residual >= 0 ? '+' : ''}${residual.toFixed(3)}
          </td>
        </tr>
      `;
    }

    if (m > 3) {
      html += `<tr><td colspan="5" style="text-align:center; color:var(--text-muted); font-style:italic;">... plus ${m - 3} more samples summed in gradient computation ...</td></tr>`;
    }

    html += `
          </tbody>
        </table>
      </div>

      <!-- Gradient Computation & Weight Update Rules -->
      <h4>2. Partial Derivatives & Parameter Updates</h4>
      <div class="grid-2" style="gap:1.25rem; margin-top:1rem;">
    `;

    // Render cards for each weight update
    for (let j = 0; j < numFeatures; j++) {
      const gradW = currState.gradients.dw[j];
      const oldW = prevState.weights[j];
      const newW = currState.weights[j];

      html += `
        <div class="glass-card" style="padding:1.25rem; border-left:4px solid var(--primary);">
          <h5 style="color:var(--primary); font-family:var(--font-code);">Weight w<sub>${j + 1}</sub> Update (${dataset.featureNames[j] || `x${j+1}`})</h5>
          <div style="font-size:0.9rem; font-family:var(--font-code); margin-top:0.5rem; line-height:1.7;">
            <div><strong>Gradient:</strong> &part;J / &part;w<sub>${j + 1}</sub> = (1/${m}) &sum; (e<sup>(i)</sup> &times; x<sub>${j + 1}</sub><sup>(i)</sup>) = <span style="color:var(--danger);">${gradW.toFixed(6)}</span></div>
            <div><strong>Update Rule:</strong> w<sub>${j + 1}</sub><sup>(new)</sup> = w<sub>${j + 1}</sub> - &alpha; &times; (&part;J / &part;w<sub>${j + 1}</sub>)</div>
            <div style="margin-top:0.4rem; padding:0.4rem; background:var(--input-bg); border-radius:var(--radius-sm);">
              w<sub>${j + 1}</sub><sup>(new)</sup> = ${oldW.toFixed(4)} - (${lr}) &times; (${gradW.toFixed(6)})
              <br/>
              <strong>Result:</strong> <span style="color:var(--success); font-size:1.05rem;">w<sub>${j + 1}</sub> = ${newW.toFixed(6)}</span>
            </div>
          </div>
        </div>
      `;
    }

    // Bias Card
    const gradB = currState.gradients.db;
    const oldB = prevState.bias;
    const newB = currState.bias;

    html += `
        <div class="glass-card" style="padding:1.25rem; border-left:4px solid var(--secondary);">
          <h5 style="color:var(--secondary); font-family:var(--font-code);">Bias b Update</h5>
          <div style="font-size:0.9rem; font-family:var(--font-code); margin-top:0.5rem; line-height:1.7;">
            <div><strong>Gradient:</strong> &part;J / &part;b = (1/${m}) &sum; e<sup>(i)</sup> = <span style="color:var(--danger);">${gradB.toFixed(6)}</span></div>
            <div><strong>Update Rule:</strong> b<sup>(new)</sup> = b - &alpha; &times; (&part;J / &part;b)</div>
            <div style="margin-top:0.4rem; padding:0.4rem; background:var(--input-bg); border-radius:var(--radius-sm);">
              b<sup>(new)</sup> = ${oldB.toFixed(4)} - (${lr}) &times; (${gradB.toFixed(6)})
              <br/>
              <strong>Result:</strong> <span style="color:var(--success); font-size:1.05rem;">b = ${newB.toFixed(6)}</span>
            </div>
          </div>
        </div>
      </div>
    `;

    return html;
  }
}
