// Day 10 world: chambers of dark wall blocks, golden shelters, round robots.
// Breadth-first waves number the tiles, greedy and best pairings draw paths,
// a lockstep run replays the film's 13 instructions, and bars compare the
// state counts of blind search and A*.
// Everything is computed from (scene, progress, t) — no hidden state.

const OK = 0x7cf29a;
const BAD = 0xff5a5a;
const GOLD = 0xf2b544;
const BLUE = 0x6fb6ff;
const PURPLE = 0xc59bff;
const SLAB = 0x2a3142;
const GHOST = 0x8c96aa;
const ROBOT = [BLUE, PURPLE];

const clamp01 = (x) => Math.min(1, Math.max(0, x));
const ease = (x) => (x < 0.5 ? 2 * x * x : 1 - (-2 * x + 2) ** 2 / 2);
const seg = (p, a, b) => clamp01((p - a) / (b - a));

/** Breadth-first distances on a character grid from [r, c]: Map "r,c" -> steps. */
const bfs = (grid, [r0, c0]) => {
  const dist = new Map([[`${r0},${c0}`, 0]]);
  const queue = [[r0, c0]];
  for (let i = 0; i < queue.length; i++) {
    const [r, c] = queue[i];
    for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
      const k = `${r + dr},${c + dc}`;
      const ch = grid[r + dr]?.[c + dc];
      if (!ch || ch === '#' || dist.has(k)) continue;
      dist.set(k, dist.get(`${r},${c}`) + 1);
      queue.push([r + dr, c + dc]);
    }
  }
  return dist;
};

export function createWorld({ THREE, scene, camera, renderer, script }) {
  const { data } = script;
  const v = (x, y, z) => new THREE.Vector3(x, y, z);
  const lerpV = (a, b, k) => new THREE.Vector3().lerpVectors(a, b, k);
  const narrow = () => (renderer?.domElement.clientWidth ?? 1000) < 700;
  const L = (lang, de, en) => (lang === 'de' ? de : en);
  const group = (n, lang) => n.toLocaleString(lang === 'de' ? 'de-DE' : 'en-US');

  // ---- Stage ----
  scene.background = new THREE.Color(0x07090f);
  scene.fog = new THREE.Fog(0x07090f, 30, 80);
  scene.add(new THREE.HemisphereLight(0xc8d8ff, 0x10121a, 0.7));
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

  // ---- Pool: generic boxes (slabs, walls, paths, bars) ----
  const boxGeo = new THREE.BoxGeometry(1, 1, 1);
  boxGeo.translate(0, 0.5, 0);
  const boxes = Array.from({ length: 260 }, () => {
    const m = new THREE.Mesh(boxGeo, new THREE.MeshStandardMaterial({ roughness: 0.5, transparent: true }));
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
    m.scale.set(w, Math.max(0.001, h), d);
    m.material.color.setHex(color);
    m.material.emissive.setHex(color);
    m.material.emissiveIntensity = glow;
    m.material.opacity = opacity;
  };

  // ---- Pool: robots (body, head, visor) ----
  const bodyGeo = new THREE.CylinderGeometry(0.3, 0.36, 0.42, 24);
  bodyGeo.translate(0, 0.21, 0);
  const headGeo = new THREE.SphereGeometry(0.26, 24, 16);
  headGeo.translate(0, 0.62, 0);
  const visorGeo = new THREE.BoxGeometry(0.34, 0.09, 0.08);
  visorGeo.translate(0, 0.66, 0.22);
  const visorMat = new THREE.MeshStandardMaterial({ color: 0x111111, emissive: 0x9ff7ff, emissiveIntensity: 0.9 });
  const robots = Array.from({ length: 6 }, () => {
    const g = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ roughness: 0.35, metalness: 0.2 });
    for (const geo of [bodyGeo, headGeo]) {
      const m = new THREE.Mesh(geo, mat);
      m.castShadow = true;
      g.add(m);
    }
    g.add(new THREE.Mesh(visorGeo, visorMat));
    g.userData.mat = mat;
    g.visible = false;
    scene.add(g);
    return g;
  });
  let robotCount = 0;
  const robot = (pos, color, { glow = 0.2, hop = 0, face = 0 } = {}) => {
    if (robotCount >= robots.length) return;
    const g = robots[robotCount++];
    g.visible = true;
    g.position.copy(pos).add(v(0, hop, 0));
    g.rotation.set(0, face, 0);
    g.userData.mat.color.setHex(color);
    g.userData.mat.emissive.setHex(color);
    g.userData.mat.emissiveIntensity = glow;
  };

  // ---- Grids ----
  const CELL = 1;
  const SLAB_H = 0.12;
  /** Centre of tile (r, c) on the slab top, for a grid of R rows and C columns, shifted by off. */
  const cellPos = (r, c, R, C, off = v(0, 0, 0)) => v((c - (C - 1) / 2) * CELL, SLAB_H, (r - (R - 1) / 2) * CELL).add(off);
  /** Draw walls, path slabs and shelters. tint(r, c) may return { color, glow } for a path tile. */
  const drawGrid = (rows, { off = v(0, 0, 0), tint = () => null, homeGlow = () => 0.35 } = {}) => {
    const R = rows.length;
    const C = rows[0].length;
    for (let r = 0; r < R; r++) {
      for (let c = 0; c < C; c++) {
        const at = cellPos(r, c, R, C, off);
        const ch = rows[r][c];
        if (ch === '#') {
          box(at.x, 0, at.z, CELL * 0.96, 0.55, CELL * 0.96, 0x161b27, { glow: 0.02 });
          continue;
        }
        const t = tint(r, c);
        if (ch === 'S') {
          const g = homeGlow(r, c);
          box(at.x, 0, at.z, CELL * 0.9, SLAB_H, CELL * 0.9, t?.color ?? GOLD, { glow: g });
          // A small gate: two posts and a roof.
          for (const dx of [-0.36, 0.36]) box(at.x + dx, SLAB_H, at.z - 0.36, 0.08, 0.95, 0.08, GOLD, { glow: g });
          box(at.x, SLAB_H + 0.95, at.z - 0.36, 0.8, 0.08, 0.1, GOLD, { glow: g });
        } else {
          box(at.x, 0, at.z, CELL * 0.9, SLAB_H, CELL * 0.9, t?.color ?? SLAB, { glow: t?.glow ?? 0.06 });
        }
      }
    }
  };
  /** Robots of a map: [[r, c], ...] in reading order. */
  const robotsOf = (rows) => rows.flatMap((row, r) => [...row].flatMap((ch, c) => (ch === '@' ? [[r, c]] : [])));
  /** Position along a list of cells, k from 0 to cells.length - 1 (smooth). */
  const along = (cells, k, R, C, off) => {
    const i = Math.min(cells.length - 1, Math.floor(k));
    const j = Math.min(cells.length - 1, i + 1);
    return lerpV(cellPos(...cells[i], R, C, off), cellPos(...cells[j], R, C, off), ease(k - i));
  };
  /** A flat bar from tile a to tile b (neighbours), used to draw paths. */
  const link = (a, b, color, opacity = 1) => {
    const mid = lerpV(a, b, 0.5);
    const flat = Math.abs(a.z - b.z) < 1e-6;
    box(mid.x, SLAB_H, mid.z, flat ? CELL + 0.2 : 0.26, 0.1, flat ? 0.26 : CELL + 0.2, color, { opacity, glow: 0.7 });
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
  const SIDE = (x) => v(x, 0, 0.4); // picture a bit left, room for captions on the right
  const cams = {
    intro: [[v(-6, 9, 10), v(0, 0, 0)], [v(4, 9.5, 8.5), SIDE(2.4)]],
    task: [[v(2, 8, 7), SIDE(2)], [v(2.2, 8.5, 6.5), SIDE(2)]],
    bfs: [[v(3, 10, 8), SIDE(3)], [v(3, 10.5, 7.5), SIDE(3)]],
    greedy: [[v(2.6, 7.5, 7.5), SIDE(2.6)], [v(2.6, 8, 7), SIDE(2.6)]],
    queue: [[v(1.6, 5.5, 5.5), SIDE(1.6)], [v(1.6, 5.8, 5.2), SIDE(1.6)]],
    part2: [[v(3, 10, 8), SIDE(3)], [v(3, 10.5, 7.5), SIDE(3)]],
    stuck: [[v(2.4, 7, 7), SIDE(2.4)], [v(2.4, 7.4, 6.6), SIDE(2.4)]],
    astar: [[v(-2, 5, 12), v(1.4, 1.6, 0)], [v(2, 5.5, 11.5), v(1.6, 1.6, 0)]],
    real: [[v(-2, 5, 13), v(1.4, 1.6, 0)], [v(2, 5.5, 12.5), v(1.6, 1.6, 0)]],
    outro: [[v(0, 9, 8), v(0, 0, 0)], [v(3, 8, 8), v(0, 0, 0)]],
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

  const BM = data.broadcast;
  const BR = BM.length;
  const BC = BM[0].length;
  const isHome = (rows, [r, c]) => rows[r][c] === 'S';

  /** Draw the lockstep map with both robots at a fractional step k of data.states. */
  const lockstep = (k, t, { off = v(0, 0, 0) } = {}) => {
    const i = Math.min(data.states.length - 1, Math.floor(k));
    const j = Math.min(data.states.length - 1, i + 1);
    drawGrid(BM, { off, homeGlow: () => 0.3 });
    data.states[i].forEach((cell, n) => {
      const a = cellPos(...cell, BR, BC, off);
      const b = cellPos(...data.states[j][n], BR, BC, off);
      const moved = a.distanceTo(b) > 1e-6;
      const f = ease(k - i);
      const home = !moved && isHome(BM, cell);
      // A robot that cannot move shakes briefly against its wall.
      const nudge = !moved && j > i && f > 0 && f < 1 ? 0.05 * Math.sin(f * Math.PI * 4) : 0;
      robot(lerpV(a, b, f).add(v(nudge, 0, 0)), home ? OK : ROBOT[n], { glow: home ? 0.6 : 0.2, hop: moved ? 0.15 * Math.sin(f * Math.PI) : 0 });
    });
  };

  function update(sceneKey, p, { t, lang = 'de' }) {
    const [[fp, ft], [tp, tt]] = cams[sceneKey];
    const k = ease(p);
    const target = lerpV(ft, tt, k);
    const pos = lerpV(fp, tp, k);
    // Narrow screens show no side captions, so the picture needs no room for them.
    const sideX = (tg) => (tg.x > 1 ? tg.x : 0);
    const tall = ['astar', 'real'].includes(sceneKey);
    const shift = narrow() ? v(-(sideX(ft) * (1 - k) + sideX(tt) * k), tall ? -1.6 : 0, 0) : v(0, 0, 0);
    target.add(shift);
    pos.add(shift);
    const aspect = camera.aspect || 16 / 9;
    const small = narrow() ? 1.35 : 1; // phones: overlay and subtitles take more of the frame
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
    robotCount = 0;
    for (const s of labels) s.visible = false;
    for (const b of boxes) b.visible = false;
    for (const r of robots) r.visible = false;

    if (sceneKey === 'intro') {
      // The lockstep map; robots peek around, the shelters pulse.
      drawGrid(BM, { homeGlow: () => 0.3 + 0.25 * Math.sin(t * 3) });
      robotsOf(BM).forEach((cell, n) => robot(cellPos(...cell, BR, BC), ROBOT[n], { hop: 0.08 * Math.abs(Math.sin(t * 3 + n)), face: 0.5 * Math.sin(t + n) }));
      if (p > 0.6) caption(L(lang, 'Wer kommt wohin?', 'Who goes where?'), '#f2b544', 1, seg(p, 0.6, 0.68));
    }

    if (sceneKey === 'task') {
      // Robot 1 walks its 4 steps, then robot 2 its 2 steps.
      const M = data.region;
      const R = M.length;
      const C = M[0].length;
      const [w1, w2] = data.walks;
      const k1 = seg(p, 0.3, 0.6) * (w1.length - 1);
      const k2 = seg(p, 0.62, 0.78) * (w2.length - 1);
      const trail = (w, kk, color) => {
        for (let i = 0; i + 1 <= Math.floor(kk + 1e-9) && i + 1 < w.length; i++) link(cellPos(...w[i], R, C), cellPos(...w[i + 1], R, C), color, 0.8);
      };
      drawGrid(M, { homeGlow: () => 0.35 });
      trail(w1, k1, BLUE);
      trail(w2, k2, PURPLE);
      robot(along(w1, k1, R, C), k1 >= w1.length - 1 ? OK : BLUE, { glow: k1 >= w1.length - 1 ? 0.6 : 0.2 });
      robot(along(w2, k2, R, C), k2 >= w2.length - 1 ? OK : PURPLE, { glow: k2 >= w2.length - 1 ? 0.6 : 0.2 });
      const s1 = Math.floor(k1 + 1e-9);
      const s2 = Math.floor(k2 + 1e-9);
      if (p > 0.28) caption(p < 0.62 ? `${s1}` : `${s1} + ${s2} = ${s1 + s2}`, '#f2b544');
      if (p > 0.84) caption(L(lang, 'mehrere Karten: multiplizieren', 'several maps: multiply'), '#6fb6ff', 0.8, seg(p, 0.84, 0.9), 1);
    }

    if (sceneKey === 'bfs') {
      // Both robots of the lockstep map send out a wave of distances.
      const starts = robotsOf(BM);
      const dists = starts.map((s) => bfs(BM, s));
      const maxD = Math.max(...dists.flatMap((d) => [...d.values()]));
      const w = Math.floor(seg(p, 0.15, 0.7) * (maxD + 1) + 1e-9) - (p < 0.15 ? 1 : 0);
      const tint = (r, c) => {
        const n = dists.findIndex((d) => d.has(`${r},${c}`));
        const d = n < 0 ? Infinity : dists[n].get(`${r},${c}`);
        if (d > w) return null;
        return { color: d === w ? GOLD : ROBOT[n], glow: d === w ? 0.5 : 0.25 };
      };
      drawGrid(BM, { tint, homeGlow: () => 0.35 });
      starts.forEach((cell, n) => robot(cellPos(...cell, BR, BC), ROBOT[n]));
      dists.forEach((d) => {
        for (const [key, dd] of d) {
          if (dd > w || dd === 0) continue;
          const [r, c] = key.split(',').map(Number);
          const home = BM[r][c] === 'S';
          label(String(dd), cellPos(r, c, BR, BC).add(v(0, home ? 1.35 : 0.3, 0)), home ? '#7cf29a' : '#e8ecf4', home ? 0.55 : 0.4);
        }
      });
      if (p < 0.72) caption(L(lang, `Welle ${Math.max(0, w)}`, `wave ${Math.max(0, w)}`), '#f2b544');
      else caption(L(lang, 'Abstände: 3 und 6', 'distances: 3 and 6'), '#7cf29a');
    }

    if (sceneKey === 'greedy' || sceneKey === 'queue') {
      const row = sceneKey === 'greedy' ? data.corridor : data.queue;
      const M = ['#'.repeat(row.length), row, '#'.repeat(row.length)];
      const R = 3;
      const C = row.length;
      drawGrid(M, { homeGlow: () => 0.35 });
      const line = (a, b) => Array.from({ length: Math.abs(b - a) + 1 }, (_, i) => [1, a + Math.sign(b - a) * i]);
      const draw = (cells, color, opacity) => {
        for (let i = 0; i + 1 < cells.length; i++) link(cellPos(...cells[i], R, C).add(v(0, 0, 0)), cellPos(...cells[i + 1], R, C), color, opacity);
      };
      const lift = (cells, color, text, dz, css) => {
        const a = cellPos(...cells[0], R, C);
        const b = cellPos(...cells.at(-1), R, C);
        for (let i = 0; i + 1 < cells.length; i++) {
          const x = cellPos(...cells[i], R, C).add(v(0, 0.02, dz));
          const y = cellPos(...cells[i + 1], R, C).add(v(0, 0.02, dz));
          link(x, y, color, 0.85);
        }
        label(text, lerpV(a, b, 0.5).add(v(0, 1.25, dz)), css, 0.6);
      };
      if (sceneKey === 'greedy') {
        // Robots at columns 4 and 8, shelters at 1 and 6.
        const greedy = p < 0.5;
        const op = greedy ? seg(p, 0.12, 0.2) : seg(p, 0.5, 0.58);
        if (greedy) {
          if (op > 0) lift(line(4, 6), BAD, '2', -0.25, '#ff8a7a');
          if (p > 0.28) lift(line(8, 1), BAD, '7', 0.25, '#ff8a7a');
          robot(cellPos(1, 4, R, C), BLUE);
          robot(cellPos(1, 8, R, C), PURPLE);
          caption(p > 0.28 ? L(lang, 'gierig: 2 + 7 = 9', 'greedy: 2 + 7 = 9') : L(lang, 'nächster zuerst', 'nearest first'), '#ff8a7a');
        } else {
          const k = seg(p, 0.62, 0.85);
          lift(line(4, 1), OK, '3', -0.25, '#7cf29a');
          lift(line(8, 6), OK, '2', 0.25, '#7cf29a');
          robot(along(line(4, 1), k * 3, R, C), k >= 1 ? OK : BLUE, { glow: k >= 1 ? 0.6 : 0.2 });
          robot(along(line(8, 6), k * 2, R, C), k >= 1 ? OK : PURPLE, { glow: k >= 1 ? 0.6 : 0.2 });
          caption(L(lang, 'beste Zuordnung: 3 + 2 = 5', 'best pairing: 3 + 2 = 5'), '#7cf29a', 1, op);
        }
      } else {
        // #@@SS#: front robot (column 2) to the far shelter, then back robot (column 1) to the near one.
        const k1 = seg(p, 0.25, 0.5) * 2;
        const k2 = seg(p, 0.55, 0.8) * 2;
        robot(along(line(2, 4), k1, R, C), k1 >= 2 ? OK : PURPLE, { glow: k1 >= 2 ? 0.6 : 0.2 });
        robot(along(line(1, 3), k2, R, C), k2 >= 2 ? OK : BLUE, { glow: k2 >= 2 ? 0.6 : 0.2 });
        if (p < 0.25) caption(L(lang, 'Stau im Gang?', 'jam in the corridor?'), '#f2b544');
        else caption(`${Math.floor(k1 + 1e-9)} + ${Math.floor(k2 + 1e-9)} = ${Math.floor(k1 + 1e-9) + Math.floor(k2 + 1e-9)}`, k2 >= 2 ? '#7cf29a' : '#f2b544');
      }
    }

    if (sceneKey === 'part2') {
      // Replay the 13 instructions; the ticker shows what has been sent.
      const n = data.moves.length;
      const kk = seg(p, 0.2, 0.88) * n;
      lockstep(kk, t);
      const sent = Math.min(n, Math.ceil(kk - 1e-9));
      if (p < 0.2) caption(L(lang, 'allein: 3 + 6', 'alone: 3 + 6'), '#6fb6ff');
      else {
        caption(L(lang, `Befehl ${sent} von ${n}`, `command ${sent} of ${n}`), sent === n ? '#7cf29a' : '#f2b544');
        if (sent > 0) caption(data.moves.slice(0, sent), '#e8ecf4', 0.8, 1, 1);
      }
    }

    if (sceneKey === 'stuck') {
      // #@.S#.S@#: R R brings the left one home, L brings the right one home and pulls the left one out — forever.
      const row = data.stuck;
      const M = ['#'.repeat(row.length), row, '#'.repeat(row.length)];
      const R = 3;
      const C = row.length;
      const cycle = [[1, 7], [2, 7], [3, 7], [2, 6], [3, 7], [2, 6], [3, 7], [2, 6]];
      const kk = seg(p, 0.15, 0.9) * (cycle.length - 1);
      const i = Math.floor(kk);
      const j = Math.min(cycle.length - 1, i + 1);
      const f = ease(kk - i);
      drawGrid(M, { homeGlow: () => 0.35 });
      [0, 1].forEach((n) => {
        const a = cellPos(1, cycle[i][n], R, C);
        const b = cellPos(1, cycle[j][n], R, C);
        const at = f < 0.5 ? cycle[i][n] : cycle[j][n];
        const home = M[1][at] === 'S';
        robot(lerpV(a, b, f), home ? OK : ROBOT[n], { glow: home ? 0.6 : 0.2 });
      });
      const homes = [0, 1].filter((n) => M[1][(f < 0.5 ? cycle[i] : cycle[j])[n]] === 'S').length;
      if (p < 0.15) caption(L(lang, 'links → , rechts ←', 'left → , right ←'), '#f2b544');
      else caption(L(lang, `${homes} von 2 daheim`, `${homes} of 2 home`), homes === 2 ? '#7cf29a' : '#ff8a7a');
      if (p > 0.6) caption(L(lang, 'nie beide zugleich', 'never both at once'), '#ff8a7a', 0.9, seg(p, 0.6, 0.68), 1);
    }

    if (sceneKey === 'astar') {
      // Three bars on a log scale: all joint states, blind search (stopped), A*.
      const g = ease(seg(p, 0.1, 0.55));
      const all = data.real.tiles ** 12;
      const bars = [
        [all, GHOST, L(lang, '17¹² Zustände', '17¹² states'), '#8c96aa', L(lang, '≈ 5,8 · 10¹⁴', '≈ 5.8 · 10¹⁴'), L(lang, 'alle', 'all')],
        [data.real.bfsStates, BAD, L(lang, 'blind (abgebrochen)', 'blind (stopped)'), '#ff8a7a', `> ${group(data.real.bfsStates, lang)}`, 'blind'],
        [data.real.astarStates, OK, 'A*', '#7cf29a', group(data.real.astarStates, lang), 'A*'],
      ];
      bars.forEach(([n, color, name, css, text, short], i) => {
        if (i === 2 && p < 0.45) return;
        const x = (i - 1) * (narrow() ? 3 : 2.6) + 0.9;
        const h = (narrow() ? 0.14 : 0.2) * Math.log10(n) * (i === 2 ? ease(seg(p, 0.45, 0.7)) : g);
        box(x, 0, 0, 1.5, h, 1.5, color, { glow: 0.25 });
        if (h > 0.05) {
          label(text, v(x, h + 0.6, 0), css, 0.7);
          if (narrow()) label(short, v(x, h + 1.15, 0), css, 0.45);
          else label(name, v(x, 0.1, 1.5), css, 0.5);
        }
      });
      if (p > 0.72) caption(L(lang, 'h = größter Einzelabstand', 'h = largest single distance'), '#f2b544', 0.85);
    }

    if (sceneKey === 'real') {
      // Five bars: commands in lockstep per map (log scale), robot count below.
      const g = ease(seg(p, 0.12, 0.55));
      data.real.broadcast.forEach((n, i) => {
        const x = (i - 2) * 1.7;
        const h = (narrow() ? 0.9 : 1.2) * Math.log10(n) * g;
        const color = i === 4 ? GOLD : i % 2 ? PURPLE : BLUE;
        box(x, 0, 0, 1.1, h, 1.1, color, { glow: 0.25 });
        if (g > 0) {
          label(String(n), v(x, h + 0.7, 0), i === 4 ? '#f2b544' : '#e8ecf4', 0.75, g);
          label(L(lang, `${data.real.robots[i]} Rob.`, `${data.real.robots[i]} rob.`), v(x, h + 1.4, 0), '#8c96aa', 0.5, g);
        }
      });
      if (p > 0.6) caption(L(lang, 'Teile 1 + 2: ≈ 0,6 s', 'parts 1 + 2: ≈ 0.6 s'), '#7cf29a', 0.9, seg(p, 0.6, 0.68));
    }

    if (sceneKey === 'outro') {
      // Both robots home, the shelters pulse.
      drawGrid(BM, { homeGlow: () => 0.4 + 0.3 * Math.sin(t * 3) });
      data.states.at(-1).forEach((cell, n) => robot(cellPos(...cell, BR, BC), OK, { glow: 0.5 + 0.2 * Math.sin(t * 3 + n), hop: 0.1 * Math.abs(Math.sin(t * 3 + n)) }));
    }
  }

  return { update };
}
