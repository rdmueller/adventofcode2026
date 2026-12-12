// Day 12 world: a hall of nested rooms. Walls rise from the film's own rooms, a glowing path
// crosses them, a block shrinks into a square with four doors, summaries stack into the next
// level, dead-end doors are crossed out, and the last star joins the other twenty-three.
// Everything is computed from (scene, progress, t) — no hidden state.

const OK = 0x7cf29a;
const BAD = 0xff5a5a;
const GOLD = 0xf2b544;
const BLUE = 0x6fb6ff;
const PURPLE = 0xc59bff;
const SLAB = 0x2a3142;
const WALL = 0x5d6a85;
const GHOST = 0x8c96aa;
const TYPE_COLOR = { T: BLUE, h: PURPLE, v: 0x5fd4c8, x: 0x3a4152 };

const clamp01 = (x) => Math.min(1, Math.max(0, x));
const ease = (x) => (x < 0.5 ? 2 * x * x : 1 - (-2 * x + 2) ** 2 / 2);
const seg = (p, a, b) => clamp01((p - a) / (b - a));

// ---- The film's hall, drawn for small depths ----
/** Cells ('#' / '.') of the root nested to the given depth (depth 0 = bare layout). */
const drawHall = (rooms, root, depth) => {
  let names = [root];
  for (let i = 0; i < depth; i++) {
    const next = [];
    for (const row of names) {
      const t = [...row].map((ch) => rooms[ch].template);
      for (let r = 0; r < t[0].length; r++) next.push(t.map((g) => g[r]).join(''));
    }
    names = next;
  }
  const cells = [];
  for (const row of names) {
    const l = [...row].map((ch) => rooms[ch].layout);
    for (let r = 0; r < l[0].length; r++) cells.push(l.map((g) => g[r]).join(''));
  }
  return { names, cells };
};

/** BFS from a set of start cells; returns { dist, prev } as flat arrays. */
const bfs = (cells, starts) => {
  const n = cells.length;
  const dist = new Int32Array(n * n).fill(-1);
  const prev = new Int32Array(n * n).fill(-1);
  const queue = [];
  for (const [r, c] of starts) {
    dist[r * n + c] = 0;
    queue.push(r * n + c);
  }
  for (let i = 0; i < queue.length; i++) {
    const u = queue[i];
    const r = Math.floor(u / n);
    const c = u % n;
    for (const [dr, dc] of [[0, 1], [-1, 0], [1, 0], [0, -1]]) {
      const rr = r + dr;
      const cc = c + dc;
      if (rr < 0 || rr >= n || cc < 0 || cc >= n || cells[rr][cc] !== '.') continue;
      const w = rr * n + cc;
      if (dist[w] >= 0) continue;
      dist[w] = dist[u] + 1;
      prev[w] = u;
      queue.push(w);
    }
  }
  return { dist, prev };
};

/** Shortest path (list of [r, c]) from the left column to the right column. */
const crossPath = (cells) => {
  const n = cells.length;
  const starts = [];
  for (let r = 0; r < n; r++) if (cells[r][0] === '.') starts.push([r, 0]);
  const { dist, prev } = bfs(cells, starts);
  let best = -1;
  for (let r = 0; r < n; r++) {
    const u = r * n + n - 1;
    if (dist[u] >= 0 && (best < 0 || dist[u] < dist[best])) best = u;
  }
  const path = [];
  for (let u = best; u >= 0; u = prev[u]) path.push([Math.floor(u / n), u % n]);
  return path.reverse();
};

export function createWorld({ THREE, scene, camera, renderer, script }) {
  const { data } = script;
  const v = (x, y, z) => new THREE.Vector3(x, y, z);
  const lerpV = (a, b, k) => new THREE.Vector3().lerpVectors(a, b, k);
  const narrow = () => (renderer?.domElement.clientWidth ?? 1000) < 700;
  const L = (lang, de, en) => (lang === 'de' ? de : en);
  const group = (n, lang) => n.toLocaleString(lang === 'de' ? 'de-DE' : 'en-US');

  const halls = [0, 1, 2].map((d) => drawHall(data.rooms, 'T', d));
  const paths = halls.map((h) => crossPath(h.cells));
  const doorDist = (() => {
    // Summary of T at depth 1: distances between the four middle doors.
    const { cells } = halls[1];
    const m = (cells.length - 1) / 2;
    const doors = { N: [0, m], E: [m, cells.length - 1], S: [cells.length - 1, m], W: [m, 0] };
    const out = {};
    for (const [a, pa] of Object.entries(doors)) {
      const { dist } = bfs(cells, [pa]);
      for (const [b, pb] of Object.entries(doors)) out[a + b] = dist[pb[0] * cells.length + pb[1]];
    }
    return out;
  })();

  // ---- Stage ----
  scene.background = new THREE.Color(0x07090f);
  scene.fog = new THREE.Fog(0x07090f, 30, 80);
  scene.add(new THREE.HemisphereLight(0xc8d8ff, 0x10121a, 0.75));
  const sun = new THREE.DirectionalLight(0xfff2dc, 1.2);
  sun.position.set(-6, 14, 8);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14 });
  scene.add(sun);

  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(140, 140),
    new THREE.MeshStandardMaterial({ color: 0x0d1018, roughness: 0.95 }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.02;
  floor.receiveShadow = true;
  scene.add(floor);

  // ---- Instanced walls and path tiles ----
  const unitBox = new THREE.BoxGeometry(1, 1, 1);
  unitBox.translate(0, 0.5, 0);
  const dummy = new THREE.Object3D();
  const instanced = (capacity, color, glow, opts = {}) => {
    const mesh = new THREE.InstancedMesh(
      unitBox,
      new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: glow, roughness: 0.6, transparent: true, ...opts }),
      capacity,
    );
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.count = 0;
    mesh.frustumCulled = false;
    scene.add(mesh);
    return mesh;
  };
  const walls = instanced(16000, WALL, 0.08);
  const trail = instanced(400, GOLD, 0.8);
  const put = (mesh, x, y, z, w, h, d) => {
    if (mesh.count >= mesh.instanceMatrix.count) return;
    dummy.position.set(x, y, z);
    dummy.scale.set(Math.max(0.001, w), Math.max(0.001, h), Math.max(0.001, d));
    dummy.updateMatrix();
    mesh.setMatrixAt(mesh.count++, dummy.matrix);
  };

  /** Geometry of a drawn hall: centre (cx, cz), cell size s. */
  const hallFrame = (cells, size, cx = 0, cz = 0) => {
    const n = cells.length;
    const s = size / n;
    return { n, s, pos: (r, c) => v(cx + (c - (n - 1) / 2) * s, 0, cz + (r - (n - 1) / 2) * s) };
  };
  /** Walls of a hall; rise (0..1) lifts them out of the floor. */
  const drawWalls = (cells, frame, { rise = 1, height = 1 } = {}) => {
    const { n, s, pos } = frame;
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (cells[r][c] !== '#') continue;
        const p = pos(r, c);
        put(walls, p.x, 0, p.z, s, Math.max(0.002, s * height * rise), s);
      }
    }
  };
  /** First k cells (fractional) of a path as glowing tiles, plus the position of its head. */
  const drawTrail = (path, frame, k) => {
    const { s, pos } = frame;
    const m = Math.min(path.length - 1, Math.floor(k));
    for (let i = 0; i <= m; i++) {
      const p = pos(...path[i]);
      put(trail, p.x, 0, p.z, s * 0.7, s * 0.12, s * 0.7);
    }
    const j = Math.min(path.length - 1, m + 1);
    return lerpV(pos(...path[m]), pos(...path[j]), clamp01(k - m));
  };

  // ---- Pool: boxes ----
  const boxes = Array.from({ length: 160 }, () => {
    const m = new THREE.Mesh(unitBox, new THREE.MeshStandardMaterial({ roughness: 0.5, transparent: true }));
    m.castShadow = true;
    m.receiveShadow = true;
    m.visible = false;
    scene.add(m);
    return m;
  });
  let boxCount = 0;
  /** Box with its bottom centre at (x, y, z). */
  const box = (x, y, z, w, h, d, color, { opacity = 1, glow = 0.15 } = {}) => {
    if (boxCount >= boxes.length || opacity <= 0.01) return;
    const m = boxes[boxCount++];
    m.visible = true;
    m.position.set(x, y, z);
    m.scale.set(Math.max(0.001, w), Math.max(0.001, h), Math.max(0.001, d));
    m.material.color.setHex(color);
    m.material.emissive.setHex(color);
    m.material.emissiveIntensity = glow;
    m.material.opacity = opacity;
  };

  // ---- Pool: tokens (glowing balls) ----
  const tokenGeo = new THREE.SphereGeometry(0.28, 24, 16);
  const tokens = Array.from({ length: 12 }, () => {
    const m = new THREE.Mesh(tokenGeo, new THREE.MeshStandardMaterial({ roughness: 0.3, metalness: 0.1, transparent: true }));
    m.castShadow = true;
    m.visible = false;
    scene.add(m);
    return m;
  });
  let tokenCount = 0;
  const token = (pos, color, { glow = 0.5, opacity = 1, size = 1 } = {}) => {
    if (tokenCount >= tokens.length || opacity <= 0.01) return;
    const m = tokens[tokenCount++];
    m.visible = true;
    m.position.copy(pos);
    m.scale.setScalar(size);
    m.material.color.setHex(color);
    m.material.emissive.setHex(color);
    m.material.emissiveIntensity = glow;
    m.material.opacity = opacity;
  };

  // ---- Pool: stars ----
  const starShape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = Math.PI / 2 + (i * Math.PI) / 5;
    const r = i % 2 ? 0.2 : 0.5;
    if (i) starShape.lineTo(r * Math.cos(a), r * Math.sin(a));
    else starShape.moveTo(r * Math.cos(a), r * Math.sin(a));
  }
  const starGeo = new THREE.ExtrudeGeometry(starShape, { depth: 0.12, bevelEnabled: false });
  starGeo.translate(0, 0, -0.06);
  const stars = Array.from({ length: 24 }, () => {
    const m = new THREE.Mesh(starGeo, new THREE.MeshStandardMaterial({ roughness: 0.35, metalness: 0.2, transparent: true }));
    m.visible = false;
    scene.add(m);
    return m;
  });
  /** Ring of 24 stars around (cx, y, cz); lit(i) gives 0..1 brightness per star. */
  const starRing = (cx, y, cz, radius, lit, t, opacity = 1) => {
    stars.forEach((m, i) => {
      const a = (i / 24) * Math.PI * 2 + t * 0.15;
      const k = lit(i);
      m.visible = opacity > 0.01;
      m.position.set(cx + radius * Math.cos(a), y + 0.15 * Math.sin(t * 2 + i), cz + radius * Math.sin(a));
      m.rotation.set(0, -a + Math.PI / 2, 0);
      m.scale.setScalar(0.8 + 0.4 * k);
      m.material.color.setHex(k > 0.5 ? GOLD : 0x3a4152);
      m.material.emissive.setHex(k > 0.5 ? GOLD : 0x3a4152);
      m.material.emissiveIntensity = 0.15 + 0.85 * k;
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
      const c = document.createElement('canvas');
      c.width = w;
      c.height = 128;
      const g = c.getContext('2d');
      g.font = font;
      g.fillStyle = 'rgba(8,10,16,0.82)';
      g.beginPath();
      g.roundRect(4, 8, w - 8, 112, 28);
      g.fill();
      g.fillStyle = color;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(text, w / 2, 68);
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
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
  const labels = Array.from({ length: 50 }, () => {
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

  // ---- Camera ----
  camera.setViewOffset(1000, 1000, 0, -150, 1000, 1000);
  camera.updateProjectionMatrix();
  const SIDE = (x, z = 0.4) => v(x, 0, z); // picture a bit left, room for captions on the right
  const cams = {
    intro: [[v(-6, 9, 9), v(0, 0, 0)], [v(4.5, 9.5, 9), SIDE(2.6)]],
    task: [[v(2.6, 8.5, 8.5), SIDE(2.6)], [v(2.8, 8.8, 8), SIDE(2.6)]],
    nest: [[v(1.2, 4, 3.5), v(-1.8, 0, -1.6)], [v(3, 10.5, 9.5), SIDE(2.6)]],
    summary: [[v(2.6, 8.5, 8.5), SIDE(2.6)], [v(2.8, 8.8, 8), SIDE(2.6)]],
    stack: [[v(2.6, 8.5, 8.5), SIDE(2.6)], [v(2.8, 7, 10), SIDE(2.6, 0)]],
    doors: [[v(2.6, 8.5, 8.5), SIDE(2.6)], [v(2.8, 7, 10), SIDE(2.6, 0)]],
    part2: [[v(0, 7, 10), v(0, 0.5, 0)], [v(2.5, 6.5, 9.5), SIDE(2)]],
    real: [[v(-2, 5, 13), v(1.4, 1.6, 0)], [v(2, 5.5, 12.5), v(1.6, 1.6, 0)]],
    outro: [[v(0, 10, 9), v(0, 0.2, 0.6)], [v(3, 9.5, 9), v(0.5, 0.2, 0.6)]],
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

  /** Bars on a log scale along x; items = [value, color, css, text]. */
  const logBars = (items, { x0, gap, scale, width = 0.7, grow = 1, z = 0, lang, top = true }) => {
    items.forEach(([n, color, css, text], i) => {
      const x = x0 + i * gap;
      const h = Math.max(0.05, scale * Math.log10(Math.max(1, n)) * grow);
      box(x, 0, z, width, h, width, color, { glow: 0.3 });
      if (top && grow > 0.05) label(typeof n === 'number' ? group(n, lang) : String(n), v(x, h + 0.45, z), css, 0.42, grow);
      if (text) label(text, v(x, 0.1, z + 0.9), '#8c96aa', 0.4, grow);
    });
  };

  function update(sceneKey, p, { t, lang = 'de' }) {
    const [[fp, ft], [tp, tt]] = cams[sceneKey];
    const k = ease(p);
    const target = lerpV(ft, tt, k);
    const pos = lerpV(fp, tp, k);
    // Narrow screens show no side captions, so the picture needs no room for them.
    const sideX = (tg) => (tg.x > 1 ? tg.x : 0);
    const shift = narrow() ? v(-(sideX(ft) * (1 - k) + sideX(tt) * k), -0.6, 0) : v(0, 0, 0);
    target.add(shift);
    pos.add(shift);
    const aspect = camera.aspect || 16 / 9;
    const small = narrow() ? 1.35 : 1;
    const pull = small * (aspect < 1.3 ? Math.min(2.4, 1.45 / aspect) : 1);
    camera.position.copy(target.clone().add(pos.sub(target).multiplyScalar(pull)));
    camera.lookAt(target);
    camera.updateMatrixWorld();
    const offY = narrow() ? -240 : -150;
    if (camera.view && camera.view.offsetY !== offY) {
      camera.view.offsetY = offY; // not setViewOffset(): that would reset camera.aspect
      camera.updateProjectionMatrix();
    }
    labelCount = 0;
    boxCount = 0;
    tokenCount = 0;
    walls.count = 0;
    trail.count = 0;
    walls.material.opacity = 1;
    for (const s of labels) s.visible = false;
    for (const b of boxes) b.visible = false;
    for (const m of tokens) m.visible = false;
    for (const m of stars) m.visible = false;

    if (sceneKey === 'intro' || sceneKey === 'outro') {
      // The once-nested hall with its 36-step path running in a loop; the outro adds all 24 stars.
      const { cells } = halls[1];
      const frame = hallFrame(cells, 6.5);
      drawWalls(cells, frame, { rise: sceneKey === 'intro' ? ease(seg(p, 0, 0.3)) : 1, height: 1.2 });
      const run = ((t * 6) % (paths[1].length + 8));
      const head = drawTrail(paths[1], frame, Math.min(run, paths[1].length - 1));
      token(head.add(v(0, 0.25, 0)), GOLD, { glow: 0.9, size: 0.6 });
      if (sceneKey === 'outro') starRing(0, 1.4, -0.3, 3.9, () => 1, t, seg(p, 0.05, 0.25));
      else if (p > 0.55) caption(L(lang, 'Räume in Räumen in Räumen', 'rooms in rooms in rooms'), '#f2b544', 0.9, seg(p, 0.55, 0.63), 1);
    }

    if (sceneKey === 'task') {
      // First the name grid of T (coloured tiles + letters), then its floor plan with the 6-step path.
      const size = 6;
      if (p < 0.42) {
        const o = Math.min(seg(p, 0.02, 0.1), 1 - seg(p, 0.36, 0.42));
        const f = hallFrame(data.rooms.T.template, size);
        data.rooms.T.template.forEach((row, r) => [...row].forEach((ch, c) => {
          const q = f.pos(r, c);
          box(q.x, 0, q.z, f.s * 0.9, 0.12, f.s * 0.9, TYPE_COLOR[ch], { opacity: o, glow: 0.3 });
          label(ch, q.clone().add(v(0, 0.5, 0)), '#e8ecf4', 0.6, o);
        }));
        caption(L(lang, 'Namensraster von T', 'name grid of T'), '#e8ecf4', 0.85, o);
      } else {
        const { cells } = halls[0];
        const f = hallFrame(cells, size);
        drawWalls(cells, f, { rise: ease(seg(p, 0.42, 0.52)), height: 0.5 });
        const doors = [[0, 2], [2, 4], [4, 2], [2, 0]];
        for (const [r, c] of doors) {
          const q = f.pos(r, c);
          box(q.x, 0, q.z, f.s * 0.8, 0.06, f.s * 0.8, OK, { glow: 0.7, opacity: seg(p, 0.48, 0.55) });
        }
        const kk = seg(p, 0.6, 0.9) * (paths[0].length - 1);
        const head = drawTrail(paths[0], f, kk);
        if (p > 0.6) token(head.add(v(0, 0.35, 0)), GOLD, { glow: 0.9 });
        caption(L(lang, 'Grundriss von T', 'floor plan of T'), '#e8ecf4', 0.85, seg(p, 0.45, 0.52));
        if (p > 0.6) caption(L(lang, `${Math.min(paths[0].length - 1, Math.round(kk))} Schritte`, `${Math.min(paths[0].length - 1, Math.round(kk))} steps`), '#f2b544', 0.85, 1, 1);
      }
    }

    if (sceneKey === 'nest') {
      // The twice-nested hall (125 × 125 cells); frames show one room, one block, the whole.
      const { cells } = halls[2];
      const frame = hallFrame(cells, 7);
      drawWalls(cells, frame, { height: 1.5 });
      const edge = (r0, c0, n, color, o) => {
        const a = frame.pos(r0, c0);
        const s = frame.s;
        const w = n * s;
        const x = a.x - s / 2 + w / 2;
        const z = a.z - s / 2 + w / 2;
        const th = Math.max(0.03, w * 0.012);
        box(x, 0, z - w / 2, w, 0.25, th, color, { opacity: o, glow: 0.9 });
        box(x, 0, z + w / 2, w, 0.25, th, color, { opacity: o, glow: 0.9 });
        box(x - w / 2, 0, z, th, 0.25, w, color, { opacity: o, glow: 0.9 });
        box(x + w / 2, 0, z, th, 0.25, w, color, { opacity: o, glow: 0.9 });
      };
      // The first block of the top row is a dead room x; the ring block T sits at row 1, column 1.
      edge(25 + 5, 25 + 5, 5, GOLD, seg(p, 0.1, 0.18));
      edge(25, 25, 25, PURPLE, seg(p, 0.3, 0.38));
      edge(0, 0, 125, OK, seg(p, 0.5, 0.58));
      if (p > 0.1) caption(L(lang, '5 Felder', '5 cells'), '#f2b544', 0.85, seg(p, 0.1, 0.18), -1);
      if (p > 0.3) caption(L(lang, '25 Felder', '25 cells'), '#c59bff', 0.85, seg(p, 0.3, 0.38), 0);
      if (p > 0.5) caption(L(lang, '125 Felder', '125 cells'), '#7cf29a', 0.85, seg(p, 0.5, 0.58), 1);
      if (p > 0.72) caption(L(lang, 'echt: 19¹⁰ ≈ 6,1 · 10¹²', 'real: 19¹⁰ ≈ 6.1 · 10¹²'), '#ff8a7a', 0.85, seg(p, 0.72, 0.8), 2);
    }

    if (sceneKey === 'summary') {
      // The 25 × 25 block with its 36-step path, then it collapses into a square with four doors.
      const { cells } = halls[1];
      const f = hallFrame(cells, 6);
      const collapse = ease(seg(p, 0.6, 0.75));
      const kk = seg(p, 0.15, 0.55) * (paths[1].length - 1);
      if (collapse < 1) {
        walls.material.opacity = 1 - collapse;
        drawWalls(cells, f, { rise: 1 - collapse, height: 1.2 });
        const head = drawTrail(paths[1], f, kk);
        if (p > 0.15) token(head.add(v(0, 0.25, 0)), GOLD, { glow: 0.9, size: 0.6 });
      }
      if (p > 0.15 && p < 0.62) caption(L(lang, `${Math.min(36, Math.round(kk))} Schritte`, `${Math.min(36, Math.round(kk))} steps`), '#f2b544', 0.85);
      if (collapse > 0) {
        const o = collapse;
        box(0, 0, 0, 6, 0.3, 6, SLAB, { opacity: o, glow: 0.1 });
        const doorAt = { N: v(0, 0.3, -3), E: v(3, 0.3, 0), S: v(0, 0.3, 3), W: v(-3, 0.3, 0) };
        for (const q of Object.values(doorAt)) token(q, OK, { glow: 0.9, opacity: o, size: 1.1 });
        const lines = [['W', 'E'], ['N', 'S'], ['W', 'N'], ['E', 'S']];
        for (const [a, b] of lines) {
          const mid = lerpV(doorAt[a], doorAt[b], 0.5);
          if (a === 'W' && b === 'E') box(0, 0.3, 0, 6, 0.05, 0.08, GOLD, { opacity: o, glow: 0.9 });
          if (a === 'N' && b === 'S') box(0, 0.3, 0, 0.08, 0.05, 6, PURPLE, { opacity: o * 0.7, glow: 0.9 });
          const d = doorDist[a + b];
          const off = a === 'W' && b === 'E' ? v(1.4, 0.6, -0.4) : a === 'N' && b === 'S' ? v(0.45, 0.6, 1.4) : v(0, 0.6, 0);
          label(`${a}–${b}: ${d}`, mid.add(off), a === 'W' && b === 'E' ? '#f2b544' : '#e8ecf4', 0.42, o);
        }
        caption(L(lang, '4 Türen + Abstände', '4 doors + distances'), '#7cf29a', 0.85, o);
      }
    }

    if (sceneKey === 'stack') {
      // 25 child summaries (squares with their transit doors), links between facing doors,
      // then the distances per depth on a log scale.
      if (p < 0.55) {
        const o = Math.min(seg(p, 0.02, 0.1), 1 - seg(p, 0.5, 0.55));
        const tpl = data.rooms.T.template;
        const f = hallFrame(tpl, 6.4);
        const doorsOf = { T: 'NESW', h: 'EW', v: 'NS', x: '' };
        const dir = { N: [-1, 0], E: [0, 1], S: [1, 0], W: [0, -1] };
        const route = [[2, 0], [2, 1], [1, 1], [1, 2], [1, 3], [2, 3], [2, 4]];
        const lit = seg(p, 0.2, 0.45) * route.length;
        tpl.forEach((row, r) => [...row].forEach((ch, c) => {
          const q = f.pos(r, c);
          const onRoute = route.findIndex(([rr, cc]) => rr === r && cc === c);
          const hot = onRoute >= 0 && onRoute < lit;
          box(q.x, 0, q.z, f.s * 0.62, 0.18, f.s * 0.62, hot ? GOLD : TYPE_COLOR[ch], { opacity: o, glow: hot ? 0.6 : 0.2 });
          for (const side of doorsOf[ch]) {
            const [dr, dc] = dir[side];
            const dq = q.clone().add(v(dc * f.s * 0.31, 0.2, dr * f.s * 0.31));
            box(dq.x, 0.18, dq.z, 0.14, 0.1, 0.14, OK, { opacity: o, glow: 0.8 });
            const rr = r + dr;
            const cc = c + dc;
            // Link to the facing door of the neighbour (drawn once, from the west/north side).
            if ((side === 'E' || side === 'S') && rr < 5 && cc < 5 && doorsOf[tpl[rr][cc]].includes(side === 'E' ? 'W' : 'N')) {
              const mid = q.clone().add(v(dc * f.s * 0.5, 0.22, dr * f.s * 0.5));
              box(mid.x, 0.18, mid.z, dc ? f.s * 0.38 : 0.05, 0.04, dr ? f.s * 0.38 : 0.05, GOLD, { opacity: o, glow: 0.7 });
            }
          }
        }));
        caption(L(lang, 'Türen = Knoten, Schritt = 1', 'doors = nodes, step = 1'), '#e8ecf4', 0.85, o);
        if (p > 0.45) caption(L(lang, 'Kinder = Ebene 1 → 186 Schritte', 'children = level 1 → 186 steps'), '#f2b544', 0.85, Math.min(seg(p, 0.45, 0.48), o), 1);
      } else {
        const g = ease(seg(p, 0.58, 0.85));
        const items = data.dists.map((d, i) => [d, i === 2 ? GOLD : BLUE, i === 2 ? '#f2b544' : '#6fb6ff', String(i)]);
        logBars(items, { x0: -4.2, gap: narrow() ? 0.95 : 0.85, scale: 0.3, grow: g, lang, top: !narrow() });
        label(L(lang, 'Ebene', 'level'), v(-5.4, 0.1, 0.9), '#8c96aa', 0.4, g);
        caption(L(lang, 'je Ebene: × 5 + 6', 'per level: × 5 + 6'), '#7cf29a', 0.85, seg(p, 0.6, 0.66));
        if (p > 0.8) caption(`${group(data.dists.at(-1), lang)}`, '#6fb6ff', 0.85, seg(p, 0.8, 0.86), 1);
      }
    }

    if (sceneKey === 'doors') {
      // Three floor plans: corridor h, corridor v, dead room x. Transit doors green, dead doors red.
      // Then my first example's door counts explode while the film's stay at 4.
      if (p < 0.5) {
        const o = Math.min(seg(p, 0.02, 0.1), 1 - seg(p, 0.45, 0.5));
        const names = ['h', 'v', 'x'];
        const transit = { h: 'EW', v: 'NS', x: '' };
        const doorCell = { N: [0, 2], E: [2, 4], S: [4, 2], W: [2, 0] };
        walls.material.opacity = o;
        names.forEach((name, i) => {
          const cx = (i - 1) * 3.2;
          const f = hallFrame(data.rooms[name].layout, 2.6, cx, 0);
          drawWalls(data.rooms[name].layout, f, { height: 0.5 });
          for (const [side, [r, c]] of Object.entries(doorCell)) {
            const q = f.pos(r, c);
            const good = transit[name].includes(side);
            box(q.x, 0, q.z, f.s * 0.8, good ? 0.08 : 0.5, f.s * 0.8, good ? OK : BAD, { opacity: o, glow: 0.8 });
          }
          label(name, v(cx, 0.2, 2.1), '#e8ecf4', 0.55, o);
        });
        caption(L(lang, 'grün: Durchgang · rot: Sackgasse', 'green: transit · red: dead end'), '#e8ecf4', 0.85, o);
      } else {
        const g = ease(seg(p, 0.52, 0.78));
        const wild = data.wild.map((n, i) => [n, BAD, '#ff8a7a', String(i)]);
        const film = data.wild.map((_, i) => [4, OK, '#7cf29a', null]);
        logBars(wild, { x0: -3.2, gap: 1.2, scale: 0.55, grow: g, lang, z: 0 });
        logBars(film, { x0: -3.2, gap: 1.2, scale: 0.55, grow: g, lang, z: -1.1, top: false, width: 0.5 });
        if (g > 0.95) {
          const x = -3.2 + 6 * 1.2;
          box(x, 0, 0, 0.7, 0.05, 0.7, BAD, { glow: 0.8 });
          label(L(lang, 'Speicher voll', 'out of memory'), v(x, 0.9, 0), '#ff8a7a', 0.42);
        }
        label(L(lang, 'Ebene', 'level'), v(-4.4, 0.1, 0.9), '#8c96aa', 0.4, g);
        caption(L(lang, 'erstes Beispiel: Türen ×5', 'first example: doors ×5'), '#ff8a7a', 0.85, seg(p, 0.55, 0.6));
        if (p > 0.66) caption(L(lang, 'Rätsel: ≤ 4, immer in der Mitte', 'puzzle: ≤ 4, always in the middle'), '#7cf29a', 0.85, seg(p, 0.66, 0.72), 1);
      }
    }

    if (sceneKey === 'part2') {
      // 23 lit stars in a ring; the 24th lights up in the middle of the scene.
      const last = seg(p, 0.5, 0.65);
      starRing(0, 1.4, 0, 3.6, (i) => (i < 23 ? 1 : last), t);
      box(0, 0, 0, 1.2, 0.25 + 0.6 * last, 1.2, last > 0.5 ? GOLD : SLAB, { glow: 0.2 + 0.6 * last });
      if (p > 0.2) caption('23 / 24', '#f2b544', 0.9, seg(p, 0.2, 0.28));
      if (p > 0.62) caption('24 / 24', '#7cf29a', 0.9, seg(p, 0.62, 0.7), 1);
    }

    if (sceneKey === 'real') {
      // Three bars on a log scale: hall width in cells, summaries computed, doors per summary.
      const g = ease(seg(p, 0.1, 0.55));
      const list = [
        [data.real.n ** (data.real.depth + 1), BAD, '#ff8a7a', L(lang, 'Felder breit', 'cells wide'), L(lang, 'breit', 'wide')],
        [data.real.summaries, OK, '#7cf29a', L(lang, 'Zusammenfassungen', 'summaries'), L(lang, 'Zus.', 'sum.')],
        [data.real.maxDoors, GOLD, '#f2b544', L(lang, 'Türen, höchstens', 'doors, at most'), L(lang, 'Türen', 'doors')],
      ];
      list.forEach(([n, color, css, name, short], i) => {
        const x = (i - 1) * (narrow() ? 3 : 2.6) + 0.9;
        const h = (narrow() ? 0.2 : 0.24) * Math.log10(n) * g + 0.05;
        box(x, 0, 0, 1.5, h, 1.5, color, { glow: 0.25 });
        if (h > 0.1) {
          const text = n > 1e9 ? L(lang, '6,1 · 10¹²', '6.1 · 10¹²') : group(n, lang);
          label(text, v(x, h + 0.6, 0), css, 0.7);
          if (narrow()) label(short, v(x, h + 1.15, 0), css, 0.45);
          else label(name, v(x, 0.1, 1.5), css, 0.5);
        }
      });
      if (p > 0.6) caption(L(lang, `${data.real.types} Typen · ${data.real.n} × ${data.real.n}`, `${data.real.types} types · ${data.real.n} × ${data.real.n}`), '#e8ecf4', 0.85, seg(p, 0.6, 0.66));
      if (p > 0.7) caption(L(lang, `≈ 0,2 s · ${data.real.perColumn} Schritte/Spalte`, `≈ 0.2 s · ${data.real.perColumn} steps/column`), '#7cf29a', 0.85, seg(p, 0.7, 0.76), 1);
    }

    walls.instanceMatrix.needsUpdate = true;
    trail.instanceMatrix.needsUpdate = true;
  }

  return { update };
}
