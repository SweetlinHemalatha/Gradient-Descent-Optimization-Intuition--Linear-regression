/**
 * Dataset Module - Handles Synthetic Data Generation, Presets, Normalization, & Export
 */

class DatasetGenerator {
  constructor() {
    this.numSamples = 40;
    this.numFeatures = 2;
    this.noiseLevel = 10;
    this.preset = 'house_price';
    this.shouldStandardize = true;
    
    // Dataset storage
    this.X = [];         // Raw feature matrix: [ [x1, x2, ...], ... ]
    this.XNorm = [];     // Normalized feature matrix
    this.y = [];         // Target array
    this.yNorm = [];     // Normalized target array
    
    this.featureNames = ['Feature 1', 'Feature 2'];
    this.targetName = 'Target (y)';
    this.featureMeans = [];
    this.featureStds = [];
    this.yMean = 0;
    this.yStd = 1;
    
    this.trueWeights = [];
    this.trueBias = 0;
    
    this.generate();
  }

  // Presets definition
  getPresets() {
    return {
      house_price: {
        name: 'House Prices',
        targetName: 'Price ($k)',
        numFeatures: 3,
        featureNames: ['Area (sqft)', 'Bedrooms', 'Age (years)'],
        trueWeights: [0.12, 18.5, -2.4], // Real-world scale
        trueBias: 50,
        ranges: [
          [800, 3500], // Area
          [1, 5],      // Bedrooms
          [1, 40]      // Age
        ]
      },
      student_marks: {
        name: 'Student Performance',
        targetName: 'Exam Score',
        numFeatures: 2,
        featureNames: ['Study Hours/wk', 'Attendance (%)'],
        trueWeights: [3.5, 0.45],
        trueBias: 20,
        ranges: [
          [5, 40],   // Study hours
          [50, 100]  // Attendance
        ]
      },
      car_price: {
        name: 'Used Car Value',
        targetName: 'Resale Price ($k)',
        numFeatures: 3,
        featureNames: ['Mileage (k miles)', 'Age (years)', 'Engine Size (L)'],
        trueWeights: [-0.15, -1.8, 4.2],
        trueBias: 35,
        ranges: [
          [10, 150], // Mileage
          [1, 15],   // Age
          [1.0, 4.0] // Engine size
        ]
      },
      custom: {
        name: 'Custom Synthetic',
        targetName: 'Target (y)',
        numFeatures: 2,
        featureNames: ['Feature x₁', 'Feature x₂', 'Feature x₃', 'Feature x₄'],
        trueWeights: [2.5, -1.8, 3.2, -0.9],
        trueBias: 5.0,
        ranges: [
          [1, 10], [1, 10], [1, 10], [1, 10]
        ]
      }
    };
  }

  setParams({ numSamples, numFeatures, noiseLevel, preset, shouldStandardize }) {
    if (numSamples !== undefined) this.numSamples = parseInt(numSamples);
    if (numFeatures !== undefined) this.numFeatures = parseInt(numFeatures);
    if (noiseLevel !== undefined) this.noiseLevel = parseFloat(noiseLevel);
    if (preset !== undefined) this.preset = preset;
    if (shouldStandardize !== undefined) this.shouldStandardize = Boolean(shouldStandardize);
    
    this.generate();
  }

  generate() {
    const presets = this.getPresets();
    const currentPreset = presets[this.preset] || presets.custom;
    
    // Ensure numFeatures matches preset or custom bounds (2 to 4)
    this.numFeatures = Math.max(2, Math.min(4, this.numFeatures));
    
    this.targetName = currentPreset.targetName;
    this.featureNames = [];
    this.trueWeights = [];
    
    for (let j = 0; j < this.numFeatures; j++) {
      this.featureNames.push(currentPreset.featureNames[j] || `Feature x${j + 1}`);
      this.trueWeights.push(currentPreset.trueWeights[j] !== undefined ? currentPreset.trueWeights[j] : (Math.random() * 4 - 2));
    }
    this.trueBias = currentPreset.trueBias !== undefined ? currentPreset.trueBias : 5.0;

    this.X = [];
    this.y = [];

    // Simple Pseudo Random Box-Muller Gaussian Noise
    const gaussianNoise = () => {
      let u = 0, v = 0;
      while (u === 0) u = Math.random();
      while (v === 0) v = Math.random();
      return Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
    };

    // Generate samples
    for (let i = 0; i < this.numSamples; i++) {
      const row = [];
      let yVal = this.trueBias;
      
      for (let j = 0; j < this.numFeatures; j++) {
        const range = (currentPreset.ranges && currentPreset.ranges[j]) ? currentPreset.ranges[j] : [1, 10];
        const val = range[0] + Math.random() * (range[1] - range[0]);
        row.push(val);
        yVal += val * this.trueWeights[j];
      }
      
      // Add noise scaled relative to target magnitude
      const noise = gaussianNoise() * (this.noiseLevel * 0.1 * (Math.abs(yVal) > 0 ? yVal * 0.05 : 1));
      yVal += noise;
      
      this.X.push(row);
      this.y.push(yVal);
    }

    // Calculate Means and Standard Deviations for Standardization
    this.featureMeans = new Array(this.numFeatures).fill(0);
    this.featureStds = new Array(this.numFeatures).fill(0);

    for (let j = 0; j < this.numFeatures; j++) {
      let sum = 0;
      for (let i = 0; i < this.numSamples; i++) sum += this.X[i][j];
      this.featureMeans[j] = sum / this.numSamples;
      
      let variance = 0;
      for (let i = 0; i < this.numSamples; i++) {
        variance += Math.pow(this.X[i][j] - this.featureMeans[j], 2);
      }
      this.featureStds[j] = Math.sqrt(variance / this.numSamples) || 1.0;
    }

    // Target mean & std
    let ySum = 0;
    for (let i = 0; i < this.numSamples; i++) ySum += this.y[i];
    this.yMean = ySum / this.numSamples;
    let yVar = 0;
    for (let i = 0; i < this.numSamples; i++) yVar += Math.pow(this.y[i] - this.yMean, 2);
    this.yStd = Math.sqrt(yVar / this.numSamples) || 1.0;

    // Build Normalized Feature & Target Matrix
    this.XNorm = [];
    this.yNorm = [];

    for (let i = 0; i < this.numSamples; i++) {
      const normRow = [];
      for (let j = 0; j < this.numFeatures; j++) {
        normRow.push((this.X[i][j] - this.featureMeans[j]) / this.featureStds[j]);
      }
      this.XNorm.push(normRow);
      this.yNorm.push((this.y[i] - this.yMean) / this.yStd);
    }
  }

  // Get active matrix for modeling (Normalized if standardized is enabled)
  getActiveData() {
    if (this.shouldStandardize) {
      return { X: this.XNorm, y: this.yNorm };
    }
    return { X: this.X, y: this.y };
  }

  exportCSV() {
    let csvContent = 'data:text/csv;charset=utf-8,';
    
    // Header
    const headers = [...this.featureNames, this.targetName];
    csvContent += headers.join(',') + '\n';
    
    // Rows
    for (let i = 0; i < this.numSamples; i++) {
      const row = [...this.X[i].map(v => v.toFixed(4)), this.y[i].toFixed(4)];
      csvContent += row.join(',') + '\n';
    }
    
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `linear_regression_dataset_${this.preset}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }
}
