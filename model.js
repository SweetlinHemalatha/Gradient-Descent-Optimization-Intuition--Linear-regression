/**
 * Model Module - Multiple Linear Regression & Gradient Descent Optimizer
 */

class LinearRegressionModel {
  constructor(numFeatures) {
    this.numFeatures = numFeatures || 2;
    this.weights = new Array(this.numFeatures).fill(0);
    this.bias = 0;
    
    this.learningRate = 0.05;
    this.maxEpochs = 100;
    this.currentEpoch = 0;
    
    // Optimization History
    this.history = [];
    // Current step details
    this.lastGradients = { dw: new Array(this.numFeatures).fill(0), db: 0 };
    this.lastCost = 0;
  }

  init(numFeatures, initType = 'random', customWeights = null, customBias = 0) {
    this.numFeatures = numFeatures;
    this.weights = new Array(this.numFeatures).fill(0);
    this.bias = 0;
    this.currentEpoch = 0;
    this.history = [];

    if (customWeights && customWeights.length === numFeatures) {
      this.weights = [...customWeights];
      this.bias = customBias;
    } else if (initType === 'random') {
      for (let j = 0; j < this.numFeatures; j++) {
        this.weights[j] = (Math.random() * 2 - 1) * 0.5; // Small random numbers [-0.5, 0.5]
      }
      this.bias = (Math.random() * 2 - 1) * 0.5;
    } else if (initType === 'zeros') {
      this.weights.fill(0);
      this.bias = 0;
    }
  }

  // Hypothesis Function: y_hat = w1*x1 + w2*x2 + ... + b
  predictSample(xRow, weights = this.weights, bias = this.bias) {
    let yHat = bias;
    for (let j = 0; j < xRow.length; j++) {
      yHat += weights[j] * xRow[j];
    }
    return yHat;
  }

  // Predict for entire feature matrix X
  predict(X, weights = this.weights, bias = this.bias) {
    return X.map(row => this.predictSample(row, weights, bias));
  }

  // Cost Function: J(w,b) = (1 / 2m) * sum( (y_hat - y)^2 )
  computeCost(X, y, weights = this.weights, bias = this.bias) {
    const m = X.length;
    if (m === 0) return 0;
    let sumSqErr = 0;
    for (let i = 0; i < m; i++) {
      const yHat = this.predictSample(X[i], weights, bias);
      sumSqErr += Math.pow(yHat - y[i], 2);
    }
    return sumSqErr / (2 * m);
  }

  // Compute Partial Derivatives (Gradients)
  // dJ/dw_j = (1/m) * sum( (y_hat - y) * x_j )
  // dJ/db   = (1/m) * sum( (y_hat - y) )
  computeGradients(X, y, weights = this.weights, bias = this.bias) {
    const m = X.length;
    const dw = new Array(this.numFeatures).fill(0);
    let db = 0;

    const predictions = [];
    const residuals = [];

    for (let i = 0; i < m; i++) {
      const yHat = this.predictSample(X[i], weights, bias);
      const residual = yHat - y[i]; // (y_hat - y)
      
      predictions.push(yHat);
      residuals.push(residual);

      for (let j = 0; j < this.numFeatures; j++) {
        dw[j] += residual * X[i][j];
      }
      db += residual;
    }

    for (let j = 0; j < this.numFeatures; j++) {
      dw[j] /= m;
    }
    db /= m;

    return { dw, db, predictions, residuals };
  }

  // Record history for current state
  recordState(X, y) {
    const cost = this.computeCost(X, y);
    const gradInfo = this.computeGradients(X, y);

    const state = {
      epoch: this.currentEpoch,
      weights: [...this.weights],
      bias: this.bias,
      cost: cost,
      gradients: { dw: [...gradInfo.dw], db: gradInfo.db },
      predictions: gradInfo.predictions,
      residuals: gradInfo.residuals,
      normGrad: Math.sqrt(gradInfo.dw.reduce((acc, g) => acc + g * g, 0) + gradInfo.db * gradInfo.db)
    };

    this.history[this.currentEpoch] = state;
    this.lastCost = cost;
    this.lastGradients = { dw: gradInfo.dw, db: gradInfo.db };

    return state;
  }

  // Perform single Gradient Descent Step
  step(X, y, lr = this.learningRate) {
    this.learningRate = lr;
    
    // Record current state before update if history is empty
    if (this.history.length === 0) {
      this.recordState(X, y);
    }

    const { dw, db } = this.computeGradients(X, y);

    // Update Parameters: w_new = w - alpha * dw
    for (let j = 0; j < this.numFeatures; j++) {
      this.weights[j] -= lr * dw[j];
    }
    this.bias -= lr * db;

    this.currentEpoch++;
    return this.recordState(X, y);
  }
}
