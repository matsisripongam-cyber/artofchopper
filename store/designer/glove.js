/* Art of Chopper studio: the leather glove pair.
   The glove is modelled in Blender (media/glove.glb, one left glove, no artwork)
   and mirrored here into a pair, backs of the hands facing the camera.
   createGlove() returns the same placement interface as the helmet, so the
   graphics system works unchanged: phi runs left to right across the pair,
   theta from the fingertips down to the cuff, and every point is found by
   casting a ray onto the glove from the front. */
(function () {
  const AOC = (window.AOC = window.AOC || {});
  const lin = hex => new THREE.Color(hex).convertSRGBToLinear();
  AOC.GLOVE_COLOR = '#c7880a';            // the one leather colour we stock: deerskin yellow
  AOC.GLOVE_SIZES = { M: 0.95, L: 1, XL: 1.05 };

  AOC.loadGlove = url => new Promise((res, rej) => {
    if (!THREE.GLTFLoader) return rej(new Error('no loader'));
    new THREE.GLTFLoader().load(url, g => { const m = {}; g.scene.traverse(o => { if (o.isMesh) m[/bind/i.test(o.name) ? 'trim' : 'main'] = o.geometry; }); m.main ? res(m) : rej(new Error('empty')); }, undefined, rej);
  });

  function leatherBump() { // fine pebbled grain, tiled across the planar uv below
    const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d');
    g.fillStyle = '#808080'; g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 5200; i++) { const x = Math.random() * 512, y = Math.random() * 512, r = 1.5 + Math.random() * 3.2, v = 110 + Math.random() * 60;
      g.fillStyle = `rgb(${v},${v},${v})`; g.beginPath(); g.ellipse(x, y, r, r * (0.7 + Math.random() * 0.6), Math.random() * 3, 0, 7); g.fill(); }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(9, 9); return t;
  }

  AOC.createGlove = function (src) {
    const K = 7, GAP = 0.16;                                   // metres to scene units, space between the two gloves
    const main = src.main || src, trim = src.trim || null;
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
      const geo = new THREE.BufferGeometry(), pos = [], nor = [], idx = []; let base = 0;
      for (const g of [L, R]) {
        const p = g.attributes.position.array, n = g.attributes.normal.array, ix = g.index ? g.index.array : null;
        for (let i = 0; i < p.length; i++) { pos.push(p[i]); nor.push(n[i]); }
        if (ix) for (let i = 0; i < ix.length; i++) idx.push(ix[i] + base); else for (let i = 0; i < p.length / 3; i++) idx.push(i + base);
        base += p.length / 3;
      }
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
      geo.setIndex(idx); geo.computeBoundingBox(); return geo;
    }
    const geo = pair(main), pos = geo.attributes.position.array;
    const bb = geo.boundingBox, HW = bb.max.x, YT = bb.max.y, YB = bb.min.y, ZF = bb.max.z, H = YT - YB;
    const uv = []; for (let i = 0; i < pos.length; i += 3) uv.push((pos[i] - bb.min.x) / (2 * HW), (pos[i + 1] - YB) / H);
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));

    const mat = new THREE.MeshPhysicalMaterial({ color: lin(AOC.GLOVE_COLOR), roughness: 0.6, metalness: 0, clearcoat: 0.1, clearcoatRoughness: 0.6, bumpMap: leatherBump(), bumpScale: 0.004, envMapIntensity: 0.45 });
    const shell = new THREE.Mesh(geo, mat); shell.castShadow = true; shell.receiveShadow = true;
    const group = new THREE.Group(); group.add(shell);
    if (trim) { const t = new THREE.Mesh(pair(trim), new THREE.MeshStandardMaterial({ color: lin('#1c1410'), roughness: 0.85 })); t.castShadow = true; group.add(t); }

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
      group, shell, floor: YB, decalDepth: 0.16,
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
