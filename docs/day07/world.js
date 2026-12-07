// Day 7 world: a dark map board with pins. Clues are drawn as links between pins:
// an offset is a straight arrow, a midpoint a line through the middle pin.
// Scenes show the note, the traps of reading it as a dictionary, knowledge
// spreading round by round (backwards too), a pair that only fits together,
// the real-note numbers as bars, and an exact third.
// Everything is computed from (scene, progress, t) — no hidden state.

const OK = 0x7cf29a;
const BAD = 0xff5a5a;
const GOLD = 0xf2b544;
const BLUE = 0x6fb6ff;
const PURPLE = 0xc59bff;
const PAPER = 0xffe6a8;
const GHOST = 0x8c96aa;

const clamp01 = (x) => Math.min(1, Math.max(0, x));
const ease = (x) => (x < 0.5 ? 2 * x * x : 1 - (-2 * x + 2) ** 2 / 2);
const seg = (p, a, b) => clamp01((p - a) / (b - a));
const hex = (c) => `#${c.toString(16).padStart(6, '0')}`;

export function createWorld({ THREE, scene, camera, renderer, script }) {
  const { data } = script;
  const v = (x, y, z) => new THREE.Vector3(x, y, z);
  const lerpV = (a, b, k) => new THREE.Vector3().lerpVectors(a, b, k);
  const narrow = () => (renderer?.domElement.clientWidth ?? 1000) < 700;
  const L = (lang, de, en) => (lang === 'de' ? de : en);

  // ---- Map frames: puzzle coordinates (y up) -> board (x right, -z up) ----
  // Affine (sx may differ from sy): midpoints stay midpoints, lines stay lines.
  const frame = (cx, cy, sx, sy = sx) => ([x, y]) => v((x - cx) * sx, 0, -(y - cy) * sy);
  const NOTE = frame(200, 145, 0.052, 0.07);
  const RING = frame(8, 10, 0.9, 1.6);
  const THIRDS = frame(0.5, 1, 3.6, 2.4);
  const notePos = (name) => NOTE(data.places[name].at);
  const ringPos = (name) => RING(data.ringPlaces[name]);
  const FOG = v(5.4, 0, -3.0); // where STONE and FOG circle each other
  const fogPos = (i, t) => FOG.clone().add(v(Math.cos(t * 0.9 + i * Math.PI) * 0.9, 0, Math.sin(t * 0.9 + i * Math.PI) * 0.5));

  // ---- Stage ----
  scene.background = new THREE.Color(0x07090f);
  scene.fog = new THREE.Fog(0x07090f, 24, 60);
  scene.add(new THREE.HemisphereLight(0xc8d8ff, 0x10121a, 0.6));
  const key = new THREE.DirectionalLight(0xfff2dc, 1.2);
  key.position.set(-6, 14, 8);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12 });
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
    new THREE.MeshStandardMaterial({ color: 0x0d1018, roughness: 0.95 }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.02;
  floor.receiveShadow = true;
  scene.add(floor);

  // The map board: dark paper with a faint grid.
  const BW = 15;
  const BH = 9;
  const boardTex = canvasTex(1500, 900, (g) => {
    g.fillStyle = '#1a1e28';
    g.fillRect(0, 0, 1500, 900);
    g.strokeStyle = 'rgba(160,180,220,0.13)';
    g.lineWidth = 2;
    for (let x = 0; x <= 1500; x += 50) {
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x, 900);
      g.stroke();
    }
    for (let y = 0; y <= 900; y += 50) {
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(1500, y);
      g.stroke();
    }
    g.strokeStyle = 'rgba(242,181,68,0.35)';
    g.lineWidth = 6;
    g.strokeRect(10, 10, 1480, 880);
  });
  const board = new THREE.Mesh(
    new THREE.PlaneGeometry(BW, BH),
    new THREE.MeshStandardMaterial({ map: boardTex, roughness: 0.9 }),
  );
  board.rotation.x = -Math.PI / 2;
  board.receiveShadow = true;
  scene.add(board);

  // ---- Pins: a cone pointing down with a ball on top ----
  const coneGeo = new THREE.ConeGeometry(0.12, 0.7, 14);
  coneGeo.rotateX(Math.PI);
  coneGeo.translate(0, 0.35, 0);
  const headGeo = new THREE.SphereGeometry(0.22, 20, 14);
  headGeo.translate(0, 0.8, 0);
  const pins = Array.from({ length: 8 }, () => {
    const mat = new THREE.MeshStandardMaterial({ roughness: 0.35, transparent: true });
    const group = new THREE.Group();
    for (const geo of [coneGeo, headGeo]) {
      const m = new THREE.Mesh(geo, mat);
      m.castShadow = true;
      group.add(m);
    }
    group.visible = false;
    scene.add(group);
    return { group, mat };
  });
  let pinCount = 0;
  const pin = (pos, color, { opacity = 1, glow = 0.4, scale = 1, lift = 0 } = {}) => {
    if (pinCount >= pins.length || opacity <= 0.01) return;
    const { group, mat } = pins[pinCount++];
    group.visible = true;
    group.position.copy(pos).add(v(0, lift, 0));
    group.scale.setScalar(scale);
    mat.color.setHex(color);
    mat.emissive.setHex(color);
    mat.emissiveIntensity = glow;
    mat.opacity = opacity;
  };

  // ---- Links (rods on the board) ----
  const rodGeo = new THREE.CylinderGeometry(1, 1, 1, 8, 1, true);
  rodGeo.translate(0, 0.5, 0);
  rodGeo.rotateX(Math.PI / 2);
  const rods = Array.from({ length: 12 }, () => {
    const m = new THREE.Mesh(rodGeo, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }));
    m.visible = false;
    scene.add(m);
    return m;
  });
  let rodCount = 0;
  const link = (a, b, color, opacity = 0.8, width = 0.05) => {
    if (rodCount >= rods.length || opacity <= 0.01) return;
    const m = rods[rodCount++];
    const pa = a.clone().setY(0.06);
    const pb = b.clone().setY(0.06);
    m.visible = true;
    m.position.copy(pa);
    m.lookAt(pb);
    m.scale.set(width, width, Math.max(1e-3, pa.distanceTo(pb)));
    m.material.color.setHex(color);
    m.material.opacity = opacity;
  };
  const growLink = (a, b, color, k, opacity = 0.8) => k > 0 && link(a, lerpV(a, b, k), color, opacity);

  // ---- Bars for the real-note numbers ----
  const barGeo = new THREE.BoxGeometry(1.4, 1, 1.4);
  barGeo.translate(0, 0.5, 0);
  const bars = [GHOST, BLUE, OK].map((c) => {
    const m = new THREE.Mesh(barGeo, new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.25, roughness: 0.5 }));
    m.castShadow = true;
    m.visible = false;
    scene.add(m);
    return m;
  });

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
  const labels = Array.from({ length: 30 }, () => {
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
    const big = (narrow() ? 1.6 : 1) * size;
    s.scale.set(0.8 * big * tex.userData.aspect, 0.8 * big, 1);
    s.position.copy(pos);
    s.visible = true;
  };
  /** Name tag above a pin. */
  const tag = (pos, text, color = '#ffffff', opacity = 1, size = 0.55) =>
    label(text, pos.clone().add(v(0, 1.45, 0)), color, size, opacity);

  // ---- Camera ----
  camera.setViewOffset(1000, 1000, 0, -150, 1000, 1000);
  camera.updateProjectionMatrix();
  const C0 = v(0, 0, 0);
  const SIDE = v(1.6, 0, 0); // board a bit left, room for captions on the right
  const cams = {
    intro: [[v(-6, 10, 8), C0], [v(0, 11, 7.5), C0]],
    task: [[v(0, 11, 7.5), C0], [v(1.6, 11.5, 6.5), SIDE]],
    trap: [[v(1.6, 11.5, 6.5), SIDE], [v(2.2, 11.5, 6), v(2.2, 0, 0)]],
    propagate: [[v(2, 11.5, 6.5), SIDE], [v(1.6, 12, 6), SIDE]],
    part2: [[v(0, 10, 7.5), C0], [v(1.6, 9.5, 6.5), SIDE]],
    system: [[v(1.6, 9.5, 6.5), SIDE], [v(1.6, 9.5, 6), SIDE]],
    numbers: [[v(-3, 6, 12), v(0, 1.2, 0)], [v(2, 6.5, 12), v(1.6, 1.2, 0)]],
    traps: [[v(0, 10, 6.5), v(0, 0, 0.6)], [v(1.6, 10, 6), v(1.6, 0, 0.6)]],
    outro: [[v(0, 11, 7), C0], [v(4, 9, 8), C0]],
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

  // Clue slips floating above the board (intro, task).
  const slips = (lines, t, opacity) => {
    if (narrow()) return; // on phones the title already fills the top of the frame
    lines.forEach((line, i) => {
      const y = 2.9 - i * 0.45;
      const sway = Math.sin(t * 0.8 + i * 1.3) * 0.25;
      label(line, v(-0.5 + sway, y, -1.5 + i * 0.25), '#ffe6a8', narrow() ? 0.4 : 0.5, opacity);
    });
  };

  // The note's places with their discovery round; HILL is never described.
  const noteNames = Object.keys(data.places);

  function update(sceneKey, p, { t, lang = 'de' }) {
    const [[fp, ft], [tp, tt]] = cams[sceneKey];
    const k = ease(p);
    const target = lerpV(ft, tt, k);
    const pos = lerpV(fp, tp, k);
    // Narrow screens show no side captions, so the picture needs no room for them.
    const sideX = (tg) => (tg.x > 1 ? tg.x : 0);
    // Phones get two-line subtitles: scenes with pins near the bottom aim lower, so the picture sits higher.
    const low = ['numbers', 'traps'].includes(sceneKey);
    const shift = narrow() ? v(-(sideX(ft) * (1 - k) + sideX(tt) * k), low ? -0.5 : 0, low ? 0.7 : 0) : v(0, 0, 0);
    target.add(shift);
    pos.add(shift);
    const aspect = camera.aspect || 16 / 9;
    const small = narrow() ? 1.3 : 1; // phones: overlay and subtitles take more of the frame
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
    pinCount = 0;
    rodCount = 0;
    for (const s of labels) s.visible = false;
    for (const x of pins) x.group.visible = false;
    for (const r of rods) r.visible = false;
    for (const b of bars) b.visible = false;
    board.visible = sceneKey !== 'numbers';
    const bob = (i) => 0.08 * Math.sin(t * 2 + i);

    if (sceneKey === 'intro') {
      slips(data.note, t, seg(p, 0.15, 0.4));
      noteNames.forEach((n, i) => pin(notePos(n), GHOST, { opacity: 0.35, lift: 0.4 + bob(i) }));
      if (p > 0.6) caption(L(lang, 'Wo liegt KEY?', 'Where is KEY?'), '#f2b544', 1, seg(p, 0.6, 0.7));
    }

    if (sceneKey === 'task') {
      // The three kinds, one after the other.
      const a = seg(p, 0.15, 0.3);
      const b = seg(p, 0.35, 0.55);
      const c = seg(p, 0.6, 0.8);
      const mill = notePos('MILL');
      const oak = notePos('OAK');
      const well = notePos('WELL');
      const hill = notePos('HILL');
      if (a > 0) {
        pin(mill, OK, { opacity: a, lift: (1 - a) * 2 });
        tag(mill, 'MILL 100,200', '#7cf29a', a);
      }
      if (b > 0) {
        growLink(mill, oak, BLUE, b);
        pin(oak, BLUE, { opacity: b });
        tag(oak, 'OAK +40,-20', '#6fb6ff', b);
      }
      if (c > 0) {
        growLink(mill, hill, PURPLE, c, 0.7);
        pin(well, PURPLE, { opacity: c });
        pin(hill, GHOST, { opacity: 0.5 * c });
        tag(well, 'WELL', '#c59bff', c);
        tag(hill, 'HILL ?', '#8c96aa', c);
      }
      const kind = p < 0.33 ? 'at' : p < 0.58 ? 'from' : 'between';
      if (p > 0.15) caption(kind, kind === 'at' ? '#7cf29a' : kind === 'from' ? '#6fb6ff' : '#c59bff');
    }

    if (sceneKey === 'trap') {
      const mill = notePos('MILL');
      const well = notePos('WELL');
      const hill = notePos('HILL');
      pin(mill, OK);
      tag(mill, 'MILL', '#7cf29a');
      // 1) WELL is described twice
      const a = seg(p, 0.15, 0.3);
      if (a > 0) {
        link(mill, well, BLUE, 0.8 * a);
        link(mill, hill, PURPLE, 0.6 * a);
        pin(well, GOLD, { glow: 0.6 + 0.4 * Math.sin(t * 6) });
        tag(well, '2× WELL', '#f2b544', a);
      }
      // 2) HILL has no line of its own
      const b = seg(p, 0.42, 0.55);
      if (b > 0) {
        pin(hill, GHOST, { opacity: 0.55 });
        tag(hill, L(lang, 'HILL: keine Zeile', 'HILL: no line'), '#8c96aa', b);
      }
      // 3) STONE and FOG only describe each other
      const c = seg(p, 0.68, 0.8);
      if (c > 0) {
        const s0 = fogPos(0, t);
        const s1 = fogPos(1, t);
        pin(s0, BAD, { opacity: c, glow: 0.5 });
        pin(s1, BAD, { opacity: c, glow: 0.5 });
        link(s0, s1, BAD, 0.7 * c);
        tag(s0, 'STONE', '#ff8a7a', c, 0.45);
        tag(s1, 'FOG', '#ff8a7a', c, 0.45);
      }
      if (p > 0.15) {
        const text = p < 0.42 ? L(lang, 'Fehler: doppelt beschrieben', 'error: described twice')
          : p < 0.68 ? L(lang, '303 Orte ohne Zeile', '303 places without a line')
          : L(lang, 'Kreis ohne Anker', 'circle without an anchor');
        caption(text, p < 0.42 ? '#ff8a7a' : '#d8dde8');
      }
    }

    if (sceneKey === 'propagate') {
      // Round r lights up during its window; links show which clue solved whom.
      const lit = (r) => seg(p, 0.12 + r * 0.22, 0.24 + r * 0.22);
      const known = (n) => lit(data.places[n].round);
      const P = (n) => notePos(n);
      // Clues used: OAK<-MILL, WELL<-MILL (offset), KEY<-OAK,WELL (midpoint), HILL<-MILL,WELL (backwards)
      growLink(P('MILL'), P('OAK'), BLUE, known('OAK'));
      growLink(P('MILL'), P('WELL'), BLUE, known('WELL'));
      growLink(P('OAK'), P('WELL'), PURPLE, known('KEY'), 0.7);
      growLink(P('WELL'), P('HILL'), GOLD, known('HILL'), 0.8);
      for (const n of noteNames) {
        const kn = known(n);
        const isKey = n === 'KEY' && kn >= 1;
        const color = kn >= 1 ? (isKey ? GOLD : n === 'HILL' ? GOLD : OK) : GHOST;
        pin(P(n), color, { opacity: 0.4 + 0.6 * kn, glow: isKey ? 1.1 : 0.45, scale: isKey ? 1.3 : 1, lift: (1 - kn) * 0.5 });
        const at = data.places[n].at.join(',');
        if (kn > 0.5 || data.places[n].round === 0) tag(P(n), `${n} ${at}`, hex(color), 1, 0.5);
        else tag(P(n), `${n} ?`, '#8c96aa', 0.8, 0.5);
      }
      for (const [i, n] of data.decoys.entries()) {
        const s = fogPos(i, t);
        pin(s, GHOST, { opacity: 0.4 });
        tag(s, `${n} ?`, '#8c96aa', 0.8, 0.45);
      }
      const round = p < 0.34 ? 0 : p < 0.56 ? 1 : 2;
      const text = round === 0 ? L(lang, 'Start: MILL', 'start: MILL')
        : round === 1 ? L(lang, 'Runde 1: OAK, WELL', 'round 1: OAK, WELL')
        : p < 0.8 ? L(lang, 'Runde 2: KEY, HILL', 'round 2: KEY, HILL')
        : 'KEY → 170,170';
      caption(text, round === 2 && p >= 0.8 ? '#f2b544' : '#7cf29a');
      if (p > 0.6 && p < 0.8) caption('HILL = 2·WELL − MILL', '#f2b544', 0.85, 1, 1);
    }

    if (sceneKey === 'part2' || sceneKey === 'system') {
      const solving = sceneKey === 'system' ? ease(seg(p, 0.45, 0.65)) : 0;
      const chest = sceneKey === 'system' ? ease(seg(p, 0.7, 0.82)) : 0;
      const lantern = ringPos('LANTERN');
      // Unknown pins wander around their true place until the system pins them down.
      const wander = (n, i) => ringPos(n).add(v(Math.sin(t * 1.1 + i * 2) * 1.2, 0, Math.cos(t * 0.9 + i) * 0.8));
      const at = (n, i, k) => lerpV(wander(n, i), ringPos(n), k);
      const gate = at('GATE', 0, solving);
      const tower = at('TOWER', 1, solving);
      const chestPos = at('CHEST', 2, chest);
      link(gate, tower, PURPLE, 0.7);
      link(tower, gate, BLUE, 0.35, 0.09);
      link(gate, chestPos, BLUE, 0.4 + 0.4 * chest);
      pin(lantern, OK);
      tag(lantern, 'LANTERN 10,10', '#7cf29a');
      pin(gate, solving >= 1 ? OK : GHOST, { opacity: 0.5 + 0.5 * solving, lift: 0.4 * (1 - solving) });
      pin(tower, solving >= 1 ? OK : GHOST, { opacity: 0.5 + 0.5 * solving, lift: 0.4 * (1 - solving) });
      pin(chestPos, chest >= 1 ? GOLD : GHOST, { opacity: 0.5 + 0.5 * chest, glow: chest >= 1 ? 1.1 : 0.4, scale: chest >= 1 ? 1.3 : 1 });
      const name = (n, k) => (k >= 1 ? `${n} ${data.ringPlaces[n].join(',')}` : `${n} ?`);
      tag(gate, name('GATE', solving), solving >= 1 ? '#7cf29a' : '#8c96aa');
      tag(tower, name('TOWER', solving), solving >= 1 ? '#7cf29a' : '#8c96aa');
      tag(chestPos, name('CHEST', chest), chest >= 1 ? '#f2b544' : '#8c96aa');
      if (sceneKey === 'part2') {
        if (p > 0.45) caption(L(lang, 'nie nur 1 Unbekannte', 'never just 1 unknown'), '#ff8a7a');
      } else if (p < 0.45) {
        caption('G + T = 20,20', '#c59bff', 1, 1, 0);
        caption('G − T = 4,2', '#6fb6ff', 1, 1, 1);
      } else if (p < 0.7) {
        caption('T = 8,9 · G = 12,11', '#7cf29a');
      } else caption('CHEST → 4,11', '#f2b544', 1.2);
    }

    if (sceneKey === 'numbers') {
      const r = data.real;
      const values = [r.names, r.propagated, r.system];
      const names = [L(lang, 'Orte', 'places'), L(lang, 'Ausbreitung', 'propagation'), L(lang, 'Gleichungen', 'equations')];
      const colors = ['#c0c8d8', '#6fb6ff', '#7cf29a'];
      values.forEach((val, i) => {
        const g = ease(seg(p, 0.12 + i * 0.2, 0.3 + i * 0.2));
        const h = Math.max(0.01, (val / r.names) * 4 * g);
        const b = bars[i];
        b.visible = true;
        b.position.set((i - 1) * 2.6, 0, 0);
        b.scale.set(1, h, 1);
        if (g > 0) {
          label(String(g >= 1 ? val : Math.round((val * g) / 25) * 25), // steps of 25: few textures
             v((i - 1) * 2.6, h + 1.1, 0), colors[i], 0.8, g);
          label(names[i], v((i - 1) * 2.6, h + 0.45, 0), colors[i], 0.5, g);
        }
      });
      if (p > 0.75) caption(L(lang, '< 0,2 s', '< 0.2 s'), '#d8dde8');
    }

    if (sceneKey === 'traps') {
      // M is the midpoint of P and Q, Q the midpoint of M and R -> M = (2P + R) / 3.
      const P = THIRDS([0, 0]);
      const R = THIRDS([1, 2]);
      const M = THIRDS([1 / 3, 2 / 3]);
      const Q = THIRDS([2 / 3, 4 / 3]);
      const k1 = seg(p, 0.12, 0.3);
      pin(P, OK);
      tag(P, 'P 0,0', '#7cf29a');
      pin(R, OK);
      tag(R, 'R 1,2', '#7cf29a');
      growLink(P, R, PURPLE, k1, 0.5);
      const k2 = ease(seg(p, 0.3, 0.5));
      if (k2 > 0) {
        pin(M, GOLD, { opacity: k2, glow: 0.9 });
        pin(Q, PURPLE, { opacity: k2 });
        tag(M, 'M 1/3,2/3', '#f2b544', k2);
        tag(Q, 'Q 2/3,4/3', '#c59bff', k2, 0.45);
      }
      if (p > 0.55) caption(L(lang, 'exakte Brüche', 'exact fractions'), '#f2b544');
      if (p > 0.7) caption(L(lang, 'Widerspruch → Fehler', 'contradiction → error'), '#ff8a7a', 0.85, 1, 1);
    }

    if (sceneKey === 'outro') {
      noteNames.forEach((n, i) => {
        const glow = 0.35 + Math.max(0, Math.sin(t * 2.2 - i * 0.9));
        pin(notePos(n), n === 'KEY' ? GOLD : OK, { glow, scale: n === 'KEY' ? 1.3 : 1 });
      });
      link(notePos('MILL'), notePos('OAK'), BLUE, 0.5);
      link(notePos('MILL'), notePos('WELL'), BLUE, 0.5);
      link(notePos('OAK'), notePos('WELL'), PURPLE, 0.5);
      link(notePos('WELL'), notePos('HILL'), GOLD, 0.5);
      tag(notePos('KEY'), 'KEY', '#f2b544');
    }
  }

  return { update };
}
