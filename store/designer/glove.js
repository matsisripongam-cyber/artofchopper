/* Art of Chopper studio: the leather glove pair.
   The glove is modelled in Blender (media/glove-v4.glb, one left glove, no artwork, leather
   colour and creases baked into glove-v4-color.jpg / glove-v4-normal.jpg)
   and mirrored here into a pair, backs of the hands facing the camera.
   createGlove() returns the same placement interface as the helmet, so the
   graphics system works unchanged: phi runs left to right across the pair,
   theta from the fingertips down to the cuff, and every point is found by
   casting a ray onto the glove from the front. */
(function () {
  const AOC = (window.AOC = window.AOC || {});
  const lin = hex => new THREE.Color(hex).convertSRGBToLinear();
  // one leather colour only: deerskin yellow, painted into the baked map
  AOC.GLOVE_SIZES = { M: 0.95, L: 1, XL: 1.05 };

  AOC.loadGlove = url => new Promise((res, rej) => {
    if (!THREE.GLTFLoader) return rej(new Error('no loader'));
    const tex = (name, srgb) => new Promise((ok, no) => new THREE.TextureLoader().load(url.replace(/\.glb.*$/, `-${name}.jpg`), t => { t.flipY = false; t.anisotropy = 4; if (srgb) t.encoding = THREE.sRGBEncoding; ok(t); }, undefined, no));
    const model = new Promise((ok, no) => new THREE.GLTFLoader().load(url, g => { const m = {}; g.scene.traverse(o => { if (o.isMesh) m[/bind/i.test(o.name) ? 'trim' : /stitch/i.test(o.name) ? 'thread' : 'main'] = o.geometry; }); m.main ? ok(m) : no(new Error('empty')); }, undefined, no));
    Promise.all([model, tex('color', true), tex('normal')]).then(([m, map, normalMap]) => res({ ...m, map, normalMap }), rej);
  });

  AOC.createGlove = function (src) {
    const K = 7, GAP = 0.16;                                   // metres to scene units, space between the two gloves
    const { main, trim, thread } = src;
    main.computeBoundingBox(); const b0 = main.boundingBox.clone().applyMatrix4(new THREE.Matrix4().makeScale(K, K, K));
    const cx = (b0.min.x + b0.max.x) / 2, cy = (b0.min.y + b0.max.y) / 2, cz = (b0.min.z + b0.max.z) / 2;
    const w = b0.max.x - b0.min.x, off = w / 2 + GAP / 2;
    // left glove as modelled, right glove mirrored; both merged so a decal can land on either hand
    function pair(src) {
      const one = src.clone(); one.scale(K, K, K); one.translate(-cx, -cy, -cz);
      const L = one.clone(); L.translate(-off, 0, 0);
      const R = one.clone(); R.scale(-1, 1, 1); R.translate(off, 0, 0);
      const flip = g => { if (g.index) { const a = g.index.array; for (let i = 0; i < a.length; i += 3) { const t = a[i + 1]; a[i + 1] = a[i + 2]; a[i + 2] = t; } } };
      flip(R);
      const geo = new THREE.BufferGeometry(), pos = [], nor = [], uv = [], idx = []; let base = 0;
      for (const g of [L, R]) {
        const p = g.attributes.position.array, n = g.attributes.normal.array, ix = g.index ? g.index.array : null, start = idx.length;
        if (g.attributes.uv) uv.push(...g.attributes.uv.array);
        for (let i = 0; i < p.length; i++) { pos.push(p[i]); nor.push(n[i]); }
        if (ix) for (let i = 0; i < ix.length; i++) idx.push(ix[i] + base); else for (let i = 0; i < p.length / 3; i++) idx.push(i + base);
        base += p.length / 3; geo.addGroup(start, idx.length - start, g === L ? 0 : 1); // each hand has its own material
      }
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
      if (uv.length) geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      geo.setIndex(idx); geo.computeBoundingBox(); return geo;
    }
    const geo = pair(main);
    const bb = geo.boundingBox, HW = bb.max.x, YT = bb.max.y, YB = bb.min.y, ZF = bb.max.z, H = YT - YB;

    // creases, grain and stitch lines come from the baked maps; the right glove reuses them mirrored
    const leather = mirror => {
      const m = new THREE.MeshPhysicalMaterial({ map: src.map, normalMap: src.normalMap, normalMapType: THREE.ObjectSpaceNormalMap, color: new THREE.Color(0.66, 0.44, 0.3), roughness: 0.6, metalness: 0, clearcoat: 0.08, clearcoatRoughness: 0.6, envMapIntensity: 0.4, side: THREE.DoubleSide });
      if (mirror) { m.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_maps>', THREE.ShaderChunk.normal_fragment_maps.replace('normalMatrix * normal', 'normalMatrix * (normal * vec3(-1.0, 1.0, 1.0))')); }; m.customProgramCacheKey = () => 'glove-mirror'; }
      return m;
    };
    const shell = new THREE.Mesh(geo, [leather(false), leather(true)]); shell.castShadow = true; shell.receiveShadow = true;
    const group = new THREE.Group(); group.add(shell);
    const part = (g, color) => { const m = new THREE.MeshStandardMaterial({ color: lin(color), roughness: 0.85, side: THREE.DoubleSide }); const t = new THREE.Mesh(pair(g), [m, m]); t.castShadow = true; group.add(t); };
    if (trim) part(trim, '#1c1410');
    if (thread) part(thread, '#b98a2c');

    const TH = Math.PI * 0.72, ray = new THREE.Raycaster(), cache = { key: '', p: null, n: null };
    function hit(phi, th) {
      const key = phi.toFixed(5) + ',' + th.toFixed(5); if (cache.key === key) return cache;
      const u = Math.max(-1, Math.min(1, (phi - Math.PI / 2) / Math.PI)), t = Math.max(0, Math.min(1, th / TH));
      const x = u * HW, y = YT - t * H;
      group.updateMatrixWorld(true);
      const o = group.localToWorld(new THREE.Vector3(x, y, ZF + 2)), d = group.localToWorld(new THREE.Vector3(x, y, ZF + 1)).sub(o).normalize();
      ray.set(o, d); const h = ray.intersectObject(shell, false)[0];
      cache.key = key;
      if (h) { cache.p = group.worldToLocal(h.point.clone()); cache.n = h.face.normal.clone().normalize(); if (cache.n.z < 0) cache.n.negate(); }
      else { cache.p = new THREE.Vector3(x, y, ZF * 0.55); cache.n = new THREE.Vector3(0, 0, 1); }
      return cache;
    }
    const centre = side => ({ phi: Math.PI / 2 + (side * off / HW) * Math.PI, th: TH * 0.47 }); // middle of the back of a hand

    return {
      group, shell, floor: YB, decalDepth: 0.12,
      P: (phi, th) => hit(phi, th).p.clone(),
      normalAt: (phi, th) => hit(phi, th).n.clone(),
      inv: v => ({ phi: Math.PI / 2 + (v.x / HW) * Math.PI, th: Math.max(0.001, ((YT - v.y) / H) * TH) }),
      defaultPlace: () => ({ ...centre(-1), size: 0.5 }),
      dupShift: gf => { const left = gf.phi < Math.PI / 2; const c = centre(left ? 1 : -1); return { phi: gf.phi + (c.phi - centre(left ? -1 : 1).phi), th: gf.th }; },
      setSize: k => { group.scale.setScalar(k); cache.key = ''; },
      hands: { left: centre(-1), right: centre(1) },
    };
  };
})();
