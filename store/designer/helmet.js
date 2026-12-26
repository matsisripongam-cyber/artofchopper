/* Art of Chopper studio: the helmets ('classic' 3/4 open face and 'half' shell).
   Built by tools/helmet (which also writes a .blend): trim, padding, strap and hardware come from
   media/helmet-v5.glb or halfhelm-v5.glb with the studio light already worked out for every point. The painted shell
   is made here from the same smooth surface (helmet-shape.js), so the paint canvas, graphics and
   P / inv / normalAt all share one exact shape.
   phi runs round the head (front = PI/2, +z), theta from the crown;
   uv: u = phi / 2PI, v = 1 - theta / THREF, the layout the paint canvas uses. */
(function () {
  const AOC = (window.AOC = window.AOC || {});
  const P2 = Math.PI * 2;
  const lin = hex => new THREE.Color(hex).convertSRGBToLinear();

  /* ---------- shell surface: radius as a smooth function of direction ---------- */
  function surface(H) {
  const THREF = Math.PI * H.thref;
  function R(dy, dz) { let s = 0, i = 0, yj = 1; for (let j = 0; j <= H.L; j++) { let zk = yj; for (let k = 0; k <= H.L - j; k++) { s += H.C[i++] * zk; zk *= dz; } yj *= dy; } return s; }
  function P(phi, th) { const s = Math.sin(th), x = -Math.cos(phi) * s, y = Math.cos(th), z = Math.sin(phi) * s, r = R(y, z); return new THREE.Vector3(x * r, y * r, z * r); }
  function inv(v) { let phi = Math.atan2(v.z, -v.x); if (phi < 0) phi += P2; return { phi, th: Math.acos(Math.max(-1, Math.min(1, v.y / (v.length() || 1)))) }; }
  const F = (x, y, z) => { const l = Math.sqrt(x * x + y * y + z * z); return l / R(y / l, z / l); }, E = 1e-3;
  function grad(x, y, z, o) { return (o || new THREE.Vector3()).set(F(x + E, y, z) - F(x - E, y, z), F(x, y + E, z) - F(x, y - E, z), F(x, y, z + E) - F(x, y, z - E)).normalize(); }
  function normalAt(phi, th) { const p = P(phi, th); return grad(p.x, p.y, p.z); }

  /* the part of the surface the shell covers: inside the edge line, seen flat from the crown */
  const plan = (() => { const o = []; for (let i = 0; i < H.edge.length; i += 3) { const th = Math.acos(H.edge[i + 1]), a = Math.atan2(H.edge[i], H.edge[i + 2]); o.push(th * Math.cos(a), th * Math.sin(a)); } return o; })();
  function covered(phi, th) { const a = Math.atan2(-Math.cos(phi), Math.sin(phi)), px = th * Math.cos(a), py = th * Math.sin(a); let c = false;
    for (let i = 0, j = plan.length - 2; i < plan.length; j = i, i += 2) { const yi = plan[i + 1], yj = plan[j + 1]; if (yi > py !== yj > py && px < ((plan[j] - plan[i]) * (py - yi)) / (yj - yi) + plan[i]) c = !c; }
    return c; }
  function shellGeo(nu = 288, nv = 144) {
    const n = (nu + 1) * (nv + 1), pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2), on = new Uint8Array(n), idx = [], g3 = new THREE.Vector3();
    for (let j = 0, k = 0; j <= nv; j++) for (let i = 0; i <= nu; i++, k++) {
      const phi = (i / nu) * P2, th = (j / nv) * THREF, p = P(phi, th); pos.set([p.x, p.y, p.z], k * 3); grad(p.x, p.y, p.z, g3); nor.set([g3.x, g3.y, g3.z], k * 3); uv.set([i / nu, 1 - j / nv], k * 2);
      on[k] = th < 0.7 || covered(phi, th) ? 1 : 0;
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; if (on[a] && on[b] && on[c] && on[d]) { if (j) idx.push(a, c, b); idx.push(b, c, d); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('uv2', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx); return g;
  }
  return { P, inv, normalAt, shellGeo, THREF };
  }

  /* ---------- small repeating surfaces ---------- */
  function tile(n, draw, repeat, srgb) { const c = document.createElement('canvas'); c.width = c.height = n; draw(c.getContext('2d'), n); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat, repeat); t.anisotropy = 8; if (srgb) t.encoding = THREE.sRGBEncoding; return t; }
  // breathable mesh: rows of small oval holes between raised threads
  const drawMesh = (g, n) => { const k = 8, s = n / k; g.fillStyle = '#e8e8e8'; g.fillRect(0, 0, n, n);
    for (let r = 0; r < k; r++) for (let q = -1; q <= k; q++) { const x = (q + (r % 2 ? 0.5 : 0) + 0.5) * s, y = (r + 0.5) * s; g.save(); g.translate(x, y); g.scale(1, 0.78); const a = g.createRadialGradient(0, 0, 0, 0, 0, s * 0.5); a.addColorStop(0, '#2c2c2c'); a.addColorStop(0.5, '#4a4a4a'); a.addColorStop(0.8, '#c4c4c4'); a.addColorStop(1, 'rgba(232,232,232,0)'); g.fillStyle = a; g.beginPath(); g.arc(0, 0, s * 0.5, 0, 7); g.fill(); g.restore(); } };
  // knitted lining: fine rows of v-shaped stitches
  const drawKnit = (g, n) => { g.fillStyle = '#8a8a8a'; g.fillRect(0, 0, n, n); const k = 16, s = n / k; g.lineWidth = s * 0.3; for (let r = 0; r < k; r++) for (let q = 0; q < k; q++) { g.strokeStyle = (q + r) % 3 ? '#cfcfcf' : '#b2b2b2'; g.beginPath(); g.moveTo(q * s, r * s); g.lineTo((q + 0.5) * s, (r + 0.7) * s); g.lineTo((q + 1) * s, r * s); g.stroke(); } };
  // nylon webbing: tight ribs across the strap with a woven edge
  const drawWeb = (g, n) => { g.fillStyle = '#9a9a9a'; g.fillRect(0, 0, n, n); const k = 16, s = n / k; for (let i = 0; i < k; i++) for (let j = 0; j < k; j++) { const a = g.createLinearGradient(i * s, 0, (i + 1) * s, 0), o = (i + j) % 2; a.addColorStop(0, o ? '#6a6a6a' : '#5a5a5a'); a.addColorStop(0.5, o ? '#e0e0e0' : '#bdbdbd'); a.addColorStop(1, o ? '#6a6a6a' : '#5a5a5a'); g.fillStyle = a; g.fillRect(i * s, j * s, s, s); } };
  const drawGrain = (amp, blur) => (g, n) => { const d = g.createImageData(n, n); for (let k = 0; k < n * n; k++) { const v = 128 + (Math.random() - 0.5) * amp; d.data.set([v, v, v, 255], k * 4); } g.putImageData(d, 0, 0); if (blur) { g.filter = `blur(${blur}px)`; g.drawImage(g.canvas, 0, 0); g.filter = 'none'; } };
  // metal flake: thousands of tiny plates, each tilted its own way
  let flakeT = null; const flakeTex = () => flakeT || (flakeT = tile(1024, (g, n) => { g.fillStyle = 'rgb(128,128,128)'; g.fillRect(0, 0, n, n); for (let i = 0; i < 26000; i++) { const x = Math.random() * n, y = Math.random() * n, r = 2.6 + Math.random() * 3, a = Math.random() * 6.28, z = Math.pow(Math.random(), 0.7), t = Math.random() * 6.28; g.fillStyle = `rgb(${128 + 127 * z * Math.cos(t) | 0},${128 + 127 * z * Math.sin(t) | 0},${128 + 127 * (Math.random() - 0.5) | 0})`; for (const ox of x < 6 ? [0, n] : x > n - 6 ? [0, -n] : [0]) for (const oy of y < 6 ? [0, n] : y > n - 6 ? [0, -n] : [0]) { g.beginPath(); for (let k = 0; k < 6; k++) g.lineTo(x + ox + r * Math.cos(a + k * 1.047), y + oy + r * Math.sin(a + k * 1.047)); g.fill(); } } }, 1));

  /* parts carry the light that reaches them in their vertex colour; it must dim reflections too */
  function shaded(m) { m.vertexColors = true; m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <aomap_fragment>', `{ float dotNV = saturate(dot(geometry.normal, geometry.viewDir)); reflectedLight.indirectSpecular *= computeSpecularOcclusion(dotNV, vColor.r, material.specularRoughness); }`); }; m.customProgramCacheKey = () => 'aoc-shaded'; return m; }

  AOC.kit = { lin, tile, shaded };

  const HARDWARE = {
    chrome: { color: '#f4f2ee', metalness: 1, roughness: 0.09 },
    gunmetal: { color: '#5a5f66', metalness: 1, roughness: 0.26 },
    brass: { color: '#d8b266', metalness: 1, roughness: 0.18 },
    black: { color: '#1c1c1e', metalness: 0.6, roughness: 0.35 },
  };
  /* paint finishes. Gloss: colour coat under a clear, mirror-smooth lacquer. Flake: metal plates under the same lacquer */
  AOC.FINISH = {
    gloss: { roughness: 0.55, metalness: 0, reflectivity: 0.3, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1 },
    matte: { roughness: 0.5, metalness: 0, reflectivity: 0.42, clearcoat: 0, clearcoatRoughness: 1, envMapIntensity: 1 },
    flake: { roughness: 0.3, metalness: 0.85, reflectivity: 0.5, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.15 },
  };
  AOC.applyFinish = function (mat, key) {
    Object.assign(mat, AOC.FINISH[key]); const u = mat.userData.flake || (mat.userData.flake = { map: { value: null }, amp: { value: 0 }, rep: { value: 1.7 }, wrap: { value: new THREE.Vector2(...(mat.userData.wrap || [0, 0])) } });
    const c = key === 'matte' && mat.userData.coat; // the tumbler's matte is a grained powder coat
    if (key === 'flake') { u.map.value = flakeTex(); u.amp.value = 0.42; u.rep.value = 1.7; }
    else if (c) { u.map.value = c.map; u.amp.value = c.amp; u.rep.value = c.rep; mat.roughness = c.roughness; mat.reflectivity = c.reflectivity; }
    else u.amp.value = 0;
    if (!mat.userData.hooked) { mat.userData.hooked = true;
      mat.onBeforeCompile = s => { s.uniforms.uFlake = u.map; s.uniforms.uFlakeAmp = u.amp; s.uniforms.uFlakeRep = u.rep; s.uniforms.uWrap = u.wrap;
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vObj; varying vec3 vObjN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvObj = position; vObjN = normal;');
        s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vObj; varying vec3 vObjN; uniform sampler2D uFlake; uniform float uFlakeAmp; uniform float uFlakeRep; uniform vec2 uWrap;')
          .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
          if (uFlakeAmp > 0.0) { vec3 an = abs(vObjN); vec2 fuv = an.x > an.y && an.x > an.z ? vObj.zy : an.y > an.z ? vObj.xz : vObj.xy; if (uWrap.x > 0.0) fuv = vUv * uWrap; normal = normalize(normal + (texture2D(uFlake, fuv * uFlakeRep).xyz * 2.0 - 1.0) * uFlakeAmp); }`); }; }
    mat.needsUpdate = true;
  };

  AOC.createHelmet = function (paintTexture, kind = 'classic', base = 'media/') {
    const H = AOC.HELMETS[kind], { P, inv, normalAt, shellGeo, THREF } = surface(H);
    const grain = tile(256, drawGrain(120, 0.6), 1), mesh = tile(256, drawMesh, 1), meshC = tile(256, drawMesh, 1, true), knit = tile(256, drawKnit, 1), web = tile(128, drawWeb, 1), webC = tile(128, drawWeb, 1, true);
    const std = o => shaded(new THREE.MeshStandardMaterial(o));
    let shadeOk; const shadeIn = new Promise(ok => { shadeOk = ok; }), shade = new THREE.TextureLoader().load(base + H.files + '-shade.jpg', shadeOk, undefined, () => { mats.shell.aoMap = null; mats.shell.needsUpdate = true; shadeOk(); }); shade.wrapS = THREE.RepeatWrapping;
    const mats = {
      shell: new THREE.MeshPhysicalMaterial({ map: paintTexture, aoMap: shade }),
      trim: std({ color: lin('#1b1b1d'), roughness: 0.46, bumpMap: grain, bumpScale: 0.0006 }),
      pad: std({ color: lin('#737476'), roughness: 0.95, map: meshC, bumpMap: mesh, bumpScale: 0.004 }),
      liner: std({ color: lin('#343434'), roughness: 0.98, bumpMap: knit, bumpScale: 0.002, side: THREE.DoubleSide }),
      strap: std({ color: lin('#454547'), roughness: 0.72, map: webC, bumpMap: web, bumpScale: 0.002 }),
      tab: std({ color: lin('#211e1c'), roughness: 0.52, bumpMap: grain, bumpScale: 0.0015 }),
      plastic: std({ color: lin('#121214'), roughness: 0.34 }),
      metal: std({ color: lin(HARDWARE.chrome.color), metalness: 1, roughness: 0.09 }),
    };
    AOC.applyFinish(mats.shell, 'gloss');
    const group = new THREE.Group(), body = new THREE.Group(), sideSnaps = new THREE.Group(), rearTab = new THREE.Group(), straps = new THREE.Group();
    const shell = new THREE.Mesh(shellGeo(), mats.shell); shell.name = 'shell'; body.add(shell, sideSnaps, rearTab, straps); group.add(body);
    const PART = { Trim: ['trim', body, 1 / 0.5], Band: ['pad', body, 1 / 0.14], Liner: ['liner', body, 1 / 0.17], Strap: ['strap', straps, 1 / 0.10], Slider: ['plastic', straps], Rings: ['metal', straps], Tab: ['tab', rearTab, 1 / 0.3], TabCap: ['metal', rearTab], SnapsFront: ['metal', body], SnapsSide: ['metal', sideSnaps] };
    const model = new Promise((ok, no) => new THREE.GLTFLoader().load(base + H.files + '.glb', g => {
      const found = []; g.scene.traverse(o => { if (o.isMesh && PART[o.name]) found.push(o); });
      for (const o of found) { const [m, to, rep] = PART[o.name]; o.material = mats[m]; to.add(o);
        if (rep) { const k = rep * (H.uv[o.name] || 1); for (const t of ['map', 'bumpMap']) { const x = mats[m][t]; if (x) { const c = x.clone(); c.repeat.set(k, k); c.needsUpdate = true; mats[m][t] = c; } } } }
      ok();
    }, undefined, no)), ready = Promise.all([model, shadeIn]);

    const setHardware = key => { const h = HARDWARE[key]; mats.metal.color.copy(lin(h.color)); mats.metal.metalness = h.metalness; mats.metal.roughness = h.roughness; };
    return {
      group, body, shell, mats, ready, P, inv, normalAt, THREF, HARDWARE,
      parts: { sideSnaps, rearTab, straps }, floor: H.floor, decalDepth: 0.5,
      setColor(part, hex) { mats[part].color.copy(lin(hex)); if (part === 'pad') mats.liner.color.copy(lin(hex)).multiplyScalar(0.16); },
      setHardware,
    };
  };

  /* ---------- the studio set for the helmet: panel lights for reflections, and a table with a soft shadow ---------- */
  AOC.createHelmetSet = function (renderer, kind = 'classic', base = 'media/') {
    const H = AOC.HELMETS[kind];
    // colour-true tone curve (Khronos PBR Neutral): paint keeps its own hue, only the hottest reflections roll off
    const T = THREE.ShaderChunk; if (!/neutralTone/.test(T.tonemapping_pars_fragment)) T.tonemapping_pars_fragment = T.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }', `vec3 CustomToneMapping( vec3 color ) { // neutralTone
      color *= toneMappingExposure; float x = min(color.r, min(color.g, color.b)); color -= x < 0.08 ? 0.5 * x : 0.04;
      float p = max(color.r, max(color.g, color.b)); if (p < 0.76) return color;
      float n = 1.0 - 0.0576 / (p - 0.52); color *= n / p; return mix(color, vec3(n), 1.0 - 1.0 / (0.15 * (p - n) + 1.0)); }`);
    const shade = new THREE.TextureLoader().load(base + H.files + '-floor.jpg', () => bake()); const N = H.lights.length, v3 = a => new THREE.Vector3(...a);
    const frames = H.lights.map(l => { const d = v3(l.d).normalize(), up = Math.abs(d.y) < 0.95 ? v3([0, 1, 0]) : v3([0, 0, -1]), x = up.clone().cross(d).normalize(), y = d.clone().cross(x), a = (l.roll * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
      return { d, x: x.clone().multiplyScalar(c).addScaledVector(y, s), y: y.clone().multiplyScalar(c).addScaledVector(x, -s), t: new THREE.Vector2(Math.tan((l.w * Math.PI) / 360), Math.tan((l.h * Math.PI) / 360)), c: v3(l.c).multiplyScalar(l.L), r: l.round, b: l.low ? 1 : 0 }; });
    const FLOOR = `uniform sampler2D shade; float table(vec2 p) { float r2 = dot(p, p); float f = ${H.floorL.far.toFixed(4)} * exp(-r2 / 90.0) + ${(H.floorL.near - H.floorL.far).toFixed(4)} * exp(-r2 / ${(H.floorL.r ** 2).toFixed(4)}); vec2 q = p / 5.2 + 0.5; return all(lessThan(abs(p), vec2(2.6))) ? f * texture2D(shade, vec2(q.x, 1.0 - q.y)).r : f; }`;
    const room = new THREE.Scene(); room.add(new THREE.Mesh(new THREE.BoxGeometry(20, 20, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false,
      uniforms: { shade: { value: shade }, D: { value: frames.map(f => f.d) }, X: { value: frames.map(f => f.x) }, Y: { value: frames.map(f => f.y) }, S: { value: frames.map(f => f.t) }, C: { value: frames.map(f => f.c) }, O: { value: frames.map(f => f.r) }, B: { value: frames.map(f => f.b) } },
      vertexShader: 'varying vec3 vD; void main() { vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec3 vD; uniform vec3 D[${N}]; uniform vec3 X[${N}]; uniform vec3 Y[${N}]; uniform vec3 C[${N}]; uniform vec2 S[${N}]; uniform float O[${N}]; uniform float B[${N}]; ${FLOOR}
        void main() { vec3 d = normalize(vD); vec3 o = vec3(mix(${H.amb.horizon.toFixed(4)}, ${H.amb.top.toFixed(4)}, clamp(d.y, 0.0, 1.0))); bool dn = d.y < -0.004;
          if (dn) o = vec3(table(d.xz * (${H.floor.toFixed(5)} / d.y)));
          for (int i = 0; i < ${N}; i++) { float k = dot(d, D[i]); if (k > 0.05 && (!dn || B[i] > 0.5)) { float u = dot(d, X[i]) / k / S[i].x, v = dot(d, Y[i]) / k / S[i].y, r = sqrt(u * u + v * v);
            float e = O[i] > 0.5 ? 1.0 - smoothstep(0.80, 1.0, r) : (1.0 - smoothstep(0.86, 1.0, abs(u))) * (1.0 - smoothstep(0.86, 1.0, abs(v))); if (abs(u) < 1.0 && abs(v) < 1.0) o += C[i] * e * (0.70 + 0.30 * exp(-1.3 * r * r)); } }
          gl_FragColor = vec4(o, 1.0);
          #include <encodings_fragment>
        }` })));
    const pm = new THREE.PMREMGenerator(renderer), set = { env: null, onchange: null, toneMapping: THREE.CustomToneMapping, exposure: 0.71 };
    function bake() { const old = set.env; set.env = pm.fromScene(room, 0, 0.1, 100).texture; if (set.onchange) set.onchange(set.env); if (old) old.dispose(); }
    set.floor = new THREE.Mesh(new THREE.CircleGeometry(3.6, 64), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { shade: { value: shade }, glow: { value: 0.28 } },
      vertexShader: 'varying vec2 vP; void main() { vP = position.xy * vec2(1.0, -1.0); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec2 vP; uniform float glow; ${FLOOR} void main() { float r = length(vP) / 3.6; gl_FragColor = vec4(vec3(table(vP) * glow), 1.0 - smoothstep(0.35, 1.0, r));
        #include <tonemapping_fragment>
        #include <encodings_fragment>
      }` })); set.fill = new THREE.HemisphereLight(0xfffaf2, 0x000000, 0.55); set.fill.position.set(0.25, 0.35, 1); set.floor.rotation.x = -Math.PI / 2; set.floor.renderOrder = -1; bake(); return set;
  };
})();
