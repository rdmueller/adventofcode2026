// Day 6 world: a square net of lamps that arrives as a tangled ball. Scenes count wires,
// peel the net ring by ring, lay it out with two breadth-first searches and try the
// eight positions of the square against three anchor lamps.
// Everything is computed from (scene, progress, t) — no hidden state.

const OK = 0x7cf29a;
const BAD = 0xff5a5a;
const GOLD = 0xf2b544;
const DEG_COLOUR = { 2: BAD, 3: GOLD, 4: OK };

const clamp01 = (x) => Math.min(1, Math.max(0, x));
const ease = (x) => (x < 0.5 ? 2 * x * x : 1 - (-2 * x + 2) ** 2 / 2);
const seg = (p, a, b) => clamp01((p - a) / (b - a));

// ---- The net's rules (small version of solutions/day06/solve.js) ----

/** grid rows -> { ids, edges: [[a, b]], nbs: Map(id -> ids) } */
export const netOf = (grid) => {
  const n = grid.length;
  const ids = grid.flat();
  const edges = [];
  const nbs = new Map(ids.map((id) => [id, []]));
  const add = (a, b) => {
    edges.push([a, b]);
    nbs.get(a).push(b);
    nbs.get(b).push(a);
  };
  for (let r = 0; r < n; r++)
    for (let c = 0; c < n; c++) {
      if (c + 1 < n) add(grid[r][c], grid[r][c + 1]);
      if (r + 1 < n) add(grid[r][c], grid[r + 1][c]);
    }
  return { n, ids, edges, nbs };
};

/** Onion peeling: Map(id -> ring index), outermost ring 0. */
export const ringsOf = ({ ids, nbs }) => {
  const deg = new Map(ids.map((id) => [id, nbs.get(id).length]));
  const ring = new Map();
  let current = ids.filter((id) => deg.get(id) < 4);
  for (let r = 0; current.length; r++) {
    for (const id of current) ring.set(id, r);
    const touched = new Set();
    for (const id of current)
      for (const nb of nbs.get(id))
        if (!ring.has(nb)) {
          deg.set(nb, deg.get(nb) - 1);
          touched.add(nb);
        }
    current = [...touched].filter((id) => deg.get(id) < 4);
  }
  return ring;
};

export const bfs = (nbs, start) => {
  const d = new Map([[start, 0]]);
  const q = [start];
  for (const id of q)
    for (const nb of nbs.get(id))
      if (!d.has(nb)) {
        d.set(nb, d.get(id) + 1);
        q.push(nb);
      }
  return d;
};

export const SYMMETRIES = [
  [1, 0, 0, 1], [0, -1, 1, 0], [-1, 0, 0, -1], [0, 1, -1, 0],
  [-1, 0, 0, 1], [1, 0, 0, -1], [0, 1, 1, 0], [0, -1, -1, 0],
];
export const applySym = ([a, b, c, d], [x, y]) => [a * x + b * y, c * x + d * y];

/** For each symmetry: shift that puts the first anchor in place, and whether all anchors fit. */
/** Anchors as [[id, [x, y]], …] in their given order (objects would sort numeric keys). */
const anchorList = (anchors) => (Array.isArray(anchors) ? anchors : Object.entries(anchors)).map(([id, q]) => [Number(id), q]);

const anchorIds = (anchors) => anchorList(anchors).map(([id]) => id);

export const placements = (pos, anchors) => {
  const list = anchorList(anchors).map(([id, q]) => [pos.get(id), q]);
  return SYMMETRIES.map((m) => {
    const r0 = applySym(m, list[0][0]);
    const shift = [list[0][1][0] - r0[0], list[0][1][1] - r0[1]];
    const place = (p) => {
      const r = applySym(m, p);
      return [r[0] + shift[0], r[1] + shift[1]];
    };
    const fits = list.every(([p, q]) => {
      const r = place(p);
      return r[0] === q[0] && r[1] === q[1];
    });
    return { place, fits };
  });
};

export function createWorld({ THREE, scene, camera, renderer, script }) {
  const { data } = script;
  const net = netOf(data.grid);
  const { n, ids, edges, nbs } = net;
  const rings = ringsOf(net);
  const dA = bfs(nbs, data.cornerA);
  const dC = bfs(nbs, data.cornerC);
  const local = new Map(
    ids.map((id) => {
      const a = dA.get(id);
      const c = dC.get(id);
      return [id, [(a - c + n - 1) / 2, (a + c - (n - 1)) / 2]];
    }),
  );
  const orientOrder = (() => {
    const all = placements(local, data.anchors);
    return [...all.filter((x) => !x.fits), ...all.filter((x) => x.fits)];
  })();
  const mirrorFits = placements(local, data.mirror).filter((x) => x.fits);
  const innermost = Math.max(...rings.values());
  const center = ids.find((id) => rings.get(id) === innermost);

  const v = (x, y, z) => new THREE.Vector3(x, y, z);
  const lerpV = (a, b, k) => new THREE.Vector3().lerpVectors(a, b, k);
  const narrow = () => (renderer?.domElement.clientWidth ?? 1000) < 700;
  const L = (lang, de, en) => (lang === 'de' ? de : en);

  // ---- Coordinates ----
  const S = 1.2;
  const H = 0.45;
  const MID = 20; // world origin sits at coordinates (MID, MID) in part 2 scenes
  const atLocal = ([x, y]) => v((x - (n - 1) / 2) * S, H, (y - (n - 1) / 2) * S);
  const atCoord = ([x, y]) => v((x - MID) * S, H, (y - MID) * S);
  const rand = (seed) => {
    let s = seed * 9301 + 49297;
    return () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  };
  const tangleBase = new Map(
    ids.map((id, i) => {
      const r = rand(id * 7 + i);
      const u = r() * 2 - 1;
      const phi = r() * Math.PI * 2;
      const rad = 1.4 + 2.2 * Math.cbrt(r());
      const s = Math.sqrt(1 - u * u);
      return [id, v(rad * s * Math.cos(phi), rad * u * 0.75, rad * s * Math.sin(phi))];
    }),
  );
  const TANGLE_Y = 3.4;
  const atTangle = (id, t) => {
    const b = tangleBase.get(id);
    const a = t * 0.18;
    return v(b.x * Math.cos(a) - b.z * Math.sin(a), TANGLE_Y + b.y, b.x * Math.sin(a) + b.z * Math.cos(a));
  };

  // ---- Stage ----
  scene.background = new THREE.Color(0x07090f);
  scene.fog = new THREE.Fog(0x07090f, 26, 60);
  scene.add(new THREE.HemisphereLight(0xc8d8ff, 0x10121a, 0.55));
  const key = new THREE.DirectionalLight(0xfff2dc, 1.2);
  key.position.set(-6, 14, 8);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14 });
  scene.add(key);

  const canvasTex = (w, h, draw) => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    draw(c.getContext('2d'));
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  };

  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(120, 120),
    new THREE.MeshStandardMaterial({ color: 0x10141c, roughness: 0.95 }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  // Coordinate sheet for part 2: lines through integer coordinates 14..26, numbers every 2.
  const LO = 13.5;
  const HI = 26.5;
  const sheetTex = canvasTex(1024, 1024, (g) => {
    const px = (c) => ((c - LO) / (HI - LO)) * 1024;
    g.fillStyle = '#121a26';
    g.fillRect(0, 0, 1024, 1024);
    g.strokeStyle = 'rgba(140,170,220,0.28)';
    g.lineWidth = 3;
    for (let c = 14; c <= 26; c++) {
      g.beginPath();
      g.moveTo(px(c), 0);
      g.lineTo(px(c), 1024);
      g.moveTo(0, px(c));
      g.lineTo(1024, px(c));
      g.stroke();
    }
    g.fillStyle = 'rgba(200,215,240,0.75)';
    g.font = 'bold 30px "JetBrains Mono", "DejaVu Sans", monospace';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (let c = 14; c <= 26; c += 2) {
      g.fillText(String(c), px(c), 20);
      g.fillText(String(c), 24, px(c));
    }
  });
  const sheet = new THREE.Mesh(
    new THREE.PlaneGeometry((HI - LO) * S, (HI - LO) * S),
    new THREE.MeshStandardMaterial({ map: sheetTex, roughness: 0.9 }),
  );
  sheet.rotation.x = -Math.PI / 2;
  const mid = (LO + HI) / 2;
  sheet.position.set((mid - MID) * S, 0.01, (mid - MID) * S);
  sheet.receiveShadow = true;
  sheet.visible = false;
  scene.add(sheet);

  // ---- Lamps ----
  const lampGeo = new THREE.SphereGeometry(0.3, 24, 16);
  const lamps = new Map(
    ids.map((id) => {
      const m = new THREE.Mesh(lampGeo, new THREE.MeshStandardMaterial({ roughness: 0.35, transparent: true }));
      m.castShadow = true;
      scene.add(m);
      return [id, m];
    }),
  );
  const lamp = (id, pos, color, { opacity = 1, glow = 0.45, scale = 1 } = {}) => {
    const m = lamps.get(id);
    m.visible = opacity > 0.01;
    m.position.copy(pos);
    m.scale.setScalar(scale);
    m.material.color.setHex(color);
    m.material.emissive.setHex(color);
    m.material.emissiveIntensity = glow;
    m.material.opacity = opacity;
  };

  // ---- Wires (one rod per edge) ----
  const rodGeo = new THREE.CylinderGeometry(1, 1, 1, 6, 1, true);
  rodGeo.translate(0, 0.5, 0);
  rodGeo.rotateX(Math.PI / 2);
  const wires = edges.map(() => {
    const m = new THREE.Mesh(rodGeo, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }));
    scene.add(m);
    return m;
  });
  const drawWires = (posOf, { color = 0x8fa0c0, opacityOf = () => 0.6 } = {}) => {
    edges.forEach(([a, b], i) => {
      const m = wires[i];
      const o = opacityOf(a, b);
      m.visible = o > 0.01;
      if (!m.visible) return;
      const pa = posOf(a);
      const pb = posOf(b);
      m.position.copy(pa);
      m.lookAt(pb);
      m.scale.set(0.035, 0.035, Math.max(1e-3, pa.distanceTo(pb)));
      m.material.color.setHex(color);
      m.material.opacity = o;
    });
  };

  // ---- Anchor rings ----
  const ringGeo = new THREE.TorusGeometry(0.46, 0.06, 10, 40);
  const anchorRings = Array.from({ length: 3 }, () => {
    const m = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true }));
    m.rotation.x = -Math.PI / 2;
    m.visible = false;
    scene.add(m);
    return m;
  });
  const showAnchors = (anchors, colorOf = () => 0xffffff, opacity = 1) => {
    anchorList(anchors).forEach(([id, q], i) => {
      const m = anchorRings[i];
      m.visible = true;
      m.position.copy(atCoord(q)).setY(0.05);
      m.material.color.setHex(colorOf(Number(id)));
      m.material.opacity = opacity;
    });
  };

  // ---- Text sprites ----
  const texCache = new Map();
  const textTexture = (text, color) => {
    const k = `${text}|${color}`;
    if (!texCache.has(k)) {
      const font = 'bold 72px "JetBrains Mono", "DejaVu Sans", monospace';
      const probe = document.createElement('canvas').getContext('2d');
      probe.font = font;
      const w = Math.ceil(Math.max(112, probe.measureText(text).width + 56));
      const tex = canvasTex(w, 128, (g) => {
        g.font = font;
        g.fillStyle = 'rgba(8,10,16,0.82)';
        g.beginPath();
        g.roundRect(4, 8, w - 8, 112, 28);
        g.fill();
        g.fillStyle = color;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText(text, w / 2, 68);
      });
      tex.userData.aspect = w / 128;
      texCache.set(k, tex);
      if (texCache.size > 120) {
        const [oldKey, old] = texCache.entries().next().value;
        texCache.delete(oldKey);
        old.dispose();
      }
    }
    return texCache.get(k);
  };
  const labels = Array.from({ length: 40 }, () => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false, depthTest: false }));
    s.renderOrder = 10;
    s.visible = false;
    scene.add(s);
    return s;
  });
  let labelCount = 0;
  const label = (text, pos, color = '#f2b544', size = 1, opacity = 1) => {
    if (labelCount >= labels.length || opacity <= 0.01) return;
    const s = labels[labelCount++];
    const tex = textTexture(text, color);
    if (s.material.map !== tex) {
      s.material.map = tex;
      s.material.needsUpdate = true;
    }
    s.material.opacity = opacity;
    const big = (narrow() ? 1.4 : 1) * size;
    s.scale.set(0.8 * big * tex.userData.aspect, 0.8 * big, 1);
    s.position.copy(pos);
    s.visible = true;
  };
  const tag = (id, pos, text, color = '#ffffff', size = 0.42, opacity = 1) =>
    label(text, pos.clone().add(v(0, 0.6, 0)), color, size * 1.5, opacity);
  const hex = (c) => `#${c.toString(16).padStart(6, '0')}`;

  // ---- Camera ----
  camera.setViewOffset(1000, 1000, 0, -150, 1000, 1000);
  camera.updateProjectionMatrix();
  const TANGLE = v(0, TANGLE_Y, 0);
  const GRID = v(0, 0, 0);
  const SIDE = v(1.8, TANGLE_Y, 0); // tangle a bit left, room for captions on the right
  const COORD = v(-1.8, 0, -1.2);
  const cams = {
    intro: [[v(-6, 7, 8.5), TANGLE], [v(0, 7.5, 9.5), TANGLE]],
    task: [[v(0, 7.5, 9.5), TANGLE], [v(4.3, 7.5, 9), SIDE]],
    degrees: [[v(4.3, 7.5, 9), SIDE], [v(-0.7, 8, 9), SIDE]],
    peel: [[v(-0.7, 8, 9), SIDE], [v(1.8, 9, 8.5), SIDE]],
    part2: [[v(0, 10, 10), v(0, 2, 0)], [v(0.5, 11.5, 9.5), v(0, 1.5, 0)]],
    layout: [[v(0.5, 11, 9.5), v(0, 2, 0)], [v(1.6, 12, 7), v(1.6, 0, 0)]],
    orient: [[v(-1.8, 13, 7.5), COORD], [v(-1.8, 13.5, 7), COORD]],
    traps: [[v(-1.8, 13, 7.5), COORD], [v(-1.8, 13, 7.5), COORD]],
    outro: [[v(0, 11, 7), GRID], [v(4, 9, 8), GRID]],
  };
  /** Caption pinned to the right edge of the picture (screen space), hidden on narrow screens
   *  where overlay and subtitles already fill the frame. row 1 sits below row 0. */
  const caption = (text, color = '#f2b544', size = 1, opacity = 1, row = 0) => {
    if (narrow() || labelCount >= labels.length) return;
    const D = 8;
    const halfH = D * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const halfW = halfH * (camera.aspect || 16 / 9);
    const h = 0.15 * halfH * size;
    const w = h * textTexture(text, color).userData.aspect;
    const local = v(halfW * 0.96 - w / 2, halfH * (0.12 - row * 0.22), -D);
    label(text, camera.localToWorld(local), color, h / 0.8, opacity);
  };
  const caption2 = (text, color = '#d8dde8') => caption(text, color, 0.85, 1, 1);

  function update(sceneKey, p, { t, lang = 'de' }) {
    // Camera: scene path, pulled back on narrow (portrait) screens.
    const [[fp, ft], [tp, tt]] = cams[sceneKey];
    const k = ease(p);
    const target = lerpV(ft, tt, k);
    const pos = lerpV(fp, tp, k);
    // Narrow screens show no side captions, so the picture needs no room for them.
    const sideX = (target) => (target.x > 1 ? target.x : 0);
    const shift = v(narrow() ? -(sideX(ft) * (1 - k) + sideX(tt) * k) : 0, 0, 0);
    target.add(shift);
    pos.add(shift);
    const aspect = camera.aspect || 16 / 9;
    const small = narrow() ? 1.05 : 1;
    const pull = small * (aspect < 1.3 ? Math.min(2.6, 1.5 / aspect) : 1);
    camera.position.copy(target.clone().add(pos.sub(target).multiplyScalar(pull)));
    camera.lookAt(target);
    camera.updateMatrixWorld();
    // Narrow screens: the overlay covers more of the frame, so push the picture down a bit.
    const offY = narrow() ? -240 : -150;
    if (camera.view && camera.view.offsetY !== offY) {
      camera.view.offsetY = offY; // not setViewOffset(): that would reset camera.aspect
      camera.updateProjectionMatrix();
    }
    labelCount = 0;
    for (const s of labels) s.visible = false;
    for (const r of anchorRings) r.visible = false;
    sheet.visible = ['part2', 'orient', 'traps'].includes(sceneKey);
    const tangle = (id) => atTangle(id, t);

    if (sceneKey === 'intro' || sceneKey === 'task') {
      for (const id of ids) lamp(id, tangle(id), 0xffe6a8, { glow: 0.5 + 0.3 * Math.sin(t * 2 + id) });
      drawWires(tangle, { opacityOf: () => 0.55 });
      if (sceneKey === 'task' && p > 0.3)
        for (const id of ids) tag(id, tangle(id), String(id), '#ffffff', 0.4, seg(p, 0.3, 0.42));
      if (sceneKey === 'task' && p > 0.6 && !narrow())
        caption(`25 ${L(lang, 'Lampen', 'lamps')} · 40 ${L(lang, 'Drähte', 'wires')}`);
    }

    if (sceneKey === 'degrees') {
      const k = seg(p, 0.12, 0.35);
      for (const id of ids) {
        const d = nbs.get(id).length;
        const c = new THREE.Color(0xffe6a8).lerp(new THREE.Color(DEG_COLOUR[d]), k);
        lamp(id, tangle(id), c.getHex(), { glow: 0.5 });
        if (k > 0) tag(id, tangle(id), String(d), hex(DEG_COLOUR[d]), 0.4, k);
      }
      drawWires(tangle, { opacityOf: () => 0.5 });
      if (p > 0.6)
        caption(L(lang, '4 Ecken · 12 Rand · 9 innen', '4 corners · 12 edge · 9 inside'), '#d8dde8', 1, seg(p, 0.6, 0.68));
    }

    if (sceneKey === 'peel') {
      // Ring r leaves during its window; the middle lights up at the end.
      const win = (r) => seg(p, 0.14 + r * 0.3, 0.32 + r * 0.3);
      const gone = (id) => (rings.get(id) < 2 ? win(rings.get(id)) : 0);
      const deg = (id) => nbs.get(id).filter((nb) => gone(nb) < 1).length;
      const toMid = ease(seg(p, 0.76, 0.9));
      const pos = (id) =>
        id === center ? lerpV(tangle(id), TANGLE, toMid) : tangle(id).add(v(0, -3 * ease(gone(id)), 0));
      for (const id of ids) {
        const g = gone(id);
        const isMid = id === center;
        const lit = isMid && p > 0.78;
        const d = deg(id);
        const color = lit ? GOLD : DEG_COLOUR[Math.max(2, Math.min(4, d))] ?? OK;
        lamp(id, pos(id), color, { opacity: 1 - g, glow: lit ? 1.2 : 0.45, scale: lit ? 1.6 : 1 });
        if (g < 0.5) tag(id, pos(id), lit ? String(id) : String(d), lit ? '#f2b544' : hex(color), lit ? 0.7 : 0.4, 1 - 2 * g);
      }
      drawWires(pos, { opacityOf: (a, b) => 0.5 * (1 - Math.max(gone(a), gone(b))) });
      const round = p < 0.44 ? 1 : p < 0.74 ? 2 : 3;
      const text =
        round === 1 ? L(lang, 'Runde 1: −16', 'round 1: −16')
        : round === 2 ? L(lang, 'Runde 2: −8', 'round 2: −8')
        : L(lang, `Mitte: ${center}`, `middle: ${center}`);
      if (p > 0.12) caption(text, round === 3 ? '#7cf29a' : '#f2b544');
    }

    if (sceneKey === 'part2') {
      // The tangle hovers over the coordinate sheet; three anchor places are marked.
      const k = seg(p, 0.35, 0.6);
      for (const id of ids) {
        const anchor = anchorIds(data.anchors).includes(id);
        lamp(id, tangle(id), anchor && k > 0 ? 0x9fd8ff : 0xffe6a8, { glow: 0.5 });
        if (anchor && k > 0) tag(id, tangle(id), String(id), '#9fd8ff', 0.45, k);
      }
      drawWires(tangle, { opacityOf: () => 0.45 });
      if (k > 0) {
        showAnchors(data.anchors, () => 0x9fd8ff, k);
        anchorList(data.anchors).forEach(([id, q], i) => {
          const off = [v(1.9, 0, 0.9), v(2.2, 0, -0.9), v(-1.9, 0, 1.4)][i];
          label(`${id} → ${q.join(',')}`, atCoord(q).add(off).setY(0.6), '#9fd8ff', 0.8, k);
        });
      }
      if (p > 0.75) caption(L(lang, `Wo liegt ${data.target}?`, `Where is ${data.target}?`));
    }

    if (sceneKey === 'layout') {
      // Wave from corner A, then from corner C, then everybody moves to (x, y).
      const waveA = seg(p, 0.12, 0.36) * (2 * n - 2 + 1);
      const waveC = seg(p, 0.38, 0.6) * (2 * n - 2 + 1);
      const fly = ease(seg(p, 0.66, 0.84));
      const pos = (id) => lerpV(tangle(id), atLocal(local.get(id)), fly);
      for (const id of ids) {
        const a = dA.get(id);
        const c = dC.get(id);
        const probe = id === data.probe;
        const reachedA = a < waveA;
        const reachedC = c < waveC;
        let color = 0xffe6a8;
        if (reachedA) color = 0x6fb6ff;
        if (reachedC) color = 0xc59bff;
        if (id === data.cornerA || id === data.cornerC) color = GOLD;
        if (probe && p > 0.6) color = OK;
        lamp(id, pos(id), color, { glow: probe && p > 0.6 ? 0.9 : 0.5, scale: probe && p > 0.6 ? 1.3 : 1 });
        let text = null;
        if (fly >= 1) text = local.get(id).join(',');
        else if (reachedC) text = `${a}|${c}`;
        else if (reachedA) text = String(a);
        if (id === data.cornerA && !reachedA) text = 'A';
        if (id === data.cornerC && !reachedC && p > 0.36) text = 'C';
        if (text) tag(id, pos(id), text, probe && p > 0.6 ? '#7cf29a' : '#ffffff', fly >= 1 ? 0.36 : 0.4);
      }
      drawWires(pos, { opacityOf: () => 0.5 });
      if (p > 0.86) {
        const [x, y] = local.get(data.probe);
        caption(`${data.probe}: dA ${dA.get(data.probe)} · dC ${dC.get(data.probe)} → ${x},${y}`, '#7cf29a');
      } else if (p > 0.12)
        caption(p < 0.38 ? `dA: ${L(lang, 'Schritte bis', 'steps to')} ${data.cornerA}` : `dC: ${L(lang, 'Schritte bis', 'steps to')} ${data.cornerC}`, p < 0.38 ? '#6fb6ff' : '#c59bff');
    }

    if (sceneKey === 'orient' || sceneKey === 'traps') {
      const anchors = sceneKey === 'orient' ? data.anchors : data.mirror;
      const order = sceneKey === 'orient' ? orientOrder : [...mirrorFits, ...mirrorFits];
      const p0 = 0.12;
      const p1 = sceneKey === 'orient' ? 0.8 : 0.58;
      const x = seg(p, p0, p1) * order.length;
      const i = Math.min(order.length - 1, Math.floor(x));
      const move = p < p0 ? 0 : ease(clamp01((x - i) / 0.4));
      const settled = p >= p0 && (x - i >= 0.4 || p >= p1);
      const from = (id) => (i === 0 ? atLocal(local.get(id)).add(v(-6, 0, 0)) : atCoord(order[i - 1].place(local.get(id))));
      const posOf = (id) => {
        const target = atCoord(order[i].place(local.get(id)));
        if (p < p0) return from(id);
        return lerpV(i === 0 ? atLocal(local.get(id)).add(v(-6, 0, 0)) : from(id), target, move);
      };
      const fits = order[i].fits;
      const onSpot = (id) => {
        const q = new Map(anchorList(anchors)).get(id);
        const r = order[i].place(local.get(id));
        return q && r[0] === q[0] && r[1] === q[1];
      };
      const final = sceneKey === 'orient' && p > 0.84;
      for (const id of ids) {
        const isAnchor = anchorIds(anchors).includes(id);
        let color = 0xffe6a8;
        if (isAnchor) color = settled ? (onSpot(id) ? OK : BAD) : 0x9fd8ff;
        if (final && id === data.target) color = GOLD;
        lamp(id, posOf(id), color, { glow: final && id === data.target ? 1.2 : 0.5, scale: final && id === data.target ? 1.5 : 1 });
        if (isAnchor && !final) tag(id, posOf(id), String(id), hex(color), 0.36);
      }
      drawWires(posOf, { opacityOf: () => 0.5 });
      showAnchors(anchors, (id) => (settled ? (onSpot(id) ? OK : BAD) : 0x9fd8ff));
      if (sceneKey === 'orient') {
        if (final) caption(`${data.target} → ${data.answer.join(',')}`, '#f2b544', 1.2);
        else if (p >= p0)
          caption(`${L(lang, 'Lage', 'position')} ${i + 1}/8 ${settled ? (fits ? '✓' : '✗') : '…'}`, settled ? (fits ? '#7cf29a' : '#ff8a7a') : '#f2b544');
      } else if (p < 0.62) {
        caption2(L(lang, `Anker ${anchorIds(anchors).join(', ')} in einer Reihe`, `anchors ${anchorIds(anchors).join(', ')} in a row`), '#f2b544');
        if (p >= p0) caption(L(lang, `Lage ${(i % 2) + 1} von 2 passt`, `position ${(i % 2) + 1} of 2 fits`), '#ff8a7a');
      } else {
        caption(L(lang, 'Gegenprobe 41×41: 40 Schritte', 'cross-check 41×41: 40 steps'), '#7cf29a');
      }
    }

    if (sceneKey === 'outro') {
      for (const id of ids) {
        const r = rings.get(id);
        const pulse = Math.max(0, Math.sin(t * 2.2 - (innermost - r) * 0.9));
        lamp(id, atLocal(local.get(id)), id === center ? GOLD : 0xffe6a8, { glow: 0.35 + pulse });
      }
      drawWires((id) => atLocal(local.get(id)), { color: 0xa8b4d0, opacityOf: () => 0.55 });
    }

  }

  return { update };
}
