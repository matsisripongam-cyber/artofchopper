/* Art of Chopper: remove a plain background from a customer's picture, in the browser (nothing is uploaded).
   The backdrop colours are read from the picture's border, then everything of that colour that is
   connected to the border is cleared, with a soft edge so no halo is left around the artwork.
   AOC.cutBg(image, { tol: 1..100, holes: bool }) -> { canvas, removed: 0..1, clear: already transparent } */
(function () {
  const AOC = (window.AOC = window.AOC || {});
  AOC.cutBg = function (img, { tol = 30, holes = false, max = 1600 } = {}) {
    const k = Math.min(1, max / Math.max(img.width, img.height)), W = Math.max(2, Math.round(img.width * k)), H = Math.max(2, Math.round(img.height * k)), N = W * H;
    const canvas = document.createElement('canvas'); canvas.width = W; canvas.height = H;
    const g = canvas.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0, W, H);
    const im = g.getImageData(0, 0, W, H), d = im.data;

    // backdrop colours: the most common ones along the border (two or more covers checkerboards and gradients)
    const edge = []; for (let x = 0; x < W; x++) edge.push(x, (H - 1) * W + x); for (let y = 1; y < H - 1; y++) edge.push(y * W, y * W + W - 1);
    let left = edge.filter(p => d[p * 4 + 3] > 200);
    if (left.length < edge.length * 0.4) return { canvas, removed: 0, clear: true };
    const total = left.length, bg = [], d2 = (p, c) => { const r = d[p * 4] - c[0], q = d[p * 4 + 1] - c[1], b = d[p * 4 + 2] - c[2]; return r * r + q * q + b * b; };
    while (bg.length < 5) {
      const bins = new Map();
      for (const p of left) { const key = ((d[p * 4] >> 4) << 8) | ((d[p * 4 + 1] >> 4) << 4) | (d[p * 4 + 2] >> 4), b = bins.get(key) || [0, 0, 0, 0]; b[0] += d[p * 4]; b[1] += d[p * 4 + 1]; b[2] += d[p * 4 + 2]; b[3]++; bins.set(key, b); }
      let best = null; bins.forEach(b => { if (!best || b[3] > best[3]) best = b; });
      if (!best || (bg.length && left.length < total * 0.1)) break;
      const c = [best[0] / best[3], best[1] / best[3], best[2] / best[3]]; bg.push(c); left = left.filter(p => d2(p, c) > 900);
    }

    const T = 8 + tol * 1.3, dist = new Float32Array(N), near = new Uint8Array(N);
    for (let p = 0; p < N; p++) { if (d[p * 4 + 3] < 20) continue; let m = 1e9; for (let c = 0; c < bg.length; c++) { const v = d2(p, bg[c]); if (v < m) { m = v; near[p] = c; } } dist[p] = Math.sqrt(m); }
    const out = new Uint8Array(N), stack = new Int32Array(N); let n = 0, cleared = 0;
    const fill = () => { while (n) { const p = stack[--n], x = p % W; cleared++;
      if (x > 0 && !out[p - 1] && dist[p - 1] < T) { out[p - 1] = 1; stack[n++] = p - 1; }
      if (x < W - 1 && !out[p + 1] && dist[p + 1] < T) { out[p + 1] = 1; stack[n++] = p + 1; }
      if (p >= W && !out[p - W] && dist[p - W] < T) { out[p - W] = 1; stack[n++] = p - W; }
      if (p < N - W && !out[p + W] && dist[p + W] < T) { out[p + W] = 1; stack[n++] = p + W; } } };
    for (const p of edge) if (!out[p] && dist[p] < T) { out[p] = 1; stack[n++] = p; } fill();
    if (holes) for (let p = 0; p < N; p++) if (!out[p] && dist[p] < T * 0.8) { out[p] = 1; stack[n++] = p; fill(); }

    // soft edge: pixels touching the cleared area are a mix of artwork and backdrop, so unmix them
    const T1 = T + 70;
    for (let p = 0; p < N; p++) {
      if (out[p]) { d[p * 4 + 3] = 0; continue; }
      if (dist[p] >= T1) continue;
      const x = p % W; let touch = false;
      for (let dy = -2; dy <= 2 && !touch; dy++) for (let dx = -2; dx <= 2; dx++) { const q = p + dy * W + dx; if (x + dx >= 0 && x + dx < W && q >= 0 && q < N && out[q]) { touch = true; break; } }
      if (!touch) continue;
      const a = Math.max(0.05, (dist[p] - T * 0.7) / (T1 - T * 0.7)), c = bg[near[p]];
      for (let i = 0; i < 3; i++) d[p * 4 + i] = Math.max(0, Math.min(255, (d[p * 4 + i] - (1 - a) * c[i]) / a));
      d[p * 4 + 3] *= a;
    }
    g.putImageData(im, 0, 0);
    return { canvas, removed: cleared / N, clear: false };
  };
})();
