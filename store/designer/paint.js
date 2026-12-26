/* Art of Chopper helmet designer: the paint layer.
   Base colour and painted patterns (stripes, bands, pinlines) are drawn into one
   canvas in the shell's uv layout, so they follow the curvature exactly.
   u = angle around the head (front at u = 0.25, back at 0.75),
   y = distance from the crown. Widths are corrected per row by 1/sin(theta),
   so a stripe keeps a constant painted width all the way over the crown. */
(function () {
  const AOC = (window.AOC = window.AOC || {});

  AOC.PATTERNS = {
    center: 'แถบกลางเส้นเดียว',
    twin: 'แถบคู่',
    triple: 'แถบสามเส้นแบบคลาสสิก',
    checker: 'แถบหมากรุกรอบใบ',
    diamond: 'แถบข้าวหลามตัด',
    pinline: 'เส้นพินไลน์รอบขอบ',
  };

  AOC.createPaint = function (renderer, helmetShape) {
    const big = renderer.capabilities.maxTextureSize >= 8192 && Math.min(screen.width, screen.height) > 700;
    const W = big ? 4096 : 2048, H = W / 2;
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const g = cv.getContext('2d');
    const tex = new THREE.CanvasTexture(cv);
    tex.encoding = THREE.sRGBEncoding; tex.wrapS = THREE.RepeatWrapping;
    tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
    const R = 0.95; // mean radius of the shell
    const THREF = Math.PI * AOC.HELMETS.classic.thref, thMaxF = 1; // hem as a fraction of the canvas height

    const rowTh = y => ((y + 0.5) / H) * THREF;
    // half-width in canvas px of a band `w` (world units) at a row
    const halfAt = (y, w) => (W * w) / (2 * Math.PI * R * Math.max(Math.sin(rowTh(y)), 0.035)) / 2;

    function meridian(u, w, color) {
      g.fillStyle = color;
      for (let y = 0; y < H * thMaxF + 4; y++) {
        const hw = Math.min(halfAt(y, w), W * 0.25), x = u * W;
        for (const off of [0, -W, W]) g.fillRect(x - hw + off, y, hw * 2, 1);
      }
    }
    function band(at, size, rows, draw) {
      const th0 = at * 0.765 * Math.PI, y0 = (th0 / THREF) * H;
      const n = Math.max(8, Math.round((2 * Math.PI * R * Math.sin(th0)) / size));
      const cw = W / n, ch = (size / (R * THREF)) * H;
      draw({ y0, n, cw, ch, rows });
    }

    function drawLayer(L) {
      const w = L.width;
      switch (L.type) {
        case 'center': meridian(0.25, w, L.color); meridian(0.75, w, L.color); break;
        case 'twin': meridianOffset(w, -1, L.color, w * 0.8); meridianOffset(w, 1, L.color, w * 0.8); break;
        case 'triple': meridian(0.25, w, L.color); meridian(0.75, w, L.color); meridianOffset(w * 0.28, -1, L.color, w * 0.85); meridianOffset(w * 0.28, 1, L.color, w * 0.85); break;
        case 'checker': band(L.pos, w * 0.9, 2, ({ y0, n, cw, ch, rows }) => { g.fillStyle = L.color2; g.fillRect(0, y0, W, ch * rows); g.fillStyle = L.color; for (let r = 0; r < rows; r++) for (let i = 0; i < n; i++) if ((i + r) % 2 === 0) g.fillRect(i * cw, y0 + r * ch, cw + 0.5, ch + 0.5); }); break;
        case 'diamond': band(L.pos, w * 1.2, 1, ({ y0, n, cw, ch }) => { g.fillStyle = L.color2; g.fillRect(0, y0, W, ch); g.fillStyle = L.color; for (let i = 0; i < n; i++) { g.beginPath(); g.moveTo(i * cw + cw / 2, y0); g.lineTo(i * cw + cw, y0 + ch / 2); g.lineTo(i * cw + cw / 2, y0 + ch); g.lineTo(i * cw, y0 + ch / 2); g.closePath(); g.fill(); } }); break;
        case 'pinline': { const y = (L.pos * 0.765 * Math.PI / THREF) * H, t = Math.max(2, (w * 0.12 / (R * THREF)) * H); g.fillStyle = L.color; g.fillRect(0, y, W, t); g.fillRect(0, y + t * 2.2, W, t * 0.6); break; }
      }
    }
    // a stripe running parallel to the centre line, a fixed distance to one side
    function meridianOffset(w, side, color, gap) {
      gap = gap || w * 1.25; g.fillStyle = color;
      for (let y = 0; y < H * thMaxF + 4; y++) {
        const k = W / (2 * Math.PI * R * Math.max(Math.sin(rowTh(y)), 0.035));
        const hw = Math.min((w * k) / 2, W * 0.12), off = Math.min(gap * k, W * 0.24);
        for (const u of [0.25, 0.75]) { const x = u * W + side * off * (u === 0.25 ? 1 : -1); for (const o of [0, -W, W]) g.fillRect(x - hw + o, y, hw * 2, 1); }
      }
    }

    return {
      texture: tex, canvas: cv,
      render(base, layers) {
        g.fillStyle = base; g.fillRect(0, 0, W, H);
        for (const L of layers) if (L.visible !== false) drawLayer(L);
        tex.needsUpdate = true;
      },
    };
  };
})();
