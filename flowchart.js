/**
 * Flowchart & Pseudocode Module - Updates Section 8 execution node highlighting & pseudocode line tracking
 */

class FlowchartController {
  constructor() {
    this.nodes = [
      { id: 'node-start', text: 'Start / Initialize (w, b)', line: 1 },
      { id: 'node-predict', text: 'Compute Predictions ŷ = Xw + b', line: 4 },
      { id: 'node-error', text: 'Compute Residuals e = ŷ - y', line: 5 },
      { id: 'node-cost', text: 'Compute Cost J(w,b) = MSE', line: 6 },
      { id: 'node-gradient', text: 'Compute Partial Gradients ∂J/∂w, ∂J/∂b', line: 7 },
      { id: 'node-update', text: 'Update Weights w := w - α(∂J/∂w)', line: 8 },
      { id: 'node-bias', text: 'Update Bias b := b - α(∂J/∂b)', line: 9 },
      { id: 'node-check', text: 'Check Epoch / Convergence', line: 10 }
    ];

    this.currentStep = 0;
  }

  highlightStep(stepIndex) {
    this.currentStep = stepIndex % this.nodes.length;
    const activeNode = this.nodes[this.currentStep];

    // Highlight Flowchart Nodes
    this.nodes.forEach((node) => {
      const el = document.getElementById(node.id);
      if (el) {
        if (node.id === activeNode.id) {
          el.classList.add('active-node');
        } else {
          el.classList.remove('active-node');
        }
      }
    });

    // Highlight Pseudocode Line
    const lines = document.querySelectorAll('.code-line');
    lines.forEach((lineEl) => {
      const lineNum = parseInt(lineEl.getAttribute('data-line'));
      if (lineNum === activeNode.line) {
        lineEl.classList.add('active-line');
      } else {
        lineEl.classList.remove('active-line');
      }
    });

    // Update progress bar if element exists
    const progressBar = document.getElementById('gd-progress-bar');
    if (progressBar) {
      const pct = ((this.currentStep + 1) / this.nodes.length) * 100;
      progressBar.style.width = `${pct}%`;
    }
  }
}
