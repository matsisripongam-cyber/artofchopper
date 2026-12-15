/* Art of Chopper helmet designer: the helmet model.
   A classic 3/4 open-face shell built procedurally. Every part owns a material
   that the configurator recolours in place, so a colour change never rebuilds
   geometry. createHelmet() returns the same interface a loaded GLB would need
   (group, shell mesh, surface param + inverse), so the procedural shell can be
   swapped for a professional model later. */
(function () {
  const AOC = (window.AOC = window.AOC || {});
  const P2 = Math.PI * 2, sp = (b, e) => Math.sign(b) * Math.pow(Math.abs(b), e);
  const clamp01 = x => Math.max(0, Math.min(1, x));
  const sm = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  const lin = hex => new THREE.Color(hex).convertSRGBToLinear();

  /* Shell: the same classic 3/4 open face as the home-page viewer (Bell 500
     proportions). A superellipsoid dome, brow at about a third of the height, and a
     face opening that is a rounded rectangle seen from the front, running to the hem. */
  const RX = 0.95, RY = 1.06, RZ = 1.1, E1 = 0.9, E2 = 0.94, OW = 0.66 * RX, OY = 0.5, OR = 0.22;
  const thMax = phi => Math.PI * (0.765 + 0.01 * Math.sin(phi));
  const THREF = Math.PI * 0.78;
  const warp = v => { if (v.z < 0) v.z *= 1.02; return v; };
  const raw = (phi, th) => new THREE.Vector3(-RX * sp(Math.cos(phi), E2) * sp(Math.sin(th), E1), RY * sp(Math.cos(th), E1), RZ * sp(Math.sin(phi), E2) * sp(Math.sin(th), E1));
  const inOpen = v => { if (v.z <= 0.05) return false; const ax = Math.abs(v.x); if (ax > OW || v.y > OY) return false;
    if (ax > OW - OR && v.y > OY - OR) { const dx = ax - (OW - OR), dy = v.y - (OY - OR); return dx * dx + dy * dy < OR * OR; } return true; };
  const openCut = (phi, th) => inOpen(raw(phi, th));

  /* phi runs around the head (front = PI/2, +z), theta from the crown.
     uv: u = phi / 2PI, v = 1 - theta / THREF (the paint canvas uses the same layout). */
  function P(phi, th, r = 1) { return warp(raw(phi, th).multiplyScalar(r)); }
  /* inverse of P for a point on (or near) the outer shell, in helmet space */
  function inv(v) {
    const x = -v.x / RX, y = v.y / RY, z = (v.z < 0 ? v.z / 1.02 : v.z) / RZ;
    const cx = sp(x, 1 / E2), cz = sp(z, 1 / E2);
    let phi = Math.atan2(cz, cx); if (phi < 0) phi += P2;
    const rh = Math.pow(Math.pow(Math.abs(x), 2 / E2) + Math.pow(Math.abs(z), 2 / E2), E2 / 2);
    return { phi, th: Math.atan2(sp(rh, 1 / E1), sp(y, 1 / E1)) };
  }
  function normalAt(phi, th) {
    const e = 1e-3, a = P(phi + e, th).sub(P(phi - e, th)), b = P(phi, th + e).sub(P(phi, th - e));
    const n = new THREE.Vector3().crossVectors(b, a).normalize();
    if (n.dot(P(phi, th)) < 0) n.negate();
    return n;
  }

  function shellGeo({ nu = 240, nv = 140, r = 1, cut = openCut, pw = null }) {
    const pos = [], uv = [], idx = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const u = i / nu, phi = u * P2, th = (j / nv) * thMax(phi);
      let v = P(phi, th, r); if (pw) v = pw(v);
      pos.push(v.x, v.y, v.z); uv.push(u, 1 - th / THREF);
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1;
      const phi = ((i + 0.5) / nu) * P2, th = ((j + 0.5) / nv) * thMax(phi);
      if (cut && cut(phi, th)) continue; idx.push(a, c, b, b, c, d);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    const n = g.attributes.normal; for (let j = 0; j <= nv; j++) { const a = j * (nu + 1), b = a + nu, x = (n.getX(a) + n.getX(b)) / 2, y = (n.getY(a) + n.getY(b)) / 2, z = (n.getZ(a) + n.getZ(b)) / 2; n.setXYZ(a, x, y, z); n.setXYZ(b, x, y, z); }
    return g;
  }

  /* trim lines: the face opening traced onto the shell, and the hem round the back */
  function edgeCurves() {
    const surf = (x, y) => { let best = null;
      for (let j = 0; j <= 90; j++) { const th = (j / 90) * thMax(Math.PI / 2); for (let i = 0; i <= 120; i++) { const ph = Math.PI / 2 + (i / 120 - 0.5) * Math.PI * 0.95, v = raw(ph, th), d = (v.x - x) ** 2 + (v.y - y) ** 2; if (v.z > 0 && (!best || d < best[0])) best = [d, ph, th]; } }
      let [, ph, th] = best;
      for (let it = 0; it < 30; it++) { const h = 1e-3, f = (a, b) => { const v = raw(a, b); return (v.x - x) ** 2 + (v.y - y) ** 2; }, f0 = f(ph, th), gx = (f(ph + h, th) - f0) / h, gy = (f(ph, th + h) - f0) / h; ph -= gx * 0.15; th -= gy * 0.15; }
      return P(ph, th); };
    const outline = [], side = (sx, y0, y1) => { for (let k = 0; k <= 10; k++) outline.push([sx * OW, y0 + ((y1 - y0) * k) / 10]); };
    side(-1, -0.95, OY - OR);
    for (let k = 0; k <= 12; k++) { const a = Math.PI - (k / 12) * Math.PI / 2; outline.push([-(OW - OR) + OR * Math.cos(a), OY - OR + OR * Math.sin(a)]); }
    for (let k = 1; k < 10; k++) outline.push([-(OW - OR) + (k / 10) * 2 * (OW - OR), OY]);
    for (let k = 0; k <= 12; k++) { const a = Math.PI / 2 - (k / 12) * Math.PI / 2; outline.push([OW - OR + OR * Math.cos(a), OY - OR + OR * Math.sin(a)]); }
    side(1, OY - OR, -0.95);
    const face = []; outline.forEach(([x, y]) => { const v = surf(x, y); if (Math.abs(v.x - x) < 0.03 && Math.abs(v.y - y) < 0.03) face.push(v.multiplyScalar(0.985)); });
    const hem = []; for (let ph = 0; ph <= P2 + 0.001; ph += 0.02) { const v = raw(ph, thMax(ph)); if (!(v.z > 0 && Math.abs(v.x) < OW)) hem.push(P(ph, thMax(ph), 0.985)); }
    { const k = hem.findIndex((v, i) => i > 0 && v.distanceTo(hem[i - 1]) > 0.2); if (k > 0) hem.push(...hem.splice(0, k)); }
    return { face, hem };
  }

  function noiseTex(n, amp, rep) {
    const c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'), d = g.createImageData(n, n);
    for (let k = 0; k < n * n; k++) { const v = 128 + (Math.random() - 0.5) * amp; d.data.set([v, v, v, 255], k * 4); }
    g.putImageData(d, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep); return t;
  }
  /* fabric weave for the liner: fine crossed threads, used as roughness-free bump */
  function weaveTex() {
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
    g.fillStyle = '#808080'; g.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 128; i += 4) { g.fillStyle = i % 8 ? '#6a6a6a' : '#9a9a9a'; g.fillRect(i, 0, 2, 128); g.fillStyle = i % 8 ? '#9a9a9a' : '#6a6a6a'; g.fillRect(0, i, 128, 2); }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(40, 20); return t;
  }

  /* quilted diamond padding for the crown liner, as on the home-page viewer */
  function quiltTex() {
    const c = document.createElement('canvas'); c.width = c.height = 256; const q = c.getContext('2d');
    const gr = q.createRadialGradient(64, 64, 4, 64, 64, 64); gr.addColorStop(0, '#fff'); gr.addColorStop(1, '#222');
    q.fillStyle = '#5a5a5a'; q.fillRect(0, 0, 256, 256);
    for (let y = -64; y < 256 + 64; y += 64) for (let x = ((y / 64) % 2 ? 32 : 0) - 64; x < 256 + 64; x += 64) { q.save(); q.translate(x + 32, y + 32); q.rotate(Math.PI / 4); q.translate(-32, -32); q.fillStyle = gr; q.globalAlpha = 0.55; q.fillRect(-14, -14, 92, 92); q.restore(); }
    q.strokeStyle = '#000'; q.lineWidth = 5; for (let i = -256; i < 512; i += 64) { q.beginPath(); q.moveTo(i, 0); q.lineTo(i + 256, 256); q.stroke(); q.beginPath(); q.moveTo(i, 256); q.lineTo(i + 256, 0); q.stroke(); }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(12, 6); t.encoding = THREE.sRGBEncoding; return t;
  }

  const HARDWARE = {
    chrome: { color: '#f2f2f2', metalness: 1, roughness: 0.07 },
    gunmetal: { color: '#3a3e44', metalness: 1, roughness: 0.28 },
    brass: { color: '#d2ad62', metalness: 1, roughness: 0.2 },
    black: { color: '#1a1a1a', metalness: 0.7, roughness: 0.35 },
  };

  AOC.createHelmet = function (paintTexture) {
    const mats = {
      shell: new THREE.MeshPhysicalMaterial({ map: paintTexture, roughness: 0.18, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.25 }),
      trim: new THREE.MeshStandardMaterial({ color: lin('#141414'), roughness: 0.72, envMapIntensity: 0.35, bumpMap: noiseTex(128, 110, 8), bumpScale: 0.0015 }),
      pad: (() => { const q = quiltTex(); return new THREE.MeshStandardMaterial({ color: lin('#26272a'), roughness: 0.95, envMapIntensity: 0.12, map: q, bumpMap: q, bumpScale: 0.006, side: THREE.BackSide }); })(),
      foam: new THREE.MeshStandardMaterial({ color: 0x060606, roughness: 0.95, envMapIntensity: 0.08, side: THREE.DoubleSide }),
      strap: new THREE.MeshStandardMaterial({ color: lin('#121212'), roughness: 0.7, envMapIntensity: 0.4, bumpMap: noiseTex(64, 120, 4), bumpScale: 0.002, side: THREE.DoubleSide }),
      metal: new THREE.MeshStandardMaterial({ color: lin(HARDWARE.chrome.color), metalness: 1, roughness: 0.07 }),
    };
    const group = new THREE.Group();

    const shell = new THREE.Mesh(shellGeo({}), mats.shell);
    shell.castShadow = true; shell.name = 'shell'; group.add(shell);

    /* comfort liner: thick foam layer, quilted crown, raised cheek pads closing toward the jaw */
    const padWarp = v => { warp(v); const yy = v.y / RY, sideness = Math.abs(v.x) / RX, front = clamp01(v.z / RZ + 0.4);
      const cheek = sm(0.05, -0.35, yy) * sm(0.45, 0.8, sideness) * sm(0, 0.6, front);
      const crown = sm(-0.1, 0.5, yy) * 0.02 * Math.abs(Math.sin(Math.atan2(v.z, v.x) * 7)) * Math.abs(Math.sin(yy * 9));
      return v.multiplyScalar(1 - 0.025 - crown - 0.11 * cheek); };
    group.add(new THREE.Mesh(shellGeo({ r: 0.9, pw: padWarp }), mats.pad));

    const { face, hem } = edgeCurves();
    const tube = (pts, rad) => { const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), Math.max(60, pts.length * 2), rad, 14), mats.trim); m.castShadow = true; return m; };
    group.add(tube(face, 0.062), tube(hem, 0.058));
    /* foam wall between shell and liner, so the opening shows real thickness */
    const wall = pts => { const pos = [], idx = [];
      pts.forEach(v => { const inn = padWarp(v.clone().divideScalar(0.985).multiplyScalar(0.9)); pos.push(v.x, v.y, v.z, inn.x, inn.y, inn.z); });
      for (let i = 0; i < pts.length - 1; i++) { const a = 2 * i, b = 2 * (i + 1); idx.push(a, a + 1, b, b, a + 1, b + 1); }
      const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); gg.setIndex(idx); gg.computeVertexNormals(); group.add(new THREE.Mesh(gg, mats.foam)); };
    wall(face); wall(hem);

    const snap = (phi, th, size) => {
      const p = P(phi, th), n = normalAt(phi, th), g = new THREE.Group();
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(size, size * 1.15, size * 0.6, 28), mats.metal);
      cap.geometry.rotateX(Math.PI / 2); cap.position.z = size * 0.25;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(size * 1.25, size * 0.28, 10, 32), mats.metal); ring.position.z = size * 0.05;
      g.add(cap, ring); g.position.copy(p); g.lookAt(p.clone().add(n)); return g;
    };
    group.add(...[[-0.62, 0.27], [0, 0.235], [0.62, 0.27]].map(([d, t]) => snap(Math.PI / 2 + d, Math.PI * t, 0.03)));
    const sideSnaps = new THREE.Group();
    [0, Math.PI].forEach(ph => sideSnaps.add(snap(ph, Math.PI * 0.6, 0.032)));
    group.add(sideSnaps);

    /* rear goggle-strap tab with a snap, as on the reference */
    const rearTab = new THREE.Group();
    { const ph = Math.PI * 1.5, t0 = thMax(ph), pb = P(ph, t0);
      const tab = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.2, 0.025), mats.strap); tab.position.copy(pb).add(new THREE.Vector3(0, 0.06, -0.035)); rearTab.add(tab);
      rearTab.add(snap(ph, t0 - 0.06, 0.03)); }
    group.add(rearTab);

    /* flat webbing chin straps hanging from inside the cheeks, D-rings on the left */
    const straps = new THREE.Group();
    [-1, 1].forEach(sx => {
      const pc = Math.PI / 2 + sx * 1.2, a0 = P(pc, thMax(pc), 0.9);
      const len = sx < 0 ? 0.62 : 0.42, end = new THREE.Vector3(a0.x * 0.55, a0.y - len, a0.z + 0.3);
      const curve = new THREE.CatmullRomCurve3([a0.clone().add(new THREE.Vector3(0, 0.12, 0)), a0, new THREE.Vector3(a0.x * 0.9, a0.y - len * 0.45, a0.z + 0.12), end]);
      straps.add(webbing(curve, 0.075, 0.012, mats.strap, new THREE.Vector3(sx, 0, 0)));
      if (sx < 0) {
        const t = curve.getTangent(1);
        [0, 0.03].forEach(k => { const d = dRing(0.065, mats.metal); d.position.copy(end).add(t.clone().multiplyScalar(0.03 + k)); d.lookAt(d.position.clone().add(new THREE.Vector3(sx, 0, 0))); d.rotateZ(Math.PI); straps.add(d); });
      } else {
        const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.012, 24), mats.metal);
        tip.position.copy(curve.getPoint(0.9)).add(new THREE.Vector3(sx * 0.008, 0, 0)); tip.rotation.z = Math.PI / 2; straps.add(tip);
      }
    });
    group.add(straps);
    group.traverse(o => { if (o.isMesh) o.castShadow = true; });

    return {
      group, shell, mats, P, inv, normalAt, thMax, THREF, HARDWARE,
      parts: { sideSnaps, rearTab, straps },
      floor: -0.7, // ground plane in helmet space (as on the home-page viewer)
      setColor(part, hex) { mats[part].color.copy(lin(hex)); },
      setHardware(key) { const h = HARDWARE[key]; mats.metal.color.copy(lin(h.color)); mats.metal.metalness = h.metalness; mats.metal.roughness = h.roughness; },
    };
  };

  function webbing(curve, w, t, mat, outward) {
    const N = 48, pos = [], idx = [];
    for (let i = 0; i <= N; i++) {
      const c = curve.getPoint(i / N), tg = curve.getTangent(i / N), wd = new THREE.Vector3().crossVectors(tg, outward).normalize(), nd = new THREE.Vector3().crossVectors(wd, tg).normalize();
      [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([a, b]) => { const v = c.clone().add(wd.clone().multiplyScalar((a * w) / 2)).add(nd.clone().multiplyScalar((b * t) / 2)); pos.push(v.x, v.y, v.z); });
    }
    for (let i = 0; i < N; i++) for (let k = 0; k < 4; k++) { const a = i * 4 + k, b = i * 4 + ((k + 1) % 4), c = a + 4, d = b + 4; idx.push(a, c, b, b, c, d); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    return new THREE.Mesh(g, mat);
  }
  function dRing(r, mat) {
    const pts = []; for (let k = 0; k <= 24; k++) { const a = -Math.PI / 2 + (k / 24) * Math.PI; pts.push(new THREE.Vector3(Math.cos(a) * r * 0.9, Math.sin(a) * r, 0)); }
    pts.push(new THREE.Vector3(0, r, 0), new THREE.Vector3(0, -r, 0));
    return new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true, 'catmullrom', 0.1), 60, r * 0.13, 10, true), mat);
  }
})();
