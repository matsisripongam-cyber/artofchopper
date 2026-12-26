/* Art of Chopper helmet designer: graphics.
   Every graphic (uploaded artwork, text, numbers, vintage badges) is drawn into
   its own canvas and projected onto the shell with THREE.DecalGeometry, so it
   wraps the curvature and stays glued to the surface from every angle.
   Placement is stored in shell coordinates (phi around, theta from the crown),
   not screen space, so it survives camera moves and saved designs. */
(function () {
  const AOC = (window.AOC = window.AOC || {});
  let seq = 0;

  AOC.FONTS = { Anton: 'Anton', Rye: 'Rye', Kanit: 'Kanit', Pacifico: 'Pacifico', 'Bebas Neue': 'Bebas Neue' };
  AOC.BADGES = { wings: 'ปีกวินเทจ', star: 'ดาว', bolt: 'สายฟ้า', flag: 'ธงหมากรุก', roundel: 'วงกลมแข่ง', shield: 'โล่' };

  function artCanvas(gf, img) {
    const c = document.createElement('canvas'), g = c.getContext('2d');
    if (gf.kind === 'text') {
      const fs = 220; g.font = `${gf.weight || 400} ${fs}px "${gf.font}", sans-serif`;
      const tw = Math.ceil(g.measureText(gf.text || ' ').width) + 60;
      c.width = Math.min(4096, Math.max(256, tw)); c.height = 320;
      g.font = `${gf.weight || 400} ${fs}px "${gf.font}", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
      if (gf.outline) { g.lineWidth = 18; g.lineJoin = 'round'; g.strokeStyle = gf.color2; g.strokeText(gf.text, c.width / 2, c.height / 2 + 8); }
      g.fillStyle = gf.color; g.fillText(gf.text, c.width / 2, c.height / 2 + 8);
    } else if (gf.kind === 'number') {
      c.width = c.height = 1024; const r = 470;
      g.fillStyle = gf.color2; g.beginPath(); g.arc(512, 512, r, 0, 7); g.fill();
      g.lineWidth = 34; g.strokeStyle = gf.color; g.beginPath(); g.arc(512, 512, r - 40, 0, 7); g.stroke();
      g.fillStyle = gf.color; g.textAlign = 'center'; g.textBaseline = 'middle';
      const s = String(gf.text || '0').slice(0, 3); g.font = `${s.length > 2 ? 440 : 600}px "${gf.font || 'Anton'}", sans-serif`; g.fillText(s, 512, 540);
    } else if (gf.kind === 'badge') {
      c.width = gf.badge === 'wings' ? 2048 : 1024; c.height = 1024; drawBadge(g, gf, c.width, c.height);
    } else if (gf.kind === 'image' && img) {
      const max = 2048, k = Math.min(1, max / Math.max(img.width, img.height));
      c.width = Math.max(2, Math.round(img.width * k)); c.height = Math.max(2, Math.round(img.height * k));
      g.drawImage(img, 0, 0, c.width, c.height);
      if (gf.cut && AOC.cutBg) { const r = AOC.cutBg(c, { tol: gf.cutTol || 30, holes: !!gf.cutHoles, max }); g.clearRect(0, 0, c.width, c.height); g.drawImage(r.canvas, 0, 0); gf.cutInfo = r.clear ? 'clear' : r.removed < 0.02 ? 'none' : r.removed > 0.97 ? 'all' : ''; }
      if (gf.tint) { g.globalCompositeOperation = 'source-in'; g.fillStyle = gf.color; g.fillRect(0, 0, c.width, c.height); g.globalCompositeOperation = 'source-over'; }
    } else { c.width = c.height = 4; }
    return c;
  }

  function drawBadge(g, gf, W, H) {
    const a = gf.color, b = gf.color2; g.lineJoin = 'round'; g.lineCap = 'round';
    const cx = W / 2, cy = H / 2;
    if (gf.badge === 'star') {
      const star = (R, r) => { g.beginPath(); for (let i = 0; i < 10; i++) { const ang = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? r : R; g.lineTo(cx + Math.cos(ang) * rr, cy + Math.sin(ang) * rr); } g.closePath(); };
      g.fillStyle = b; star(480, 200); g.fill(); g.fillStyle = a; star(400, 165); g.fill();
    } else if (gf.badge === 'bolt') {
      const pts = [[600, 40], [300, 560], [500, 560], [400, 990], [760, 400], [550, 400], [700, 40]];
      g.beginPath(); pts.forEach(([x, y]) => g.lineTo(x, y)); g.closePath(); g.lineWidth = 40; g.strokeStyle = b; g.stroke(); g.fillStyle = a; g.fill();
    } else if (gf.badge === 'flag') {
      const n = 6, s = 120, x0 = cx - (n * s) / 2, y0 = cy - (4 * s) / 2;
      for (let r = 0; r < 4; r++) for (let i = 0; i < n; i++) { const wave = Math.sin((i / n) * Math.PI * 1.4) * 40; g.fillStyle = (i + r) % 2 ? b : a; g.fillRect(x0 + i * s, y0 + r * s + wave, s + 1, s + 1); }
    } else if (gf.badge === 'roundel') {
      g.fillStyle = a; g.beginPath(); g.arc(cx, cy, 490, 0, 7); g.fill();
      g.fillStyle = b; g.beginPath(); g.arc(cx, cy, 400, 0, 7); g.fill();
      g.fillStyle = a; g.beginPath(); g.arc(cx, cy, 230, 0, 7); g.fill();
    } else if (gf.badge === 'shield') {
      const sh = s => { g.beginPath(); g.moveTo(cx, cy - 470 * s); g.lineTo(cx + 400 * s, cy - 350 * s); g.lineTo(cx + 360 * s, cy + 120 * s); g.quadraticCurveTo(cx + 250 * s, cy + 380 * s, cx, cy + 480 * s); g.quadraticCurveTo(cx - 250 * s, cy + 380 * s, cx - 360 * s, cy + 120 * s); g.lineTo(cx - 400 * s, cy - 350 * s); g.closePath(); };
      g.fillStyle = b; sh(1); g.fill(); g.fillStyle = a; sh(0.86); g.fill();
    } else { // wings: a centre disc flanked by layered feathers
      for (const side of [-1, 1]) for (let k = 0; k < 5; k++) {
        const y = cy - 230 + k * 105, len = 820 - k * 120;
        g.beginPath(); g.moveTo(cx + side * 150, y); g.quadraticCurveTo(cx + side * (150 + len * 0.6), y - 70, cx + side * (150 + len), y - 20 + k * 10);
        g.quadraticCurveTo(cx + side * (150 + len * 0.55), y + 70, cx + side * 150, y + 84); g.closePath();
        g.fillStyle = a; g.fill(); g.lineWidth = 14; g.strokeStyle = b; g.stroke();
      }
      g.fillStyle = b; g.beginPath(); g.arc(cx, cy, 230, 0, 7); g.fill();
      g.fillStyle = a; g.beginPath(); g.arc(cx, cy, 190, 0, 7); g.fill();
      g.fillStyle = b; g.beginPath(); g.arc(cx, cy, 70, 0, 7); g.fill();
    }
  }

  AOC.createGraphics = function (scene, helmet, renderer) {
    const list = [], imgs = new Map(), meshes = new Map();
    let finish = {};
    const helper = new THREE.Object3D();

    const matFor = tex => new THREE.MeshPhysicalMaterial({
      map: tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, alphaTest: 0.02, ...finish,
    });

    function place(gf) {
      helmet.group.updateMatrixWorld(true);
      const local = helmet.P(gf.phi, gf.th), n = helmet.normalAt(gf.phi, gf.th);
      const p = local.clone().applyMatrix4(helmet.group.matrixWorld);
      const nw = n.clone().transformDirection(helmet.group.matrixWorld);
      helper.position.copy(p);
      helper.up.set(0, 1, 0); if (Math.abs(nw.y) > 0.92) helper.up.set(0, 0, -1);
      helper.lookAt(p.clone().add(nw)); helper.rotateZ((-gf.rot * Math.PI) / 180);
      if (gf.flip) helper.rotateY(Math.PI);
      const w = gf.size, h = gf.size / gf.aspect;
      return new THREE.DecalGeometry(helmet.shell, p, helper.rotation.clone(), new THREE.Vector3(w, h, helmet.decalDepth || 0.5));
    }

    function rebuildGeo(gf) { const m = meshes.get(gf.id); if (!m) return; m.geometry.dispose(); m.geometry = place(gf); }
    function rebuildArt(gf) {
      const m = meshes.get(gf.id); if (!m) return;
      const c = artCanvas(gf, imgs.get(gf.id)); gf.aspect = c.width / c.height;
      const tex = new THREE.CanvasTexture(c); tex.encoding = THREE.sRGBEncoding; tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
      if (m.material.map) m.material.map.dispose(); m.material.map = tex; m.material.needsUpdate = true;
    }

    const api = {
      list,
      meshes: () => [...meshes.values()],
      byMesh: m => list.find(g => meshes.get(g.id) === m),
      async add(spec) {
        const gf = { id: 'g' + ++seq, kind: 'text', text: 'ART OF CHOPPER', font: 'Anton', color: '#efe9df', color2: '#ad0b16', outline: false, tint: false, badge: 'wings', phi: Math.PI / 2, th: Math.PI * 0.42, size: 0.6, rot: 0, aspect: 1, flip: false, visible: true, ...(helmet.defaultPlace ? helmet.defaultPlace() : {}), ...spec };
        if (gf.kind === 'image' && gf.src) imgs.set(gf.id, await loadImg(gf.src));
        if (gf.font) try { await document.fonts.load(`220px "${gf.font}"`, gf.text || 'A0'); } catch (_) {}
        const m = new THREE.Mesh(new THREE.BufferGeometry(), matFor(null)); m.renderOrder = 2 + list.length; m.castShadow = false;
        meshes.set(gf.id, m); scene.add(m); list.push(gf);
        rebuildArt(gf); rebuildGeo(gf); return gf;
      },
      async update(gf, changed) {
        if (changed.some(k => ['text', 'font', 'color', 'color2', 'outline', 'tint', 'badge', 'weight', 'cut', 'cutTol', 'cutHoles'].includes(k))) {
          if (gf.font) try { await document.fonts.load(`220px "${gf.font}"`, gf.text || 'A0'); } catch (_) {}
          const before = gf.aspect; rebuildArt(gf); if (gf.aspect !== before) rebuildGeo(gf);
        }
        if (changed.some(k => ['phi', 'th', 'size', 'rot', 'flip'].includes(k))) rebuildGeo(gf);
        if (changed.includes('visible')) meshes.get(gf.id).visible = gf.visible;
      },
      remove(gf) { const m = meshes.get(gf.id); scene.remove(m); m.geometry.dispose(); m.material.map && m.material.map.dispose(); m.material.dispose(); meshes.delete(gf.id); imgs.delete(gf.id); list.splice(list.indexOf(gf), 1); },
      async duplicate(gf) { const { id, ...rest } = gf; return api.add({ ...rest, ...(helmet.dupShift ? helmet.dupShift(gf) : { phi: gf.phi + 0.25 }) }); },
      clear() { [...list].forEach(api.remove); },
      setFinish(f) { finish = f; meshes.forEach(m => { Object.assign(m.material, f); m.material.needsUpdate = true; }); },
      toJSON() { return list.map(({ id, aspect, cutInfo, ...g }) => g); },
    };
    return api;
  };

  function loadImg(src) { return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; }); }
})();
