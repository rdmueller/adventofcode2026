// Day 9 world: a board of slabs with wire pieces on top. Pieces are two arms
// from the centre to two sides; walls are dark blocks. Knowledge spreads in
// waves, a dead end spreads in red, nine loops flicker before one remains,
// and a chain whose ends touch shows the forbidden link.
// Everything is computed from (scene, progress, t) — no hidden state.

const OK = 0x7cf29a;
const BAD = 0xff5a5a;
const GOLD = 0xf2b544;
const BLUE = 0x6fb6ff;
const PURPLE = 0xc59bff;
const SLAB = 0x2a3142;
const GHOST = 0x8c96aa;

const clamp01 = (x) => Math.min(1, Math.max(0, x));
const ease = (x) => (x < 0.5 ? 2 * x * x : 1 - (-2 * x + 2) ** 2 / 2);
const seg = (p, a, b) => clamp01((p - a) / (b - a));

/** Piece -> sides it links: up, right, down, left. */
const SIDES = { '|': [0, 2], '-': [1, 3], F: [1, 2], 7: [2, 3], L: [0, 1], J: [0, 3] };

export function createWorld({ THREE, scene, camera, renderer, script }) {
  const { data } = script;
  const v = (x, y, z) => new THREE.Vector3(x, y, z);
  const lerpV = (a, b, k) => new THREE.Vector3().lerpVectors(a, b, k);
  const narrow = () => (renderer?.domElement.clientWidth ?? 1000) < 700;
  const L = (lang, de, en) => (lang === 'de' ? de : en);
  const group = (n, lang) => n.toLocaleString(lang === 'de' ? 'de-DE' : 'en-US');

  // ---- Stage ----
  scene.background = new THREE.Color(0x07090f);
  scene.fog = new THREE.Fog(0x07090f, 26, 70);
  scene.add(new THREE.HemisphereLight(0xc8d8ff, 0x10121a, 0.7));
  const sun = new THREE.DirectionalLight(0xfff2dc, 1.2);
  sun.position.set(-6, 14, 8);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14 });
  scene.add(sun);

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
    new THREE.PlaneGeometry(140, 140),
    new THREE.MeshStandardMaterial({ color: 0x0d1018, roughness: 0.95 }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.02;
  floor.receiveShadow = true;
  scene.add(floor);

  // ---- Pools: generic boxes (slabs, walls, arms, bars) and joints ----
  const boxGeo = new THREE.BoxGeometry(1, 1, 1);
  boxGeo.translate(0, 0.5, 0);
  const boxes = Array.from({ length: 220 }, () => {
    const m = new THREE.Mesh(boxGeo, new THREE.MeshStandardMaterial({ roughness: 0.5, transparent: true }));
    m.castShadow = true;
    m.receiveShadow = true;
    m.visible = false;
    scene.add(m);
    return m;
  });
  let boxCount = 0;
  /** Box with its bottom centre at (x, y, z). rotY in radians. */
  const box = (x, y, z, w, h, d, color, { opacity = 1, glow = 0.15, rotY = 0 } = {}) => {
    if (boxCount >= boxes.length || opacity <= 0.01) return;
    const m = boxes[boxCount++];
    m.visible = true;
    m.position.set(x, y, z);
    m.rotation.set(0, rotY, 0);
    m.scale.set(w, Math.max(0.001, h), d);
    m.material.color.setHex(color);
    m.material.emissive.setHex(color);
    m.material.emissiveIntensity = glow;
    m.material.opacity = opacity;
  };
  const jointGeo = new THREE.CylinderGeometry(0.15, 0.15, 0.2, 20);
  jointGeo.translate(0, 0.1, 0);
  const joints = Array.from({ length: 50 }, () => {
    const m = new THREE.Mesh(jointGeo, new THREE.MeshStandardMaterial({ roughness: 0.35, transparent: true }));
    m.castShadow = true;
    m.visible = false;
    scene.add(m);
    return m;
  });
  let jointCount = 0;

  // ---- Board geometry ----
  const CELL = 1.2;
  const SLAB_H = 0.16;
  const rowsOf = (b) => b.length;
  const colsOf = (b) => b[0].length;
  /** Centre of tile (r, c) on the slab top, for a board of R rows and C columns. */
  const cellPos = (r, c, R, C) => v((c - (C - 1) / 2) * CELL, SLAB_H, (r - (R - 1) / 2) * CELL);
  const DIR = [v(0, 0, -1), v(1, 0, 0), v(0, 0, 1), v(-1, 0, 0)];

  const slab = (pos, color = SLAB, opacity = 1, glow = 0.08) =>
    box(pos.x, 0, pos.z, CELL * 0.94, SLAB_H, CELL * 0.94, color, { opacity, glow });
  const wall = (pos) => box(pos.x, 0, pos.z, CELL * 0.94, 0.9, CELL * 0.94, 0x141823, { glow: 0.02 });
  /** One arm from the tile centre towards side d (length 0..1 of half a tile). */
  const arm = (pos, d, color, { opacity = 1, glow = 0.35, len = 1, y = 0 } = {}) => {
    const half = (CELL / 2) * len;
    const mid = pos.clone().add(DIR[d].clone().multiplyScalar(half / 2));
    const along = d % 2 === 1;
    box(mid.x, pos.y + y, mid.z, along ? half : 0.22, 0.16, along ? 0.22 : half, color, { opacity, glow });
  };
  const piece = (ch, pos, color, { opacity = 1, glow = 0.35, y = 0 } = {}) => {
    if (!SIDES[ch] || opacity <= 0.01) return;
    for (const d of SIDES[ch]) arm(pos, d, color, { opacity, glow, y });
    if (jointCount < joints.length) {
      const m = joints[jointCount++];
      m.visible = true;
      m.position.copy(pos).add(v(0, y - 0.02, 0));
      m.material.color.setHex(color);
      m.material.emissive.setHex(color);
      m.material.emissiveIntensity = glow;
      m.material.opacity = opacity;
    }
  };
  /** A red cross lying on a tile edge. */
  const cross = (pos, opacity = 1) => {
    for (const a of [Math.PI / 4, -Math.PI / 4]) box(pos.x, pos.y + 0.25, pos.z, 0.9, 0.12, 0.14, BAD, { opacity, glow: 0.7, rotY: a });
  };

  /** Draw a board: walls, slabs and the pieces chosen by pick(r, c, ch) -> [piece, color, opts] | null. */
  const drawBoard = (b, pick, slabColor = () => SLAB) => {
    const R = rowsOf(b);
    const C = colsOf(b);
    for (let r = 0; r < R; r++) {
      for (let c = 0; c < C; c++) {
        const pos = cellPos(r, c, R, C);
        if (b[r][c] === '#') {
          wall(pos);
          continue;
        }
        slab(pos, slabColor(r, c));
        const got = pick(r, c, b[r][c]);
        if (got) piece(got[0], pos, got[1], got[2]);
      }
    }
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
    const big = (narrow() ? 1.5 : 1) * size;
    s.scale.set(0.8 * big * tex.userData.aspect, 0.8 * big, 1);
    s.position.copy(pos);
    s.visible = true;
  };

  // ---- Camera ----
  camera.setViewOffset(1000, 1000, 0, -150, 1000, 1000);
  camera.updateProjectionMatrix();
  const C0 = v(0, 0, 0);
  const SIDE = v(2.2, 0, 0.6); // picture a bit left, room for captions on the right
  const cams = {
    intro: [[v(-7, 9, 10), C0], [v(3, 10, 9), SIDE]],
    task: [[v(2.2, 9, 8), SIDE], [v(2.2, 10.5, 8.5), SIDE]],
    waves: [[v(2.2, 10.5, 8.5), SIDE], [v(2.6, 11, 8), SIDE]],
    cost: [[v(-3, 8.5, 12.5), v(1.6, 0.6, 0.4)], [v(3, 9.5, 12.5), v(2.2, 0.8, 0.4)]],
    deadend: [[v(1.6, 7, 6.5), v(1.6, 0, 0.4)], [v(1.6, 7.5, 6), v(1.6, 0, 0.4)]],
    part2: [[v(2.2, 10.5, 8.5), SIDE], [v(2.2, 11, 7.5), SIDE]],
    search: [[v(2.2, 11, 7.5), SIDE], [v(2.6, 10, 8.5), SIDE]],
    real: [[v(-2, 5, 12), v(1.4, 1.4, 0)], [v(2, 5.5, 11.5), v(1.6, 1.4, 0)]],
    outro: [[v(0, 9, 8), C0], [v(3, 8, 8), C0]],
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

  const B = data.board;
  const R = rowsOf(B);
  const C = colsOf(B);
  const loop = data.loops[0];
  const cellRC = (x) => [Math.floor(x / C), x % C];
  const givenAt = (r, c) => B[r][c] !== '.' && B[r][c] !== '#';
  const maxWave = Math.max(...data.wave.flatMap((row) => [...row].filter((ch) => ch !== '.').map(Number)));
  // Base prices, as in the solution.
  const BASE = { '|': 2, '-': 3, F: 5, 7: 7, L: 11, J: 13 };
  const factor = (r, c) => 1 + r + 1000 * c;

  function update(sceneKey, p, { t, lang = 'de' }) {
    const [[fp, ft], [tp, tt]] = cams[sceneKey];
    const k = ease(p);
    const target = lerpV(ft, tt, k);
    const pos = lerpV(fp, tp, k);
    // Narrow screens show no side captions, so the picture needs no room for them.
    const sideX = (tg) => (tg.x > 1 ? tg.x : 0);
    const tall = ['cost', 'real'].includes(sceneKey);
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
    jointCount = 0;
    for (const s of labels) s.visible = false;
    for (const b of boxes) b.visible = false;
    for (const j of joints) j.visible = false;

    if (sceneKey === 'intro') {
      // The loop is laid piece by piece along its order.
      const shown = Math.round(data.order.length * seg(p, 0.15, 0.8));
      const on = new Set(data.order.slice(0, shown));
      drawBoard(B, (r, c) => (on.has(r * C + c) ? [loop[r][c], givenAt(r, c) ? OK : GOLD, { glow: 0.4 }] : null));
      if (p > 0.82) caption(L(lang, 'Was gehört in die Lücken?', 'What fills the gaps?'), '#f2b544', 1, seg(p, 0.82, 0.9));
    }

    if (sceneKey === 'task') {
      if (p < 0.4) {
        // The six pieces on a row of slabs.
        const a = seg(p, 0.08, 0.2);
        const row = ['|', '-', 'F', '7', 'L', 'J'];
        row.forEach((ch, i) => {
          const at = v((i - 2.5) * 1.5, SLAB_H, 0);
          slab(at, SLAB, a);
          piece(ch, at, i < 2 ? BLUE : PURPLE, { opacity: a });
        });
        caption(L(lang, '2 Geraden, 4 Ecken', '2 straights, 4 corners'), '#c59bff', 1, a);
      } else if (p < 0.68) {
        // A link needs a partner: left points right; right answers (green) or not (red).
        const ok = p < 0.54;
        const left = v(-0.6, SLAB_H, 0);
        const right = v(0.6, SLAB_H, 0);
        slab(left);
        slab(right);
        piece('-', left, BLUE);
        piece(ok ? '7' : '|', right, ok ? OK : BAD, { glow: 0.5 });
        caption(ok ? L(lang, '→ ← passt', '→ ← fits') : L(lang, '→ | passt nicht', '→ | does not fit'), ok ? '#7cf29a' : '#ff8a7a');
      } else {
        // My board: two walls, one given corner, the rest unknown.
        const a = seg(p, 0.68, 0.76);
        drawBoard(B, (r, c, ch) => (givenAt(r, c) ? [ch, OK, { glow: 0.5, opacity: a }] : null));
        caption(L(lang, `${R} × ${C}, 2 Wände, 1 Stück`, `${R} × ${C}, 2 walls, 1 piece`), '#7cf29a', 1, a);
      }
    }

    if (sceneKey === 'waves') {
      // Round w reveals the tiles of wave w; the newest wave glows.
      const w = Math.min(maxWave, Math.floor(seg(p, 0.12, 0.75) * (maxWave + 1)));
      drawBoard(B, (r, c, ch) => {
        const wv = data.wave[r][c];
        if (wv === '.' || Number(wv) > w) return null;
        if (givenAt(r, c)) return [ch, OK, { glow: 0.5 }];
        const fresh = Number(wv) === w && p < 0.78;
        return [data.known[r][c], fresh ? GOLD : BLUE, { glow: fresh ? 0.6 + 0.3 * Math.sin(t * 6) : 0.3 }];
      }, (r, c) => (p > 0.8 && data.known[r][c] === '.' ? 0x3d4660 : SLAB));
      if (p < 0.78) caption(L(lang, `Welle ${w} von ${maxWave}`, `wave ${w} of ${maxWave}`), '#f2b544');
      else {
        const open = data.known.join('').split('').filter((ch) => ch === '.').length;
        caption(L(lang, `${open} Felder offen`, `${open} tiles open`), '#8c96aa');
        // Mark the open tiles with a question mark.
        for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) {
          if (data.known[r][c] === '.') label('?', cellPos(r, c, R, C).add(v(0, 0.35, 0)), '#8c96aa', 0.42, seg(p, 0.8, 0.86));
        }
      }
    }

    if (sceneKey === 'cost') {
      // Each known piece rises on a column whose height follows its cost.
      const g = ease(seg(p, 0.15, 0.55));
      const top = BASE.J * factor(R - 1, C - 1);
      for (let r = 0; r < R; r++) {
        for (let c = 0; c < C; c++) {
          const at = cellPos(r, c, R, C);
          const ch = data.known[r][c];
          if (B[r][c] === '#') { wall(at); continue; }
          if (ch === '.') { slab(at, 0x3d4660, 0.6); continue; }
          const h = 0.05 + 2.4 * g * (BASE[ch] * factor(r, c)) / top;
          box(at.x, 0, at.z, CELL * 0.8, h, CELL * 0.8, c % 2 ? BLUE : PURPLE, { opacity: 0.85, glow: 0.2 });
          piece(ch, at.clone().setY(h), givenAt(r, c) ? OK : GOLD, { glow: 0.4 });
        }
      }
      const tags = [[0, 0], [R - 1, 0], [0, C - 1]];
      const a = seg(p, 0.55, 0.65);
      for (const [r, c] of tags) {
        const ch = data.known[r][c];
        const h = 0.05 + 2.4 * g * (BASE[ch] * factor(r, c)) / top;
        label(`×${group(factor(r, c), lang)}`, cellPos(r, c, R, C).add(v(0, h + 0.8, 0)), '#f2b544', 0.6, a);
      }
      if (p > 0.2) caption(L(lang, 'Zeile +1 · Spalte +1000', 'row +1 · column +1000'), '#6fb6ff', 0.9);
      if (p > 0.78) caption(`= ${group(data.cost1, lang)}`, '#7cf29a', 1.1, seg(p, 0.78, 0.85), 1);
    }

    if (sceneKey === 'deadend') {
      // Both top corners have no piece from the start; the emptiness spreads to the row below.
      const D = data.deadend;
      const DR = rowsOf(D);
      const DC = colsOf(D);
      // Rounds in which the lists go empty: both top corners, then the tiles below them, then the middle.
      const rounds = [[[0, 0], [0, 2]], [[1, 0], [1, 2]], [[1, 1]]];
      const done = p > 0.3 ? 1 + Math.floor(seg(p, 0.3, 0.75) * (rounds.length - 1) + 1e-9) : 0;
      const dead = new Set(rounds.slice(0, done).flat().map(([r, c]) => r * DC + c));
      for (let r = 0; r < DR; r++) {
        for (let c = 0; c < DC; c++) {
          const at = cellPos(r, c, DR, DC).add(v(1.6, 0, 0.4)).setY(SLAB_H);
          if (D[r][c] === '#') { wall(at); continue; }
          const isDead = dead.has(r * DC + c);
          slab(at, isDead ? BAD : SLAB, 1, isDead ? 0.35 + 0.15 * Math.sin(t * 5) : 0.08);
          label(isDead ? '0' : '6', at.clone().add(v(0, 0.35, 0)), isDead ? '#ff8a7a' : '#8c96aa', 0.42);
        }
      }
      if (p < 0.3) caption(L(lang, 'obere Ecken: nur 1 Seite frei', 'top corners: only 1 side free'), '#f2b544', 0.9);
      else caption(L(lang, 'leer steckt an', 'empty is contagious'), '#ff8a7a');
    }

    if (sceneKey === 'part2') {
      // Nine loops without the given corner, then the one that keeps it.
      const one = p > 0.62;
      const i = one ? 0 : Math.min(8, Math.floor(seg(p, 0.12, 0.6) * 9));
      const show = data.loops[i];
      drawBoard(B, (r, c) => {
        if (one) return [show[r][c], givenAt(r, c) ? OK : GOLD, { glow: givenAt(r, c) ? 0.6 + 0.3 * Math.sin(t * 5) : 0.4 }];
        return p > 0.1 ? [show[r][c], BLUE, { glow: 0.3 }] : null;
      });
      if (!one && p > 0.1) caption(L(lang, `Schleife ${i + 1} von 9`, `loop ${i + 1} of 9`), '#6fb6ff');
      if (one) caption(L(lang, 'mit Ecke: genau 1', 'with corner: exactly 1'), '#7cf29a', 1, seg(p, 0.62, 0.7));
    }

    if (sceneKey === 'search') {
      // Part 1's rim (blue), then a chain whose two ends touch: the closing link is forbidden.
      const [i0, i1] = data.early;
      const chain = data.order.slice(i0, i1 + 1);
      const grow = seg(p, 0.45, 0.72) * chain.length;
      const inChain = new Map(chain.map((x, j) => [x, j]));
      drawBoard(B, (r, c, ch) => {
        const j = inChain.get(r * C + c);
        if (j !== undefined && j < grow) return [loop[r][c], GOLD, { glow: 0.5 }];
        if (givenAt(r, c)) return [ch, OK, { glow: 0.4 }];
        if (data.known[r][c] !== '.') return [data.known[r][c], BLUE, { glow: 0.25, opacity: p > 0.45 ? 0.35 : 1 }];
        return null;
      });
      if (p > 0.74) {
        const [ra, ca] = cellRC(chain[0]);
        const [rb, cb] = cellRC(chain.at(-1));
        const a = cellPos(ra, ca, R, C);
        const b = cellPos(rb, cb, R, C);
        const mid = lerpV(a, b, 0.5);
        const o = seg(p, 0.74, 0.8);
        box(mid.x, SLAB_H, mid.z, ra === rb ? CELL : 0.22, 0.16, ra === rb ? 0.22 : CELL, BAD, { opacity: 0.6 * o, glow: 0.6 });
        cross(mid, o);
      }
      if (p < 0.45) caption(L(lang, 'offen · an · aus', 'open · on · off'), '#6fb6ff');
      else if (p < 0.74) caption(L(lang, 'Kette wächst', 'chain grows'), '#f2b544');
      else caption(L(lang, 'Enden Nachbarn → aus', 'ends adjacent → off'), '#ff8a7a', 0.9);
    }

    if (sceneKey === 'real') {
      // Three bars on a log scale: deduced, left open, guesses.
      const g = ease(seg(p, 0.1, 0.5));
      const bars = [
        [data.real.deduced, BLUE, L(lang, 'geschlossen', 'deduced'), '#6fb6ff'],
        [data.real.open, GHOST, L(lang, 'offen', 'open'), '#8c96aa'],
        [data.real.guesses, GOLD, L(lang, 'geraten', 'guessed'), '#f2b544'],
      ];
      bars.forEach(([n, color, name, css], i) => {
        const x = (i - 1) * 2.2;
        const h = (narrow() ? 0.65 : 0.9) * Math.log10(n) * g;
        box(x, 0, 0, 1.5, h, 1.5, color, { glow: 0.25 });
        if (g > 0) {
          label(group(n, lang), v(x, h + 0.7, 0), css, 0.6, g);
          label(name, v(x, h + 1.35, 0), css, 0.42, g);
        }
      });
      if (p > 0.15) caption(`${data.real.size} × ${data.real.size}`, '#c59bff');
      if (p > 0.7) caption(L(lang, '2. Lösung: keine', '2nd solution: none'), '#7cf29a', 0.9, 1, 1);
    }

    if (sceneKey === 'outro') {
      // The finished loop with a pulse running around it.
      const n = data.order.length;
      const head = (t * 6) % n;
      const rank = new Map(data.order.map((x, j) => [x, j]));
      drawBoard(B, (r, c) => {
        const j = rank.get(r * C + c);
        const dist = (head - j + n) % n;
        const glow = 0.3 + 0.9 * Math.max(0, 1 - dist / 4);
        return [loop[r][c], givenAt(r, c) ? OK : GOLD, { glow }];
      });
    }
  }

  return { update };
}
