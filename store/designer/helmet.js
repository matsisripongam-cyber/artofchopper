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

  /* Shell proportions, measured against the reference photos (side, front, back):
     nearly spherical dome, slightly longer front to back, brow at about a third
     of the height, cheeks dropping straight down, rear hem a touch lower. */
  const SHAPE = { rx: 1, ry: 1.02, rz: 1.08, HW: 0.8, BROW: Math.PI * 0.34, HH: Math.PI * 0.62 };
  const thMax = phi => Math.PI * (0.73 + 0.012 * Math.sin(phi));
  const THREF = Math.PI * 0.75;
  const warp = v => { if (v.z < 0) v.z *= 1.02; return v; };
  const openCut = (phi, th) => { const dx = (phi - Math.PI / 2) / SHAPE.HW, dy = (th - (SHAPE.BROW + SHAPE.HH)) / SHAPE.HH; return dx ** 4 + dy ** 4 < 1; };

  /* phi runs around the head (front = PI/2, +z), theta from the crown.
     uv: u = phi / 2PI, v = 1 - theta / THREF (the paint canvas uses the same layout). */
  function P(phi, th, r = 1) {
    const v = new THREE.Vector3(-SHAPE.rx * r * Math.cos(phi) * Math.sin(th), SHAPE.ry * r * Math.cos(th), SHAPE.rz * r * Math.sin(phi) * Math.sin(th));
    return warp(v);
  }
  /* inverse of P for a point on (or near) the outer shell, in helmet space */
  function inv(v) {
    const z = v.z < 0 ? v.z / 1.02 : v.z, x = -v.x / SHAPE.rx, y = v.y / SHAPE.ry, zz = z / SHAPE.rz;
    let phi = Math.atan2(zz, x); if (phi < 0) phi += P2;
    return { phi, th: Math.atan2(Math.hypot(x, zz), y) };
  }
  function normalAt(phi, th) {
    const e = 1e-3, a = P(phi + e, th).sub(P(phi - e, th)), b = P(phi, th + e).sub(P(phi, th - e));
    const n = new THREE.Vector3().crossVectors(b, a).normalize();
    if (n.dot(P(phi, th)) < 0) n.negate();
    return n;
  }

  function shellGeo({ nu = 180, nv = 100, r = 1, cut = openCut, pw = null }) {
    const pos = [], uv = [], idx = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const u = i / nu, phi = u * P2, th = (j / nv) * thMax(phi);
      const v = pw ? pw(P(phi, th, 1)).multiplyScalar(r) : P(phi, th, r);
      pos.push(v.x, v.y, v.z); uv.push(u, 1 - th / THREF);
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1;
      const phi = ((i + 0.5) / nu) * P2, th = ((j + 0.5) / nv) * thMax(phi);
      if (cut(phi, th)) continue; idx.push(a, c, b, b, c, d);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx); g.computeVertexNormals();
    const n = g.attributes.normal; // weld the seam
    for (let j = 0; j <= nv; j++) { const a = j * (nu + 1), b = a + nu, x = (n.getX(a) + n.getX(b)) / 2, y = (n.getY(a) + n.getY(b)) / 2, z = (n.getZ(a) + n.getZ(b)) / 2; n.setXYZ(a, x, y, z); n.setXYZ(b, x, y, z); }
    return g;
  }

  /* a closed lip that gives the shell visible thickness at the opening and hem */
  function edgeCurves() {
    const { HW, BROW, HH } = SHAPE, face = [];
    for (let a = Math.PI; a <= P2 + 1e-3; a += Math.PI / 140) {
      const c = Math.cos(a), s = Math.sin(a), ph = Math.PI / 2 + Math.sign(c) * Math.sqrt(Math.abs(c)) * HW, th = BROW + HH + Math.sign(s) * Math.sqrt(Math.abs(s)) * HH;
      if (th < thMax(ph)) face.push(P(ph, th, 0.985));
    }
    face.unshift(P(Math.PI / 2 - HW * 0.995, thMax(Math.PI / 2 - HW), 0.985));
    face.push(P(Math.PI / 2 + HW * 0.995, thMax(Math.PI / 2 + HW), 0.985));
    const hem = [];
    for (let ph = Math.PI / 2 + HW; ph <= Math.PI / 2 + P2 - HW + 1e-3; ph += 0.025) hem.push(P(ph, thMax(ph), 0.985));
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
      pad: new THREE.MeshStandardMaterial({ color: lin('#26272a'), roughness: 1, envMapIntensity: 0.12, bumpMap: weaveTex(), bumpScale: 0.0012, side: THREE.BackSide }),
      strap: new THREE.MeshStandardMaterial({ color: lin('#121212'), roughness: 0.7, envMapIntensity: 0.4, bumpMap: noiseTex(64, 120, 4), bumpScale: 0.002, side: THREE.DoubleSide }),
      metal: new THREE.MeshStandardMaterial({ color: lin(HARDWARE.chrome.color), metalness: 1, roughness: 0.07 }),
    };
    const group = new THREE.Group();

    const shell = new THREE.Mesh(shellGeo({ nu: 200, nv: 110 }), mats.shell);
    shell.castShadow = true; shell.name = 'shell'; group.add(shell);

    /* padded liner: crown channels and thick cheek pads pressed in from the shell */
    const padWarp = v => {
      const { phi, th: t0 } = inv(v), th = t0 / Math.PI, side = Math.abs(Math.cos(phi));
      const cheek = sm(0.48, 0.6, th) * sm(0.3, 0.7, side);
      const puff = Math.sqrt(Math.abs(Math.sin(phi * 6))) * Math.sqrt(Math.abs(Math.sin((th - 0.08) * Math.PI * 2.6))) * sm(0.04, 0.12, th);
      const cp = 0.75 + 0.25 * Math.sqrt(Math.abs(Math.sin((th - 0.48) * Math.PI * 4)));
      const lip = sm(0.69, 0.735, th);
      return v.multiplyScalar(1 - (0.014 + 0.045 * puff * (1 - cheek) + 0.12 * cheek * cp) * (1 - lip * 0.7));
    };
    group.add(new THREE.Mesh(shellGeo({ nu: 220, nv: 120, r: 0.965, pw: padWarp }), mats.pad));

    const { face, hem } = edgeCurves();
    const tube = (pts, rad) => { const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), Math.max(60, pts.length * 2), rad, 14), mats.trim); m.castShadow = true; return m; };
    group.add(tube(face, 0.048), tube(hem, 0.048));

    const snap = (phi, th, size) => {
      const p = P(phi, th), n = normalAt(phi, th), g = new THREE.Group();
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(size, size * 1.06, size * 0.3, 40), mats.metal);
      cap.geometry.rotateX(Math.PI / 2); cap.position.z = size * 0.1;
      const dome = new THREE.Mesh(new THREE.SphereGeometry(size * 0.62, 24, 12, 0, P2, 0, Math.PI / 2), mats.metal);
      dome.rotation.x = Math.PI / 2; dome.scale.set(1, 0.35, 1); dome.position.z = size * 0.25;
      g.add(cap, dome); g.position.copy(p); g.lookAt(p.clone().add(n)); return g;
    };
    group.add(...[[-0.55, 0.3], [0, 0.255], [0.55, 0.3]].map(([d, t]) => snap(Math.PI / 2 + d, Math.PI * t, 0.034)));
    const sideSnaps = new THREE.Group();
    [-1, 1].forEach(sx => { sideSnaps.add(snap(Math.PI / 2 + sx * 1.12, Math.PI * 0.53, 0.04), snap(Math.PI / 2 + sx * 1.15, Math.PI * 0.625, 0.026)); });
    group.add(sideSnaps);

    /* rear goggle-strap tab with a snap, as on the reference */
    const rearTab = new THREE.Group();
    { const ph = Math.PI * 1.5, t0 = thMax(ph), pts = [];
      for (let k = 0; k <= 12; k++) pts.push(P(ph, t0 - 0.2 + k * 0.016, 1.012));
      const curve = new THREE.CatmullRomCurve3(pts);
      rearTab.add(webbing(curve, 0.1, 0.014, mats.strap, P(ph, t0).normalize()));
      rearTab.add(snap(ph, t0 - 0.13, 0.026)); rearTab.children[1].position.multiplyScalar(1.014); }
    group.add(rearTab);

    /* flat webbing chin straps hanging from inside the cheeks, D-rings on the left */
    const straps = new THREE.Group();
    [-1, 1].forEach(sx => {
      const pc = Math.PI / 2 + sx * (SHAPE.HW + 0.32), a0 = P(pc, thMax(pc), 0.9);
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
      floor: -0.6, // y of the hem in helmet space, for the ground plane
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
