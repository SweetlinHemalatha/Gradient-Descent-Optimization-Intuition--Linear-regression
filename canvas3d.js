/**
 * Canvas 3D Renderer Engine - Custom Vanilla JS 3D Wireframe Cost Surface & Interactive Mouse Rotation
 */

class Canvas3DRenderer {
  constructor(canvasId) {
    this.canvas = document.getElementById(canvasId);
    if (!this.canvas) return;

    // Rotation & Camera Parameters
    this.rotX = 0.5; // Pitch (rad)
    this.rotY = 0.75; // Yaw (rad)
    this.zoom = 1.0;
    this.focalLength = 400;

    this.isDragging = false;
    this.lastMouseX = 0;
    this.lastMouseY = 0;

    // Selected weight indices for 3D surface
    this.featureIdx1 = 0;
    this.featureIdx2 = 1;

    this.initMouseListeners();
  }

  initMouseListeners() {
    if (!this.canvas) return;

    const onStart = (x, y) => {
      this.isDragging = true;
      this.lastMouseX = x;
      this.lastMouseY = y;
    };

    const onMove = (x, y) => {
      if (!this.isDragging) return;
      const dx = x - this.lastMouseX;
      const dy = y - this.lastMouseY;

      this.rotY += dx * 0.008;
      this.rotX += dy * 0.008;

      // Clamp rotX to prevent flipping over upside down
      this.rotX = Math.max(0.1, Math.min(Math.PI / 2 - 0.05, this.rotX));

      this.lastMouseX = x;
      this.lastMouseY = y;
      
      // Trigger redraw if canvas is rendered
      if (this.lastDrawArgs) {
        this.render(...this.lastDrawArgs);
      }
    };

    const onEnd = () => {
      this.isDragging = false;
    };

    this.canvas.addEventListener('mousedown', (e) => onStart(e.clientX, e.clientY));
    window.addEventListener('mousemove', (e) => onMove(e.clientX, e.clientY));
    window.addEventListener('mouseup', onEnd);

    // Touch Support
    this.canvas.addEventListener('touchstart', (e) => {
      if (e.touches.length === 1) onStart(e.touches[0].clientX, e.touches[0].clientY);
    });
    window.addEventListener('touchmove', (e) => {
      if (e.touches.length === 1) onMove(e.touches[0].clientX, e.touches[0].clientY);
    });
    window.addEventListener('touchend', onEnd);
  }

  // 3D Point to 2D Screen Projection Formula
  project3D(x, y, z, centerX, centerY) {
    // 1. Rotate around Y-axis (Yaw)
    const cosY = Math.cos(this.rotY);
    const sinY = Math.sin(this.rotY);
    const x1 = x * cosY + z * sinY;
    const z1 = -x * sinY + z * cosY;

    // 2. Rotate around X-axis (Pitch)
    const cosX = Math.cos(this.rotX);
    const sinX = Math.sin(this.rotX);
    const y2 = y * cosX - z1 * sinX;
    const z2 = y * sinX + z1 * cosX;

    // 3. Perspective Projection
    const distance = 500;
    const scale = (this.focalLength * this.zoom) / (z2 + distance);
    const screenX = centerX + x1 * scale;
    const screenY = centerY - y2 * scale;

    return { x: screenX, y: screenY, z: z2, scale };
  }

  render(activeData, model, featureIdx1 = 0, featureIdx2 = 1) {
    this.lastDrawArgs = [activeData, model, featureIdx1, featureIdx2];
    this.featureIdx1 = featureIdx1;
    this.featureIdx2 = featureIdx2;

    if (!this.canvas) return;
    const ctx = this.canvas.getContext('2d');
    const rect = this.canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;

    if (rect.width > 0 && rect.height > 0) {
      if (this.canvas.width !== rect.width * dpr || this.canvas.height !== rect.height * dpr) {
        this.canvas.width = rect.width * dpr;
        this.canvas.height = rect.height * dpr;
      }
      ctx.resetTransform();
      ctx.scale(dpr, dpr);
    }

    const width = rect.width;
    const height = rect.height;
    const isDark = document.body.classList.contains('dark-theme');

    ctx.clearRect(0, 0, width, height);

    if (!activeData || !model) return;

    const { X, y } = activeData;
    const centerX = width / 2;
    const centerY = height / 2 + 30;

    // Determine weight bounds
    let historyW1 = model.history.map(h => h.weights[featureIdx1]);
    let historyW2 = model.history.map(h => h.weights[featureIdx2]);
    if (historyW1.length === 0) { historyW1 = [-1.5, 1.5]; historyW2 = [-1.5, 1.5]; }

    let minW1 = Math.min(...historyW1) - 0.8;
    let maxW1 = Math.max(...historyW1) + 0.8;
    let minW2 = Math.min(...historyW2) - 0.8;
    let maxW2 = Math.max(...historyW2) + 0.8;

    const gridSize = 18;
    const mesh = [];
    let minCost = Infinity;
    let maxCost = -Infinity;

    // Generate Surface Mesh Data
    for (let r = 0; r <= gridSize; r++) {
      const row = [];
      const w2 = minW2 + (r / gridSize) * (maxW2 - minW2);
      for (let c = 0; c <= gridSize; c++) {
        const w1 = minW1 + (c / gridSize) * (maxW1 - minW1);

        const tempW = [...model.weights];
        tempW[featureIdx1] = w1;
        tempW[featureIdx2] = w2;

        const cost = model.computeCost(X, y, tempW, model.bias);
        if (cost < minCost) minCost = cost;
        if (cost > maxCost) maxCost = cost;

        // Map to 3D Space centered at origin
        const x3d = (c / gridSize - 0.5) * 220;
        const z3d = (r / gridSize - 0.5) * 220;
        
        row.push({ w1, w2, cost, x3d, z3d });
      }
      mesh.push(row);
    }

    // Scale cost for height y3d
    const costRange = maxCost - minCost || 1;
    for (let r = 0; r <= gridSize; r++) {
      for (let c = 0; c <= gridSize; c++) {
        const p = mesh[r][c];
        const normCost = (p.cost - minCost) / costRange;
        p.y3d = normCost * 120; // Surface height scale
        p.proj = this.project3D(p.x3d, p.y3d, p.z3d, centerX, centerY);
      }
    }

    // Draw Surface Polygons (Back-to-front sorting for painter's algorithm)
    const quads = [];
    for (let r = 0; r < gridSize; r++) {
      for (let c = 0; c < gridSize; c++) {
        const p1 = mesh[r][c];
        const p2 = mesh[r][c + 1];
        const p3 = mesh[r + 1][c + 1];
        const p4 = mesh[r + 1][c];

        const avgZ = (p1.proj.z + p2.proj.z + p3.proj.z + p4.proj.z) / 4;
        const avgCost = (p1.cost + p2.cost + p3.cost + p4.cost) / 4;

        quads.push({ p1, p2, p3, p4, avgZ, avgCost });
      }
    }

    quads.sort((a, b) => b.avgZ - a.avgZ); // Sort back to front

    // Render Mesh Quads with Dynamic HSL Gradient Colors
    quads.forEach(q => {
      const normCost = (q.avgCost - minCost) / costRange;
      const hue = (1 - normCost) * 240; // Blue (low cost) to Red (high cost)
      const lightness = isDark ? 45 : 60;
      
      ctx.fillStyle = `hsla(${hue}, 80%, ${lightness}%, 0.7)`;
      ctx.strokeStyle = isDark ? 'rgba(255,255,255,0.15)' : 'rgba(0,0,0,0.1)';
      ctx.lineWidth = 0.8;

      ctx.beginPath();
      ctx.moveTo(q.p1.proj.x, q.p1.proj.y);
      ctx.lineTo(q.p2.proj.x, q.p2.proj.y);
      ctx.lineTo(q.p3.proj.x, q.p3.proj.y);
      ctx.lineTo(q.p4.proj.x, q.p4.proj.y);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    });

    // Draw Optimization Trajectory Path over the Surface
    if (model.history.length > 0) {
      ctx.strokeStyle = '#10b981';
      ctx.lineWidth = 3;
      ctx.beginPath();

      model.history.forEach((h, idx) => {
        const w1Val = h.weights[featureIdx1];
        const w2Val = h.weights[featureIdx2];
        const normCost = (h.cost - minCost) / costRange;

        const x3d = ((w1Val - minW1) / (maxW1 - minW1) - 0.5) * 220;
        const z3d = ((w2Val - minW2) / (maxW2 - minW2) - 0.5) * 220;
        const y3d = normCost * 120 + 2; // Slightly elevated above surface

        const proj = this.project3D(x3d, y3d, z3d, centerX, centerY);

        if (idx === 0) ctx.moveTo(proj.x, proj.y);
        else ctx.lineTo(proj.x, proj.y);
      });
      ctx.stroke();

      // Current Weight Sphere Ball Marker
      const lastH = model.history[model.history.length - 1];
      const normCost = (lastH.cost - minCost) / costRange;
      const curX3d = ((lastH.weights[featureIdx1] - minW1) / (maxW1 - minW1) - 0.5) * 220;
      const curZ3d = ((lastH.weights[featureIdx2] - minW2) / (maxW2 - minW2) - 0.5) * 220;
      const curY3d = normCost * 120 + 4;
      const ballProj = this.project3D(curX3d, curY3d, curZ3d, centerX, centerY);

      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(ballProj.x, ballProj.y, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // 3D Axis Labels & Instructions Overlay
    ctx.fillStyle = isDark ? '#f1f5f9' : '#1e293b';
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('🖱️ Drag mouse / touch to rotate 3D view', 15, 25);
    ctx.font = '11px sans-serif';
    ctx.fillStyle = isDark ? '#94a3b8' : '#64748b';
    ctx.fillText(`X: w${featureIdx1+1} | Z: w${featureIdx2+1} | Y: Cost J(w)`, 15, 42);
  }
}
