/* Art of Chopper: the 30 oz steel tumbler (tools/helmet/cup.py), lit by the same studio set as the helmets.
   The painted coat is turned here from the profile in helmet-shape.js; the brushed steel bands and the
   inside come from media/cup-v5.glb. uv: u once round (front = 0, to the right), v from the lower
   edge of the coat to the upper one, so the whole paint canvas lands on the painted part. */
(function () {
  const AOC = (window.AOC = window.AOC || {});
  function coat(H, seg = 176) {
    const p = H.profile, n = p.length / 4, pos = [], nor = [], uv = [], idx = [];
    for (let i = 0; i <= seg; i++) { const a = (i / seg) * Math.PI * 2, s = Math.sin(a), c = Math.cos(a);
      for (let k = 0; k < n; k++) { const r = p[k * 4], y = p[k * 4 + 1], nr = p[k * 4 + 2], ny = p[k * 4 + 3]; pos.push(s * r, y, c * r); nor.push(s * nr, ny, c * nr); uv.push(i / seg, (y - H.y0) / (H.y1 - H.y0)); } }
    for (let i = 0; i < seg; i++) for (let k = 0; k < n - 1; k++) { const a = i * n + k, b = a + n; idx.push(a, b, b + 1, a, b + 1, a + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g;
  }
  // powder coat: fine, soft-edged bumps stored as small normal tilts
  function powder(g, n) { const h = new Float32Array(n * n); for (let i = 0; i < n * n; i++) h[i] = Math.random();
    for (let pass = 0; pass < 2; pass++) { const s = h.slice(); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let t = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) t += s[((y + b + n) % n) * n + ((x + a + n) % n)]; h[y * n + x] = t / 9; } }
    const d = g.createImageData(n, n); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const dx = h[y * n + ((x + 1) % n)] - h[y * n + ((x - 1 + n) % n)], dy = h[((y + 1) % n) * n + x] - h[((y - 1 + n) % n) * n + x]; d.data.set([128 + dx * 900, 128 + dy * 900, 128 + (dx - dy) * 500, 255], (y * n + x) * 4); }
    g.putImageData(d, 0, 0); }
  // brushing marks: long hairlines running round the cup
  function brushed(g, n) { g.fillStyle = '#dcdcdc'; g.fillRect(0, 0, n, n); for (let i = 0; i < 1500; i++) { const y = Math.random() * n, w = n * (0.15 + Math.random() * 0.85), x = Math.random() * n, v = Math.random() < 0.5 ? 255 : 120; g.fillStyle = `rgba(${v},${v},${v},${0.04 + Math.random() * 0.14})`; const t = 0.4 + Math.random() * 1.3; g.fillRect(x, y, w, t); g.fillRect(x - n, y, w, t); } }

  AOC.createCup = function (paintTexture, base = 'media/') {
    const H = AOC.HELMETS.cup, { lin, tile, shaded } = AOC.kit;
    const steel = shaded(new THREE.MeshStandardMaterial({ color: lin('#e2ded6'), metalness: 1, roughness: 0.2, map: tile(512, brushed, 1, true) }));
    { // hairlines round the cup spread every reflection up and down: average the light over a fan of tilts
      const dim = steel.onBeforeCompile; steel.onBeforeCompile = s => { dim(s); s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_maps>', `
        { vec3 up = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz), gn = geometry.normal, tv = up - gn * dot(up, gn); float tl = length(tv), ws = 0.0; tv /= max(tl, 1e-3);
          for (int i = 0; i < 9; i++) { float a = (float(i) - 4.0) / 4.0, w = exp(-2.0 * a * a); radiance += w * getLightProbeIndirectRadiance(geometry.viewDir, normalize(gn + tv * a * 0.5 * smoothstep(0.1, 0.5, tl)), material.specularRoughness, maxMipLevel); ws += w; }
          radiance /= ws; }`); }; steel.customProgramCacheKey = () => 'aoc-brushed'; }
    const mats = { shell: new THREE.MeshPhysicalMaterial({ map: paintTexture }), steel };
    mats.shell.userData.wrap = [3, 1.8]; mats.shell.userData.coat = { map: tile(512, powder, 1), amp: 0.32, rep: 3.4, roughness: 0.36, reflectivity: 0.5 };
    AOC.applyFinish(mats.shell, 'matte');
    const group = new THREE.Group(), body = new THREE.Group(), shell = new THREE.Mesh(coat(H), mats.shell); shell.name = 'shell'; body.add(shell); group.add(body);
    const ready = new Promise((ok, no) => new THREE.GLTFLoader().load(base + H.files + '.glb', g => { const found = []; g.scene.traverse(o => { if (o.isMesh) found.push(o); }); for (const o of found) { o.material = steel; body.add(o); } ok(); }, undefined, no));
    return { group, body, shell, mats, ready, floor: H.floor };
  };
})();
