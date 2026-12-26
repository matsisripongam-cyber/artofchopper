/* Art of Chopper helmet designer: scene, viewer and configurator UI.
   Model (helmet.js), paint (paint.js) and graphics (decals.js) stay separate;
   this file wires state to them. Changing a colour edits a material or repaints
   the canvas; nothing rebuilds the helmet. */
(() => {
  const AOC = window.AOC, $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const stage = $('#viewport');
  const fail = msg => { $('#gl-fail').hidden = false; $('#gl-fail').textContent = msg; };
  if (!window.THREE || !THREE.OrbitControls || !THREE.DecalGeometry) return fail('โหลดระบบ 3D ไม่สำเร็จ กรุณารีเฟรชหน้าอีกครั้ง');

  /* ---------- renderer and studio ---------- */
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: false }); }
  catch (_) { return fail('อุปกรณ์นี้แสดงภาพ 3D ไม่ได้ ลองเปิดด้วย Chrome หรือ Safari เวอร์ชันล่าสุด'); }
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  stage.prepend(renderer.domElement);

  const scene = new THREE.Scene();
  { // dark studio backdrop, as on the home-page viewer; screen-fixed so exports match the viewer
    const c = document.createElement('canvas'); c.width = 512; c.height = 512; const g = c.getContext('2d');
    const gr = g.createRadialGradient(256, 230, 20, 256, 256, 380); gr.addColorStop(0, '#2a2a2a'); gr.addColorStop(0.55, '#141414'); gr.addColorStop(1, '#070707');
    g.fillStyle = gr; g.fillRect(0, 0, 512, 512);
    const d = g.getImageData(0, 0, 512, 512); for (let k = 0; k < d.data.length; k += 4) { const n = (Math.random() - 0.5) * 14; d.data[k] += n; d.data[k + 1] += n; d.data[k + 2] += n; } g.putImageData(d, 0, 0);
    const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; scene.background = t;
  }
  { // reflections: the same studio HDRI as the home-page viewer, room environment as fallback
    const pm = new THREE.PMREMGenerator(renderer);
    if (THREE.RoomEnvironment) scene.environment = pm.fromScene(new THREE.RoomEnvironment(), 0.04).texture;
    if (THREE.EXRLoader && window.STUDIO_EXR) { try {
      const bin = atob(window.STUDIO_EXR), u8 = new Uint8Array(bin.length); for (let k = 0; k < bin.length; k++) u8[k] = bin.charCodeAt(k);
      const d = new THREE.EXRLoader().setDataType(THREE.HalfFloatType).parse(u8.buffer), t = new THREE.DataTexture(d.data, d.width, d.height, d.format, d.type);
      t.encoding = THREE.LinearEncoding; t.minFilter = t.magFilter = THREE.LinearFilter; t.generateMipmaps = false; if (d.flipY !== undefined) t.flipY = d.flipY;
      t.mapping = THREE.EquirectangularReflectionMapping; t.needsUpdate = true; scene.environment = pm.fromEquirectangular(t).texture; t.dispose();
    } catch (_) {} }
  }
  scene.add(new THREE.HemisphereLight(0xffffff, 0xbdbdbd, 0.35));
  const key = new THREE.DirectionalLight(0xffffff, 1.1); key.position.set(2.5, 6, 3.5); key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048); key.shadow.radius = 8; key.shadow.bias = -0.0004;
  Object.assign(key.shadow.camera, { left: -2.5, right: 2.5, top: 2.5, bottom: -2.5, near: 0.5, far: 20 }); scene.add(key);
  const rimL = new THREE.DirectionalLight(0xffffff, 1.0); rimL.position.set(-4, 2.5, -3.5); scene.add(rimL);
  const rimR = new THREE.DirectionalLight(0xdfe6ff, 0.85); rimR.position.set(4, 1.5, -3.5); scene.add(rimR);

  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 60);
  const controls = new THREE.OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true; controls.enablePan = false; controls.minDistance = 3.2; controls.maxDistance = 9; controls.target.set(0, 0.05, 0);
  controls.maxPolarAngle = Math.PI * 0.62;

  /* ---------- helmet, paint, graphics ---------- */
  const paint = AOC.createPaint(renderer);
  const helmet = AOC.createHelmet(paint.texture);
  helmet.group.position.y = 0.05; scene.add(helmet.group);
  const floorY = helmet.floor + 0.05;
  { const catcher = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), new THREE.ShadowMaterial({ opacity: 0.18 })); catcher.rotation.x = -Math.PI / 2; catcher.position.y = floorY - 0.06; catcher.receiveShadow = true; scene.add(catcher);
    const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), gr = g.createRadialGradient(128, 128, 6, 128, 128, 128);
    gr.addColorStop(0, 'rgba(0,0,0,.7)'); gr.addColorStop(0.45, 'rgba(0,0,0,.28)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
    const ao = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.9), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
    ao.rotation.x = -Math.PI / 2; ao.position.y = floorY - 0.055; scene.add(ao); } // contact shadow under the hem
  /* the active product (helmet or glove pair) behind one placement interface */
  const MODEL_KEYS = ['group', 'shell', 'P', 'inv', 'normalAt', 'decalDepth', 'defaultPlace', 'dupShift'];
  const model = {}; const useModel = t => MODEL_KEYS.forEach(k => { model[k] = t[k]; });
  useModel(helmet);
  const gfx = AOC.createGraphics(scene, model, renderer);
  let product = 'helmet', glove = null, gloveSize = 'L';
  const kept = { helmet: [], glove: [] };
  const addG = spec => { if (product === 'glove') { const { phi, th, ...rest } = spec; return gfx.add({ ...rest, size: (spec.size || 0.6) * 0.6 }); } return gfx.add(spec); };

  /* ---------- state ---------- */
  const COLORS = [['#0b0b0b', 'ดำเงา', 'gloss'], ['#121212', 'ดำด้าน', 'matte'], ['#eee3c4', 'ครีม / งาช้าง'], ['#173a28', 'เขียว British racing'], ['#f3f2ee', 'ขาว'], ['#18243b', 'น้ำเงินเนวี่'], ['#5a1420', 'เบอร์กันดี'], ['#ad0b16', 'แดง Art of Chopper']];
  const FINISH = { // same three finishes as the home-page viewer
    gloss: { label: 'เงา', shell: { roughness: 0.22, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.015, envMapIntensity: 1.25 } },
    matte: { label: 'ด้าน', shell: { roughness: 0.52, metalness: 0, clearcoat: 0, clearcoatRoughness: 1, envMapIntensity: 0.6 } },
    flake: { label: 'สีเกล็ด', shell: { roughness: 0.26, metalness: 0.85, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.45 } },
  };
  let FLAKE = null; // sparse sparkle bump for metal flake, as on the home-page viewer
  const flakeTex = () => { if (FLAKE) return FLAKE; const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d'), d = x.createImageData(512, 512);
    for (let k = 0; k < 512 * 512; k++) { const v = Math.random() < 0.14 ? (Math.random() < 0.5 ? 20 : 235) : 128; d.data.set([v, v, v, 255], k * 4); }
    x.putImageData(d, 0, 0); FLAKE = new THREE.CanvasTexture(c); FLAKE.wrapS = FLAKE.wrapT = THREE.RepeatWrapping; FLAKE.repeat.set(52, 26); return FLAKE; };
  const TRIM = [['#141414', 'ดำ'], ['#3a2315', 'น้ำตาลเข้ม'], ['#9c5b2a', 'น้ำตาลแทน'], ['#e9dfc6', 'ครีม'], ['#8e0c16', 'แดง']];
  const PADS = [['#26272a', 'เทาถ่าน'], ['#111112', 'ดำ'], ['#3b2618', 'น้ำตาล'], ['#4a1218', 'แดงเลือดนก'], ['#8a6a4a', 'แทน']];
  const STRAPS = [['#121212', 'ดำ'], ['#3a2315', 'น้ำตาล'], ['#9c5b2a', 'แทน'], ['#8e0c16', 'แดง']];
  const HW = [['chrome', 'โครเมียม'], ['gunmetal', 'โลหะรมดำ'], ['brass', 'ทองเหลือง'], ['black', 'ดำ']];
  const DEFAULT = { color: '#0b0b0b', finish: 'gloss', patterns: [], graphics: [], trim: '#141414', pad: '#26272a', strap: '#121212', hardware: 'chrome', deco: { sideSnaps: true, rearTab: true, straps: true } };
  let S = JSON.parse(JSON.stringify(DEFAULT)), selected = null;

  const applyShell = () => { paint.render(S.color, S.patterns); };
  const applyFinish = () => { const f = FINISH[S.finish].shell; Object.assign(helmet.mats.shell, f); const fl = S.finish === 'flake'; helmet.mats.shell.bumpMap = fl ? flakeTex() : null; helmet.mats.shell.bumpScale = 0.0009; helmet.mats.shell.needsUpdate = true; gfx.setFinish({ roughness: f.roughness, clearcoat: f.clearcoat, clearcoatRoughness: f.clearcoatRoughness, metalness: Math.min(f.metalness, 0.15), envMapIntensity: f.envMapIntensity }); };
  const applyDetails = () => { helmet.setColor('trim', S.trim); helmet.setColor('pad', S.pad); helmet.setColor('strap', S.strap); helmet.setHardware(S.hardware); helmet.parts.sideSnaps.visible = S.deco.sideSnaps; helmet.parts.rearTab.visible = S.deco.rearTab; helmet.parts.straps.visible = S.deco.straps; };
  const applyAll = () => { applyShell(); applyFinish(); applyDetails(); };

  /* ---------- render loop ---------- */
  const fit = () => { const w = stage.clientWidth, h = stage.clientHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); };
  new ResizeObserver(fit).observe(stage); fit();
  let tween = null;
  renderer.setAnimationLoop(t => {
    if (tween) { const k = Math.min(1, (t - tween.t0) / 700), e = 1 - Math.pow(1 - k, 3); camera.position.lerpVectors(tween.from, tween.to, e); if (k >= 1) tween = null; }
    controls.update(); renderer.render(scene, camera);
  });

  /* ---------- camera views ---------- */
  const VIEWS = { three: [3.6, 1.4, 5.1], front: [0, 0.35, 6.3], back: [0, 0.6, -6.3], left: [6.3, 0.35, 0.01], right: [-6.3, 0.35, 0.01], top: [0.01, 6.3, 0.6] };
  const goView = name => { const to = new THREE.Vector3(...VIEWS[name]); tween = { from: camera.position.clone(), to, t0: performance.now() }; controls.autoRotate = false; syncRotate(); };
  camera.position.set(...VIEWS.three);
  $$('[data-view]').forEach(b => b.onclick = () => goView(b.dataset.view));
  $('#zoomIn').onclick = () => { const d = camera.position.clone().sub(controls.target); if (d.length() > controls.minDistance + 0.4) camera.position.sub(d.multiplyScalar(0.15)); };
  $('#zoomOut').onclick = () => { const d = camera.position.clone().sub(controls.target); if (d.length() < controls.maxDistance - 0.6) camera.position.add(d.multiplyScalar(0.15)); };
  const syncRotate = () => { $('#spin').setAttribute('aria-pressed', controls.autoRotate); $('#spin').textContent = controls.autoRotate ? 'หยุดหมุน' : 'หมุนอัตโนมัติ'; };
  $('#spin').onclick = () => { controls.autoRotate = !controls.autoRotate; syncRotate(); };

  /* ---------- sidebar tabs ---------- */
  $$('.tab').forEach(b => b.onclick = () => { $$('.tab').forEach(x => x.setAttribute('aria-selected', x === b)); $$('.pane').forEach(p => p.hidden = p.id !== b.getAttribute('aria-controls')); });

  /* ---------- swatch builders ---------- */
  const swatches = (el, items, get, set) => {
    el.innerHTML = items.map(([v, n]) => `<button class="sw" style="--c:${v}" data-v="${v}" title="${n}" aria-label="${n}"></button>`).join('');
    const sync = () => el.querySelectorAll('.sw').forEach(b => b.setAttribute('aria-pressed', b.dataset.v.toLowerCase() === get().toLowerCase()));
    el.querySelectorAll('.sw').forEach(b => b.onclick = () => { set(b.dataset.v); sync(); });
    sync(); return sync;
  };
  const syncers = [];
  // 1. colour
  $('#colorList').innerHTML = COLORS.map(([v, n, f]) => `<button class="chip-color" data-v="${v}" ${f ? `data-f="${f}"` : ''}><i style="--c:${v}"></i><span>${n}</span></button>`).join('');
  const syncColor = () => { $$('#colorList button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === S.color && (!b.dataset.f || b.dataset.f === S.finish))); $('#colorPick').value = S.color; };
  $$('#colorList button').forEach(b => b.onclick = () => { S.color = b.dataset.v; if (b.dataset.f) { S.finish = b.dataset.f; applyFinish(); syncFinish(); } applyShell(); syncColor(); });
  $('#colorPick').oninput = e => { S.color = e.target.value; applyShell(); syncColor(); };
  syncers.push(syncColor);
  // 2. finish
  $('#finishList').innerHTML = Object.entries(FINISH).map(([k, f]) => `<button class="seg-b" data-f="${k}">${f.label}</button>`).join('');
  const syncFinish = () => $$('#finishList button').forEach(b => b.setAttribute('aria-pressed', b.dataset.f === S.finish));
  $$('#finishList button').forEach(b => b.onclick = () => { S.finish = b.dataset.f; applyFinish(); syncFinish(); syncColor(); });
  syncers.push(syncFinish);
  // 6/7. trim, hardware, interior
  // trim / hardware / straps are fixed (not customisable at the shop)
  // inner liner colour is fixed (no picker); the liner always uses the default

  /* ---------- 3. patterns ---------- */
  $('#patType').innerHTML = Object.entries(AOC.PATTERNS).map(([k, n]) => `<option value="${k}">${n}</option>`).join('');
  $('#patAdd').onclick = () => { S.patterns.push({ type: $('#patType').value, color: '#ad0b16', color2: '#efe9df', width: 0.16, pos: 0.62 }); applyShell(); renderPatterns(); };
  function renderPatterns() {
    const el = $('#patList');
    el.innerHTML = S.patterns.length ? '' : '<p class="empty">ยังไม่มีลาย เลือกแบบด้านบนแล้วกดเพิ่ม</p>';
    S.patterns.forEach((L, i) => {
      const banded = ['checker', 'diamond', 'pinline'].includes(L.type), two = ['checker', 'diamond'].includes(L.type);
      const row = document.createElement('div'); row.className = 'card';
      row.innerHTML = `<div class="card-h"><b></b><span class="row"><button class="mini" data-a="up" aria-label="เลื่อนชั้นขึ้น">↑</button><button class="mini" data-a="del" aria-label="ลบ">ลบ</button></span></div>
        <div class="grid2"><label>สี<input type="color" data-k="color"></label>${two ? '<label>สีที่สอง<input type="color" data-k="color2"></label>' : '<span></span>'}</div>
        <label class="rng">ความกว้าง<input type="range" min="0.04" max="0.5" step="0.005" data-k="width"></label>
        ${banded ? '<label class="rng">ตำแหน่งสูง / ต่ำ<input type="range" min="0.25" max="0.95" step="0.005" data-k="pos"></label>' : ''}`;
      row.querySelector('b').textContent = AOC.PATTERNS[L.type];
      row.querySelectorAll('[data-k]').forEach(inp => { inp.value = L[inp.dataset.k]; inp.oninput = () => { L[inp.dataset.k] = inp.type === 'range' ? +inp.value : inp.value; applyShell(); }; });
      row.querySelector('[data-a=del]').onclick = () => { S.patterns.splice(i, 1); applyShell(); renderPatterns(); };
      row.querySelector('[data-a=up]').onclick = () => { if (i < S.patterns.length - 1) { [S.patterns[i], S.patterns[i + 1]] = [S.patterns[i + 1], S.patterns[i]]; applyShell(); renderPatterns(); } };
      el.appendChild(row);
    });
  }
  $('#badgeList').innerHTML = Object.entries(AOC.BADGES).map(([k, n]) => `<button class="badge-b" data-b="${k}">${n}</button>`).join('');
  $$('#badgeList button').forEach(b => b.onclick = async () => { const g = await addG({ kind: 'badge', badge: b.dataset.b, color: '#efe9df', color2: '#ad0b16', size: b.dataset.b === 'wings' ? 0.9 : 0.45, phi: Math.PI * 1.5, th: Math.PI * 0.4 }); select(g); toast('เพิ่มลายแล้ว ลากบนหมวกเพื่อย้ายตำแหน่ง'); });

  /* ---------- 4. upload ---------- */
  const upload = async file => {
    if (!file || !/^image\/(png|jpe?g|webp|svg\+xml)$/.test(file.type)) return toast('รองรับไฟล์ PNG, JPG, WebP และ SVG');
    const src = await new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(file); });
    const g = await addG({ kind: 'image', src, name: file.name, size: 0.7, phi: Math.PI * 0.5 + 1.2, th: Math.PI * 0.45, color: '#efe9df' });
    select(g); toast('วางลายบนด้านข้างแล้ว ลากบนหมวกเพื่อย้าย');
  };
  $('#file').onchange = e => { upload(e.target.files[0]); e.target.value = ''; };
  ['dragenter', 'dragover'].forEach(t => stage.addEventListener(t, e => { e.preventDefault(); stage.classList.add('drop'); }));
  ['dragleave', 'drop'].forEach(t => stage.addEventListener(t, e => { e.preventDefault(); stage.classList.remove('drop'); }));
  stage.addEventListener('drop', e => upload(e.dataTransfer.files[0]));

  /* ---------- 5. text & numbers ---------- */
  $('#txtFont').innerHTML = Object.keys(AOC.FONTS).map(f => `<option style="font-family:'${f}'">${f}</option>`).join('');
  $('#txtAdd').onclick = async () => { const text = $('#txtIn').value.trim() || 'ART OF CHOPPER'; const g = await addG({ kind: 'text', text, font: $('#txtFont').value, size: 0.9, phi: Math.PI * 1.5, th: Math.PI * 0.5 }); select(g); };
  $('#numAdd').onclick = async () => { const g = await addG({ kind: 'number', text: $('#numIn').value.trim() || '7', font: 'Anton', color: '#0b0b0b', color2: '#efe9df', size: 0.42, phi: Math.PI / 2 + 1.25, th: Math.PI * 0.42 }); select(g); };

  /* ---------- graphic editor ---------- */
  const ed = $('#editor'), POS = { front: [Math.PI / 2, 0.36], back: [Math.PI * 1.5, 0.42], left: [Math.PI / 2 + 1.35, 0.45], right: [Math.PI / 2 - 1.35, 0.45], top: [Math.PI / 2, 0.06] };
  function select(g) { selected = g; renderGfxList(); renderEditor(); }
  function label(g) { return g.kind === 'text' ? `ตัวอักษร: ${g.text}` : g.kind === 'number' ? `เบอร์ ${g.text}` : g.kind === 'badge' ? `กราฟิก: ${AOC.BADGES[g.badge]}` : `รูปอัปโหลด${g.name ? ': ' + g.name : ''}`; }
  function renderGfxList() {
    const el = $('#gfxList'); el.innerHTML = '';
    if (!gfx.list.length) { el.innerHTML = '<p class="empty">ยังไม่มีกราฟิกบนหมวก</p>'; return; }
    gfx.list.forEach(g => { const b = document.createElement('button'); b.className = 'gfx-item'; b.setAttribute('aria-pressed', g === selected); b.textContent = label(g); b.onclick = () => select(g); el.appendChild(b); });
  }
  function renderEditor() {
    const g = selected; ed.hidden = !g; if (!g) return;
    $('#edTitle').textContent = label(g);
    const deg = Math.round(((g.phi - Math.PI / 2) * 180) / Math.PI);
    const set = (id, v) => { const i = $(id); if (i) i.value = v; };
    set('#edAround', ((deg % 360) + 540) % 360 - 180); set('#edHeight', Math.round((g.th / (Math.PI * 0.72)) * 100)); set('#edSize', g.size); set('#edRot', g.rot);
    set('#edColor', g.color); set('#edColor2', g.color2); set('#edText', g.text || '');
    $('#edTextRow').hidden = !['text', 'number'].includes(g.kind);
    $('#edColor2Row').hidden = !['text', 'number', 'badge'].includes(g.kind);
    $('#edColorRow').hidden = g.kind === 'image' && !g.tint;
    $('#edOutlineRow').hidden = g.kind !== 'text'; $('#edOutline').checked = !!g.outline;
    $('#edTintRow').hidden = g.kind !== 'image'; $('#edTint').checked = !!g.tint;
    $('#edCutRow').hidden = g.kind !== 'image'; $('#edCut').checked = !!g.cut; $('#edCutMore').hidden = g.kind !== 'image' || !g.cut; set('#edCutTol', g.cutTol || 30); $('#edCutHoles').checked = !!g.cutHoles; cutMsg(g);
  }
  function cutMsg(g) { $('#edCutMsg').textContent = !g.cut ? '' : { clear: 'รูปนี้พื้นหลังใสอยู่แล้ว', none: 'ยังตัดไม่ออก ลองเลื่อนให้ตัดมากขึ้น รูปที่พื้นหลังเป็นสีเรียบจะตัดได้ดีที่สุด', all: 'ตัดมากไปจนลายหาย ลองเลื่อนให้น้อยลง' }[g.cutInfo] || ''; }
  let cutT = null; const cut = keys => { const g = selected; clearTimeout(cutT); cutT = setTimeout(async () => { await gfx.update(g, keys); if (g === selected) cutMsg(g); }, 60); };
  let pend = null; const upd = (keys) => { if (!selected) return; const g = selected; cancelAnimationFrame(pend); pend = requestAnimationFrame(() => gfx.update(g, keys)); };
  $('#edAround').oninput = e => { selected.phi = Math.PI / 2 + (+e.target.value * Math.PI) / 180; upd(['phi']); };
  $('#edHeight').oninput = e => { selected.th = Math.max(0.001, (+e.target.value / 100) * Math.PI * 0.72); upd(['th']); };
  $('#edSize').oninput = e => { selected.size = +e.target.value; upd(['size']); };
  $('#edRot').oninput = e => { selected.rot = +e.target.value; upd(['rot']); };
  $('#edColor').oninput = e => { selected.color = e.target.value; upd(['color']); };
  $('#edColor2').oninput = e => { selected.color2 = e.target.value; upd(['color2']); };
  $('#edText').oninput = e => { selected.text = e.target.value; upd(['text']); renderGfxList(); $('#edTitle').textContent = label(selected); };
  $('#edOutline').onchange = e => { selected.outline = e.target.checked; upd(['outline']); };
  $('#edCut').onchange = e => { selected.cut = e.target.checked; $('#edCutMore').hidden = !selected.cut; cut(['cut']); };
  $('#edCutTol').oninput = e => { selected.cutTol = +e.target.value; cut(['cutTol']); };
  $('#edCutHoles').onchange = e => { selected.cutHoles = e.target.checked; cut(['cutHoles']); };
  $('#edTint').onchange = e => { selected.tint = e.target.checked; upd(['tint']); renderEditor(); };
  $$('[data-pos]').forEach(b => b.onclick = () => { const [phi, f] = POS[b.dataset.pos]; selected.phi = phi; selected.th = Math.PI * f; selected.rot = 0; gfx.update(selected, ['phi', 'th', 'rot']); renderEditor(); goView(b.dataset.pos === 'top' ? 'top' : b.dataset.pos === 'left' ? 'left' : b.dataset.pos === 'right' ? 'right' : b.dataset.pos); });
  $('#edMirror').onclick = () => { selected.flip = !selected.flip; gfx.update(selected, ['flip']); };
  $('#edDup').onclick = async () => { const g = await gfx.duplicate(selected); select(g); };
  $('#edDel').onclick = () => { gfx.remove(selected); select(null); };
  $('#edDone').onclick = () => select(null);
  document.addEventListener('keydown', e => { if (!selected || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return; if (e.key === 'Delete' || e.key === 'Backspace') { gfx.remove(selected); select(null); } if (e.key === 'Escape') select(null); });

  /* ---------- drag graphics on the helmet ---------- */
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  const pick = (e, objs) => { const r = renderer.domElement.getBoundingClientRect(); ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); ray.setFromCamera(ndc, camera); return ray.intersectObjects(objs, false)[0]; };
  let dragging = null, down = null;
  renderer.domElement.addEventListener('pointerdown', e => {
    down = { x: e.clientX, y: e.clientY };
    const hit = pick(e, gfx.meshes().filter(m => m.visible));
    if (hit) { const g = gfx.byMesh(hit.object); if (g) { if (g !== selected) select(g); dragging = g; controls.enabled = false; renderer.domElement.setPointerCapture(e.pointerId); stage.classList.add('grabbing'); } }
  });
  renderer.domElement.addEventListener('pointermove', e => {
    if (!dragging) { stage.classList.toggle('can-grab', !!pick(e, gfx.meshes())); return; }
    const hit = pick(e, [model.shell]); if (!hit) return;
    const p = model.group.worldToLocal(hit.point.clone()), { phi, th } = model.inv(p);
    dragging.phi = phi; dragging.th = Math.max(0.001, th); upd(['phi', 'th']); renderEditor();
  });
  const endDrag = e => { if (dragging) { dragging = null; controls.enabled = true; stage.classList.remove('grabbing'); }
    else if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 4 && selected && !pick(e, gfx.meshes())) { // click on bare shell moves the selected graphic there
      const hit = pick(e, [model.shell]); if (hit) { const { phi, th } = model.inv(model.group.worldToLocal(hit.point.clone())); selected.phi = phi; selected.th = th; gfx.update(selected, ['phi', 'th']); renderEditor(); } }
    down = null; };
  renderer.domElement.addEventListener('pointerup', endDrag);
  renderer.domElement.addEventListener('pointercancel', endDrag);

  /* ---------- 8. preview, save, export ---------- */
  const shoot = (w, h, view) => {
    const size = renderer.getSize(new THREE.Vector2()), pr = renderer.getPixelRatio(), cp = camera.position.clone(), asp = camera.aspect;
    if (view) camera.position.set(...VIEWS[view]); camera.lookAt(controls.target);
    renderer.setPixelRatio(1); renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
    renderer.render(scene, camera); const url = renderer.domElement.toDataURL('image/png');
    renderer.setPixelRatio(pr); renderer.setSize(size.x, size.y, false); camera.aspect = asp; camera.updateProjectionMatrix(); camera.position.copy(cp); camera.lookAt(controls.target);
    return url;
  };
  let downloads = null;
  (async () => { try { downloads = window.claude && (await window.claude.use('downloads')); } catch (_) {} $$('.needs-dl').forEach(b => b.hidden = false); })();
  const save = async (filename, data) => {
    if (!downloads) { try { const u = URL.createObjectURL(data instanceof Blob ? data : new Blob([data])); const a = document.createElement('a'); a.href = u; a.download = filename; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000); toast('บันทึกไฟล์แล้ว'); return true; } catch (_) { return false; } }
    try { await downloads.save({ filename, data }); toast('บันทึกไฟล์แล้ว'); return true; }
    catch (err) { toast(err && err.code === 'declined' ? 'ยกเลิกการบันทึกไฟล์' : 'บันทึกไฟล์ไม่ได้ในหน้านี้'); return false; }
  };
  const dataURLtoBlob = u => { const [h, b] = u.split(','), bin = atob(b), a = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i); return new Blob([a], { type: h.split(':')[1].split(';')[0] }); };

  $('#dlShot').onclick = () => { const url = shoot(2400, 2400); save(`art-of-chopper-${product}.png`, dataURLtoBlob(url)); };
  $('#angles').onclick = () => {
    const names = [['three', 'มุมสามส่วนสี่'], ['front', 'ด้านหน้า'], ['left', 'ด้านซ้าย'], ['back', 'ด้านหลัง'], ['right', 'ด้านขวา'], ['top', 'ด้านบน']];
    const shots = names.map(([v, n]) => [shoot(900, 900, v), n]);
    $('#sheet').innerHTML = shots.map(([u, n]) => `<figure><img src="${u}" alt="${n}"><figcaption>${n}</figcaption></figure>`).join('');
    $('#sheetDlg').hidden = false; $('#sheetClose').focus();
    $('#sheetDl').onclick = () => { const c = document.createElement('canvas'); c.width = 2700; c.height = 1800; const g = c.getContext('2d'); g.fillStyle = '#ecebe8'; g.fillRect(0, 0, 2700, 1800);
      let n = 0; $$('#sheet img').forEach((im, i) => { g.drawImage(im, (i % 3) * 900, Math.floor(i / 3) * 900, 900, 900); n++; });
      g.fillStyle = '#555'; g.font = '28px Kanit, sans-serif'; g.fillText('Art of Chopper · Helmet Studio', 32, 1770);
      save('art-of-chopper-helmet-angles.png', dataURLtoBlob(c.toDataURL('image/png'))); };
  };
  $('#sheetClose').onclick = () => $('#sheetDlg').hidden = true;

  const snapshot = () => ({ app: 'art-of-chopper-helmet-studio', version: 2, savedAt: new Date().toISOString(), ...S, product, size: product === 'glove' ? gloveSize : undefined, graphics: gfx.toJSON() });
  async function load(cfg) {
    if (!cfg || typeof cfg !== 'object') throw new Error('bad');
    S = { ...JSON.parse(JSON.stringify(DEFAULT)), ...cfg, deco: { ...DEFAULT.deco, ...(cfg.deco || {}) } };
    S.patterns = Array.isArray(cfg.patterns) ? cfg.patterns.filter(p => AOC.PATTERNS[p.type]) : [];
    S.trim = DEFAULT.trim; S.pad = DEFAULT.pad; S.strap = DEFAULT.strap; S.hardware = DEFAULT.hardware; S.deco = { ...DEFAULT.deco }; if (!FINISH[S.finish]) S.finish = 'gloss'; if (!helmet.HARDWARE[S.hardware]) S.hardware = 'chrome';
    await setProduct(cfg.product === 'glove' ? 'glove' : 'helmet', true); if (cfg.product === 'glove' && AOC.GLOVE_SIZES[cfg.size]) setSize(cfg.size);
    gfx.clear(); select(null);
    for (const g of (Array.isArray(cfg.graphics) ? cfg.graphics : [])) if (['text', 'number', 'badge', 'image'].includes(g.kind)) await gfx.add(g);
    applyAll(); syncers.forEach(f => f()); renderPatterns(); renderGfxList();
  }
  $('#exportJson').onclick = () => save('art-of-chopper-design.json', JSON.stringify(snapshot(), null, 2));
  $('#copyJson').onclick = async () => { try { await navigator.clipboard.writeText(JSON.stringify(snapshot())); toast('คัดลอกค่าการออกแบบแล้ว'); } catch (_) { toast('คัดลอกไม่ได้ ลองใช้ปุ่มบันทึกไฟล์แทน'); } };
  $('#importFile').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; try { await load(JSON.parse(await f.text())); toast('โหลดแบบเรียบร้อย'); } catch (_) { toast('ไฟล์นี้ไม่ใช่ไฟล์แบบของ Helmet Studio'); } };
  const KEY = 'aoc-helmet-designs';
  const readSaved = () => { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch (_) { return []; } };
  function renderSaved() {
    const list = readSaved(), el = $('#savedList'); el.innerHTML = list.length ? '' : '<p class="empty">ยังไม่มีแบบที่บันทึกไว้ในเครื่องนี้</p>';
    list.forEach((d, i) => { const row = document.createElement('div'); row.className = 'saved';
      row.innerHTML = '<img alt=""><span></span><button class="mini" data-a="load">เปิด</button><button class="mini" data-a="del" aria-label="ลบแบบนี้">ลบ</button>';
      row.querySelector('img').src = d.thumb || ''; row.querySelector('span').textContent = d.name;
      row.querySelector('[data-a=load]').onclick = async () => { await load(d.cfg); toast('เปิดแบบ “' + d.name + '” แล้ว'); };
      row.querySelector('[data-a=del]').onclick = () => { const l = readSaved(); l.splice(i, 1); try { localStorage.setItem(KEY, JSON.stringify(l)); } catch (_) {} renderSaved(); };
      el.appendChild(row); });
  }
  $('#saveDesign').onclick = () => {
    const name = $('#saveName').value.trim() || 'แบบที่ ' + (readSaved().length + 1);
    const l = readSaved(); l.unshift({ name, thumb: shoot(240, 240), cfg: snapshot() });
    try { localStorage.setItem(KEY, JSON.stringify(l.slice(0, 12))); toast('บันทึกแบบไว้ในเบราว์เซอร์นี้แล้ว'); $('#saveName').value = ''; }
    catch (_) { toast('พื้นที่ในเบราว์เซอร์ไม่พอ (รูปอัปโหลดมีขนาดใหญ่) ใช้ “บันทึกเป็นไฟล์” แทน'); }
    renderSaved();
  };
  $('#reset').onclick = async () => { await load(JSON.parse(JSON.stringify(DEFAULT))); goView('three'); toast('กลับเป็นหมวกดำเงาตั้งต้นแล้ว'); };
  $('#present').onclick = () => { document.body.classList.add('present'); controls.autoRotate = true; syncRotate(); goView('three'); $('#exitPresent').focus(); };
  $('#exitPresent').onclick = () => { document.body.classList.remove('present'); controls.autoRotate = false; syncRotate(); };
  document.addEventListener('keydown', e => { if (e.key === 'Escape') { if (!$('#sheetDlg').hidden) $('#sheetDlg').hidden = true; else if (document.body.classList.contains('present')) $('#exitPresent').click(); } });
  $('#toQuote').onclick = () => { try { sessionStorage.setItem('aoc-design-note', product === 'glove' ? `แบบถุงมือหนังจาก Studio: สีเหลือง ไซส์ ${gloveSize}, กราฟิก ${gfx.list.length} ชิ้น` : `แบบจาก Helmet Studio: สี ${S.color} ผิว${FINISH[S.finish].label}, กราฟิก ${gfx.list.length} ชิ้น, ลาย ${S.patterns.length} แบบ`); } catch (_) {} };

  /* ---------- product: helmet or glove pair ---------- */
  const GLOVE_FINISH = { roughness: 0.42, metalness: 0, clearcoat: 0.25, clearcoatRoughness: 0.4, envMapIntensity: 0.8 };
  function setSize(sz) { gloveSize = sz; if (glove) { glove.setSize(AOC.GLOVE_SIZES[sz]); glove.group.position.y = floorY - 0.02 - glove.floor * AOC.GLOVE_SIZES[sz]; gfx.list.forEach(g => gfx.update(g, ['phi'])); }
    $$('#sizeList button').forEach(b => b.setAttribute('aria-pressed', b.dataset.s === sz)); }
  async function setProduct(p, quiet) {
    if (p === product) return;
    if (p === 'glove' && !glove) {
      toast('กำลังโหลดถุงมือ 3D…');
      try { glove = AOC.createGlove(await AOC.loadGlove('media/glove-v4.glb')); glove.group.position.y = 0.05; glove.group.visible = false; scene.add(glove.group); }
      catch (_) { toast('โหลดถุงมือไม่สำเร็จ ลองรีเฟรชหน้า'); syncProduct(); return; }
    }
    if (!quiet) kept[product] = gfx.toJSON();
    gfx.clear(); select(null);
    product = p; helmet.group.visible = p === 'helmet'; if (glove) glove.group.visible = p === 'glove';
    useModel(p === 'glove' ? glove : helmet);
    if (p === 'glove') { gfx.setFinish(GLOVE_FINISH); setSize(gloveSize); } else applyFinish();
    if (!quiet) for (const g of kept[p]) await gfx.add(g);
    syncProduct(); renderGfxList(); goView(p === 'glove' ? 'front' : 'three');
    if (!quiet) toast(p === 'glove' ? 'ถุงมือหนังสีเหลือง ลากลายวางบนหลังมือได้เลย' : 'กลับมาที่หมวกแล้ว');
  }
  function syncProduct() {
    document.body.dataset.prod = product;
    $$('[data-prod]').forEach(b => b.setAttribute('aria-pressed', b.dataset.prod === product));
    $('#lblAround').firstChild.textContent = product === 'glove' ? 'ซ้าย / ขวา' : 'รอบหมวก';
    $$('.tab').filter(t => getComputedStyle(t).display !== 'none').forEach((t, i) => { t.querySelector('b').textContent = i + 1; });
    const first = $$('.tab').find(t => getComputedStyle(t).display !== 'none'); const cur = $$('.tab').find(t => t.getAttribute('aria-selected') === 'true');
    if (!cur || getComputedStyle(cur).display === 'none') first && first.click();
  }
  $$('[data-prod]').forEach(b => b.onclick = () => setProduct(b.dataset.prod));
  $('#sizeList').innerHTML = Object.keys(AOC.GLOVE_SIZES).map(k => `<button class="seg-b" data-s="${k}">${k}</button>`).join('');
  $$('#sizeList button').forEach(b => b.onclick = () => setSize(b.dataset.s));
  $$('[data-hand]').forEach(b => b.onclick = () => { if (!selected || !glove) return; const c = glove.hands[b.dataset.hand]; selected.phi = c.phi; selected.th = c.th; gfx.update(selected, ['phi', 'th']); renderEditor(); });

  let tt; function toast(m) { const t = $('#toast'); t.textContent = m; t.hidden = false; clearTimeout(tt); tt = setTimeout(() => t.hidden = true, 2600); }

  applyAll(); syncers.forEach(f => f()); renderPatterns(); renderGfxList(); renderSaved(); syncRotate(); syncProduct(); setSize('L');
  if (/[?&#]p(roduct)?=glove/.test(location.search + location.hash)) setProduct('glove');
  window.__studio = { camera, controls, gfx, S: () => S, goView, load, select };
})();
