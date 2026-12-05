// Day 5 world: a quirky calculator on a dark desk. Its display starts at 0; each key
// changes the number in its own way. Later scenes show the breadth-first search as a
// tree of numbers and, for part 2, as a field of all values the display can hold.
// Everything is computed from (scene, progress) — no hidden state.

const OK = 0x7cf29a;
const BAD = 0xff5a5a;
const GOLD = 0xf2b544;

const clamp01 = (x) => Math.min(1, Math.max(0, x));
const ease = (x) => (x < 0.5 ? 2 * x * x : 1 - (-2 * x + 2) ** 2 / 2);
const seg = (p, a, b) => clamp01((p - a) / (b - a));

// ---- The calculator's rules (small Number version of solutions/day05/solve.js) ----

/** '[2->5]' -> { kind, a, b } */
export const parseKey = (tok) => {
  let m;
  if ((m = /^\[(\d+)\]$/.exec(tok))) return { kind: 'append', a: m[1] };
  if ((m = /^\[\*(\d+)\]$/.exec(tok))) return { kind: 'mul', a: Number(m[1]) };
  if ((m = /^\[\/(\d+)\]$/.exec(tok))) return { kind: 'div', a: Number(m[1]) };
  if ((m = /^\[(\d+)->(\d+)\]$/.exec(tok))) return { kind: 'swap', a: m[1], b: m[2] };
  if (tok === '[oct]') return { kind: 'oct' };
  if (tok === '[bksp]') return { kind: 'bksp' };
  throw new Error(`unknown key ${tok}`);
};

export const press = (v, key) => {
  switch (key.kind) {
    case 'append': return Number(v === 0 ? key.a : `${v}${key.a}`);
    case 'mul': return v * key.a;
    case 'div': return Math.floor(v / key.a);
    case 'swap': return Number(String(v).replaceAll(key.a, key.b));
    case 'oct': return Number(v.toString(8));
    default: return Math.floor(v / 10);
  }
};

/** Breadth-first layers: layers[d] = values first seen after d presses. */
export const layersOf = (keys, max, presses = Infinity) => {
  const seen = new Set([0]);
  const layers = [[0]];
  while (layers.length <= presses) {
    const next = [];
    for (const v of layers.at(-1))
      for (const k of keys) {
        const w = press(v, k);
        if (w <= max && !seen.has(w)) {
          seen.add(w);
          next.push(w);
        }
      }
    if (!next.length) break;
    layers.push(next);
  }
  return layers;
};

/** Search tree with crossed-out duplicates: [{ value, depth, parent, dup }]. */
export const treeOf = (keys, presses) => {
  const seen = new Set([0]);
  const nodes = [{ value: 0, depth: 0, parent: -1, dup: false }];
  let layer = [0];
  for (let d = 1; d <= presses; d++) {
    const next = [];
    for (const idx of layer)
      for (const k of keys) {
        const value = press(nodes[idx].value, k);
        const dup = seen.has(value);
        seen.add(value);
        nodes.push({ value, depth: d, parent: idx, dup });
        if (!dup) next.push(nodes.length - 1);
      }
    layer = next;
  }
  return nodes;
};

const keyText = (tok) =>
  tok.replace(/^\[|\]$/g, '').replace('*', '×').replace('/', '÷').replace('->', '→').replace('bksp', '⌫');

export function createWorld({ THREE, scene, camera, renderer, script }) {
  const { data } = script;
  const part1Keys = data.part1.map(parseKey);
  const tree = treeOf(part1Keys, 3);
  const grid2 = layersOf(part1Keys, 99);
  const grid4 = layersOf(part1Keys, 9999);
  const v = (x, y, z) => new THREE.Vector3(x, y, z);
  const lerpV = (a, b, k) => new THREE.Vector3().lerpVectors(a, b, k);
  const narrow = () => (renderer?.domElement.clientWidth ?? 1000) < 700;

  // ---- Stage: a dark desk ----
  scene.background = new THREE.Color(0x0b0d10);
  scene.fog = new THREE.Fog(0x0b0d10, 24, 55);
  scene.add(new THREE.HemisphereLight(0xd0e0ff, 0x14100a, 0.6));
  const lamp = new THREE.SpotLight(0xfff0d8, 70, 45, 0.8, 0.5, 1.4);
  lamp.position.set(-2, 13, 5);
  lamp.castShadow = true;
  lamp.shadow.mapSize.set(1024, 1024);
  scene.add(lamp, lamp.target);

  const canvasTex = (w, h, draw) => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    draw(c.getContext('2d'));
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  };

  const deskTex = canvasTex(256, 256, (g) => {
    g.fillStyle = '#1b1e24';
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 400; i++) {
      g.fillStyle = `rgba(255,255,255,${0.015 + ((i * 13) % 7) / 400})`;
      g.fillRect((i * 97) % 256, (i * 57) % 256, 2, 2);
    }
  });
  deskTex.wrapS = deskTex.wrapT = THREE.RepeatWrapping;
  deskTex.repeat.set(10, 10);
  const desk = new THREE.Mesh(new THREE.PlaneGeometry(90, 90), new THREE.MeshStandardMaterial({ map: deskTex, roughness: 0.9 }));
  desk.rotation.x = -Math.PI / 2;
  desk.receiveShadow = true;
  scene.add(desk);

  // ---- Calculator ----
  const calc = new THREE.Group();
  scene.add(calc);
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(3.6, 0.35, 4.8),
    new THREE.MeshStandardMaterial({ color: 0x3a3f4a, roughness: 0.5, metalness: 0.2 }),
  );
  body.position.y = 0.175;
  body.castShadow = true;
  calc.add(body);

  const screenCanvas = document.createElement('canvas');
  screenCanvas.width = 768;
  screenCanvas.height = 224;
  const screenTex = new THREE.CanvasTexture(screenCanvas);
  screenTex.colorSpace = THREE.SRGBColorSpace;
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 0.875), new THREE.MeshBasicMaterial({ map: screenTex }));
  screen.rotation.x = -Math.PI / 2;
  screen.position.set(0, 0.36, -1.6);
  calc.add(screen);
  let screenKey = '';
  const display = (text, { digits = 0, state = 0 } = {}) => {
    const key = `${text}|${digits}|${state}`;
    if (key === screenKey) return;
    screenKey = key;
    const g = screenCanvas.getContext('2d');
    g.fillStyle = state < 0 ? '#3a1414' : '#0f1f14';
    g.fillRect(0, 0, 768, 224);
    g.font = 'bold 150px "JetBrains Mono", monospace';
    g.textAlign = 'right';
    g.textBaseline = 'middle';
    const cell = g.measureText('8').width;
    if (digits) {
      // Ghost cells show how many digits the display can hold.
      g.fillStyle = 'rgba(124,242,154,0.10)';
      g.fillText('8'.repeat(digits), 724, 118);
      g.strokeStyle = 'rgba(124,242,154,0.35)';
      g.lineWidth = 4;
      g.strokeRect(724 - digits * cell - 12, 22, digits * cell + 24, 184);
    }
    g.fillStyle = state < 0 ? '#ff7a6a' : '#8dffb0';
    g.fillText(text, 724, 118);
    screenTex.needsUpdate = true;
  };

  const keyGeo = new THREE.BoxGeometry(0.95, 0.22, 0.75);
  const labelGeo = new THREE.PlaneGeometry(0.9, 0.7);
  const keyTexCache = new Map();
  const keyTex = (text) => {
    if (!keyTexCache.has(text))
      keyTexCache.set(
        text,
        canvasTex(256, 192, (g) => {
          g.fillStyle = '#e9e4da';
          g.fillRect(0, 0, 256, 192);
          g.fillStyle = '#1d1f24';
          g.textAlign = 'center';
          g.textBaseline = 'middle';
          g.font = `bold ${text.length > 3 ? 70 : 96}px "JetBrains Mono", "DejaVu Sans", monospace`;
          g.fillText(text, 128, 100);
        }),
      );
    return keyTexCache.get(text);
  };
  const keys = Array.from({ length: 6 }, (_, i) => {
    const grp = new THREE.Group();
    const cap = new THREE.Mesh(keyGeo, new THREE.MeshStandardMaterial({ color: 0xe9e4da, roughness: 0.6, emissive: 0x000000 }));
    cap.castShadow = true;
    const top = new THREE.Mesh(labelGeo, new THREE.MeshBasicMaterial({ map: keyTex('?') }));
    top.rotation.x = -Math.PI / 2;
    top.position.y = 0.111;
    grp.add(cap, top);
    grp.position.set(((i % 3) - 1) * 1.1, 0.45, -0.25 + Math.floor(i / 3) * 1.05);
    calc.add(grp);
    return { grp, cap, top, text: '?' };
  });
  /** Show the given key tokens; press = index of the key held down (glow k in [0,1]). */
  const setKeys = (tokens, pressed = -1, glow = 0) => {
    keys.forEach((k, i) => {
      const tok = tokens[i];
      k.grp.visible = Boolean(tok);
      if (!tok) return;
      const text = keyText(tok);
      if (k.text !== text) {
        k.text = text;
        k.top.material.map = keyTex(text);
        k.top.material.needsUpdate = true;
      }
      const down = i === pressed ? glow : 0;
      k.grp.position.y = 0.45 - 0.09 * down;
      k.cap.material.emissive.setHex(GOLD);
      k.cap.material.emissiveIntensity = 0.7 * down;
    });
  };

  // ---- Text sprites ----
  const texCache = new Map();
  const textTexture = (text, color) => {
    const key = `${text}|${color}`;
    if (!texCache.has(key)) {
      texCache.set(
        key,
        canvasTex(512, 128, (g) => {
          let px = 72;
          g.font = `bold ${px}px "JetBrains Mono", "DejaVu Sans", monospace`;
          while (g.measureText(text).width > 440 && px > 30) {
            px -= 4;
            g.font = `bold ${px}px "JetBrains Mono", "DejaVu Sans", monospace`;
          }
          const w = Math.min(496, g.measureText(text).width + 64);
          g.fillStyle = 'rgba(10,10,16,0.82)';
          g.beginPath();
          g.roundRect(256 - w / 2, 8, w, 112, 28);
          g.fill();
          g.fillStyle = color;
          g.textAlign = 'center';
          g.textBaseline = 'middle';
          g.fillText(text, 256, 68);
        }),
      );
      if (texCache.size > 80) {
        const [oldKey, old] = texCache.entries().next().value;
        texCache.delete(oldKey);
        old.dispose();
      }
    }
    return texCache.get(key);
  };
  const labels = Array.from({ length: 28 }, () => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false, depthTest: false }));
    s.renderOrder = 10;
    s.visible = false;
    scene.add(s);
    return s;
  });
  let labelCount = 0;
  const label = (text, pos, color = '#f2b544', size = 1, opacity = 1) => {
    if (labelCount >= labels.length) return;
    const s = labels[labelCount++];
    const tex = textTexture(text, color);
    if (s.material.map !== tex) {
      s.material.map = tex;
      s.material.needsUpdate = true;
    }
    s.material.opacity = opacity;
    const big = (narrow() ? 1.4 : 1) * size;
    s.scale.set(3.2 * big, 0.8 * big, 1);
    s.position.copy(pos);
    s.visible = true;
  };

  // ---- Tree nodes and links (pooled) ----
  const discGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.16, 32);
  const discs = Array.from({ length: 24 }, () => {
    const m = new THREE.Mesh(discGeo, new THREE.MeshStandardMaterial({ roughness: 0.4, transparent: true, emissive: 0x000000 }));
    m.castShadow = true;
    m.visible = false;
    scene.add(m);
    return m;
  });
  let discCount = 0;
  const disc = (pos, color, opacity = 1, glow = 0.3) => {
    if (discCount >= discs.length) return;
    const m = discs[discCount++];
    m.visible = true;
    m.position.copy(pos);
    m.material.color.setHex(color);
    m.material.emissive.setHex(color);
    m.material.emissiveIntensity = glow;
    m.material.opacity = opacity;
  };
  const rodGeo = new THREE.CylinderGeometry(1, 1, 1, 8, 1, true);
  rodGeo.translate(0, 0.5, 0);
  rodGeo.rotateX(Math.PI / 2);
  const rods = Array.from({ length: 30 }, () => {
    const m = new THREE.Mesh(rodGeo, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }));
    m.visible = false;
    scene.add(m);
    return m;
  });
  let rodCount = 0;
  const rod = (a, b, color, k = 1, opacity = 0.8, width = 0.035) => {
    if (k <= 0 || rodCount >= rods.length) return;
    const m = rods[rodCount++];
    m.visible = true;
    m.position.copy(a);
    m.lookAt(b);
    m.scale.set(width, width, Math.max(1e-3, a.distanceTo(b) * k));
    m.material.color.setHex(color);
    m.material.opacity = opacity;
  };

  // Tree layout: rows by depth, children spread evenly per row.
  const ROW = 1.75;
  const treePos = (() => {
    const byDepth = [];
    tree.forEach((n, i) => (byDepth[n.depth] ??= []).push(i));
    const pos = [];
    byDepth.forEach((row, d) => {
      const gap = d === 3 ? 1.3 : 1.7;
      row.forEach((idx, j) => (pos[idx] = v((j - (row.length - 1) / 2) * gap, 0.1, -2.6 + d * ROW)));
    });
    return pos;
  })();

  // ---- Value field for part 2 (instanced tiles) ----
  const layerColour = (d, total) => new THREE.Color().setHSL(0.36 - 0.36 * (d / Math.max(1, total - 1)), 0.75, 0.55);
  const makeField = (side, cell) => {
    const geo = new THREE.BoxGeometry(cell * 0.86, 1, cell * 0.86);
    geo.translate(0, 0.5, 0);
    const mesh = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ roughness: 0.5, transparent: true, opacity: 0.8 }), side * side);
    mesh.visible = false;
    scene.add(mesh);
    return { mesh, side, cell, state: '' };
  };
  const field2 = makeField(10, 1);
  const field4 = makeField(100, 0.12);
  const numbersTex = canvasTex(1024, 1024, (g) => {
    g.fillStyle = 'rgba(0,0,0,0)';
    g.clearRect(0, 0, 1024, 1024);
    g.fillStyle = '#d8dde8';
    g.font = 'bold 44px "JetBrains Mono", monospace';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (let n = 0; n < 100; n++) g.fillText(String(n), (n % 10) * 102.4 + 51.2, Math.floor(n / 10) * 102.4 + 51.2);
  });
  const numbers = new THREE.Mesh(
    new THREE.PlaneGeometry(10, 10),
    new THREE.MeshBasicMaterial({ map: numbersTex, transparent: true, depthWrite: false }),
  );
  numbers.rotation.x = -Math.PI / 2;
  numbers.position.y = 0.4;
  numbers.material.depthTest = false;
  numbers.renderOrder = 5;
  numbers.visible = false;
  scene.add(numbers);
  const dummy = new THREE.Object3D();
  const dim = new THREE.Color(0x2a2f3a);
  /** Light up layers 0..shown-1 (partial last layer by fraction). */
  const drawField = (f, layers, shown) => {
    f.mesh.visible = true;
    const full = Math.floor(shown);
    const frac = shown - full;
    const key = `${full}|${Math.round(frac * 20)}`;
    if (f.state === key) return;
    f.state = key;
    const layerOf = new Map();
    layers.forEach((row, d) => row.forEach((val) => layerOf.set(val, d)));
    const half = (f.side * f.cell) / 2;
    for (let n = 0; n < f.side * f.side; n++) {
      const d = layerOf.get(n);
      const lit = d !== undefined && (d < full || (d === full && frac > 0));
      const h = lit ? (d < full ? 1 : ease(frac)) : 0;
      dummy.position.set(-half + (n % f.side + 0.5) * f.cell, 0.01, -half + (Math.floor(n / f.side) + 0.5) * f.cell);
      dummy.scale.set(1, 0.04 + h * (f.side > 10 ? 0.35 : 0.3), 1);
      dummy.updateMatrix();
      f.mesh.setMatrixAt(n, dummy.matrix);
      f.mesh.setColorAt(n, lit ? layerColour(d, layers.length) : dim);
    }
    f.mesh.instanceMatrix.needsUpdate = true;
    f.mesh.instanceColor.needsUpdate = true;
  };
  const countUpTo = (layers, shown) =>
    layers.slice(0, Math.ceil(shown)).reduce((s, row) => s + row.length, 0);

  // ---- Key-press sequences on the calculator ----
  const L = (lang, de, en) => (lang === 'de' ? de : en);
  /** Play examples one after another: show `from`, press the key, show the result. */
  const examples = (list, p, p0, p1, { digits = 0 } = {}) => {
    const n = list.length;
    const x = clamp01((p - p0) / (p1 - p0)) * n;
    const i = Math.min(n - 1, Math.floor(x));
    const local = x - i;
    const ex = list[i];
    const tokens = [...new Set(list.map((e) => e.key))];
    const k = tokens.indexOf(ex.key);
    const glow = local > 0.3 && local < 0.55 ? Math.sin(((local - 0.3) / 0.25) * Math.PI) : 0;
    setKeys(tokens, k, glow);
    let text = String(ex.from);
    let state = 0;
    if (p >= p0 && local >= 0.45) {
      if (ex.blocked) state = local < 0.8 ? -1 : 0;
      else if (ex.raw && local < 0.68) text = ex.raw;
      else text = String(ex.to);
    }
    display(text, { digits, state });
    const arrow = local >= 0.45 && p >= p0;
    const caption = `${ex.from} ${keyText(ex.key)} → ${arrow ? (ex.raw && local < 0.68 ? ex.raw : ex.to) : '…'}`;
    return { caption, ex, local, arrow };
  };

  // ---- Camera ----
  camera.setViewOffset(1000, 1000, 0, -150, 1000, 1000);
  camera.updateProjectionMatrix();
  const CALC = v(0, 0.3, -1.0);
  const cams = {
    intro: [[v(-6, 6, 8), CALC], [v(0, 8.5, 6.5), CALC]],
    keys: [[v(0, 10.5, 6.2), CALC], [v(0.6, 10.3, 6.2), CALC]],
    task: [[v(0, 10.5, 6.2), CALC], [v(-0.6, 10.3, 6.2), CALC]],
    bfs: [[v(0, 15.5, 8), v(0, 0, -0.3)], [v(0, 15, 8), v(0, 0, -0.3)]],
    traps: [[v(0, 10.5, 6.2), CALC], [v(0.6, 10.3, 6.2), CALC]],
    part2: [[v(0, 10.5, 6.2), CALC], [v(-0.6, 10.3, 6.2), CALC]],
    grid: [[v(0, 19.5, 8), v(0, 0, 0.5)], [v(0, 19, 8), v(0, 0, 0.5)]],
    fixpoint: [[v(0, 23, 9), v(0, 0, 0.8)], [v(0, 23.5, 9), v(0, 0, 0.8)]],
    outro: [[v(0, 8.5, 6.5), CALC], [v(5, 9.5, 8), CALC]],
  };
  const CAP_Y = 1.8;

  function update(sceneKey, p, { t, lang = 'de' }) {
    labelCount = discCount = rodCount = 0;
    for (const m of [...labels, ...discs, ...rods]) m.visible = false;
    field2.mesh.visible = field4.mesh.visible = numbers.visible = false;
    calc.visible = ['intro', 'keys', 'task', 'traps', 'part2', 'outro'].includes(sceneKey);
    const capPos = v(0, 0.9, -2.75);
    const sidePos = v(3.9, 0.6, 0.6);

    if (sceneKey === 'intro') {
      const tokens = data.keys.map((e) => e.key);
      const i = Math.floor(t * 1.5) % tokens.length;
      setKeys(tokens, p > 0.3 ? i : -1, p > 0.3 ? Math.max(0, Math.sin(t * 1.5 * Math.PI)) : 0);
      display('0');
    }

    if (sceneKey === 'keys') {
      const { caption, arrow } = examples(data.keys, p, 0.08, 0.98);
      label(caption, capPos, arrow ? '#7cf29a' : '#f2b544', 0.9);
    }

    if (sceneKey === 'task') {
      // Run through all 27 three-press sequences; count the distinct results.
      const seqs = [];
      for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) for (let c = 0; c < 3; c++) seqs.push([a, b, c]);
      const x = seg(p, 0.15, 0.92) * seqs.length;
      const i = Math.min(seqs.length - 1, Math.floor(x));
      const local = x - i;
      const seq = seqs[i];
      const step = Math.min(2, Math.floor(local * 3));
      let val = 0;
      for (let s = 0; s <= (p < 0.15 ? -1 : step); s++) val = press(val, part1Keys[seq[s]]);
      setKeys(data.part1, p < 0.15 ? -1 : seq[step], p < 0.15 ? 0 : Math.sin((local * 3 - step) * Math.PI));
      display(String(val));
      const seen = new Set([0]);
      // Distinct values among all sequences seen so far (including their prefixes).
      for (let j = 0; j <= (p < 0.15 ? -1 : i); j++) {
        let w = 0;
        for (let s = 0; s < 3; s++) {
          if (j === i && s > step) break;
          w = press(w, part1Keys[seqs[j][s]]);
          seen.add(w);
        }
      }
      const seqText = `${L(lang, 'Folge', 'sequence')} ${p < 0.15 ? 0 : i + 1}/27`;
      const numText = `${seen.size} ${L(lang, 'Zahlen', 'numbers')}`;
      if (narrow()) label(numText, capPos, seen.size === 8 && p > 0.9 ? "#7cf29a" : "#f2b544", 0.85);
      else {
        label(seqText, capPos, '#f2b544', 0.85);
        label(numText, sidePos, seen.size === 8 && p > 0.9 ? '#7cf29a' : '#d8dde8', 0.8);
      }
    }

    if (sceneKey === 'bfs') {
      // Layer d appears in its own window; duplicates turn red and fade.
      const appear = (d) => seg(p, 0.06 + (d - 1) * 0.24, 0.24 + (d - 1) * 0.24);
      tree.forEach((n, i) => {
        const k = n.depth === 0 ? 1 : ease(appear(n.depth));
        if (k <= 0) return;
        const pos = n.parent < 0 ? treePos[i] : lerpV(treePos[n.parent], treePos[i], k);
        if (n.parent >= 0) rod(treePos[n.parent], treePos[i], n.dup ? BAD : 0x9aa4b8, k, n.dup ? 0.35 : 0.7);
        const crossed = n.dup && k >= 1;
        disc(pos, n.dup ? BAD : OK, crossed ? 0.35 : 1, crossed ? 0.1 : 0.35);
        if (k > 0.5) label(crossed ? `${n.value} ✗` : String(n.value), pos.clone().add(v(0, 0.75, 0)), crossed ? '#ff8a7a' : '#ffffff', 0.48, crossed ? 0.7 : 1);
      });
      for (let d = 0; d <= 3; d++) {
        if (d === 0 || appear(d) > 0)
          label(`${L(lang, 'Schicht', 'layer')} ${d}`, v(-5.6, 0.3, -2.6 + d * ROW), '#a8b0c0', 0.6);
      }
      if (p > 0.82) label('Σ = 398', v(4.6, 0.6, -2.6), '#7cf29a', 0.7);
    }

    if (sceneKey === 'traps') {
      const { caption, arrow, ex, local } = examples(data.traps, p, 0.08, 0.98);
      let side = null;
      if (ex.raw && arrow && local >= 0.68) side = ['00 = 0', '#ff8a7a'];
      if (ex.key === '[oct]' && arrow) side = ['64 = 1·8² + 0·8 + 0', '#d8dde8'];
      if (!(narrow() && side)) label(caption, capPos, arrow ? '#7cf29a' : '#f2b544', 0.9);
      if (side) label(side[0], narrow() ? capPos : sidePos, side[1], 0.8);
    }

    if (sceneKey === 'part2') {
      const { caption, ex, local, arrow } = examples(data.overflow, p, 0.2, 0.98, { digits: 2 });
      if (p < 0.2) display('33', { digits: 2 });
      const blocked = ex.blocked && arrow && local < 0.8;
      const stays = ex.blocked && arrow && local >= 0.8;
      if (!(narrow() && stays))
        label(blocked ? `99 ${keyText(ex.key)} → 992 ✗` : caption, capPos, blocked ? '#ff8a7a' : arrow ? '#7cf29a' : '#f2b544', 0.9);
      if (stays) label(L(lang, 'bleibt 99', 'stays 99'), narrow() ? capPos : sidePos, '#7cf29a', 0.8);
    }

    if (sceneKey === 'grid') {
      numbers.visible = true;
      const shown = seg(p, 0.12, 0.85) * grid2.length;
      drawField(field2, grid2, shown);
      const count = countUpTo(grid2, shown);
      const d = Math.min(grid2.length - 1, Math.max(0, Math.ceil(shown) - 1));
      if (!narrow()) label(
        p > 0.88 ? `31 / 100 · Σ = 1059` : `${L(lang, 'Schicht', 'layer')} ${d} · ${count} / 100`,
        v(9.5, 0.5, 0),
        p > 0.88 ? '#7cf29a' : '#f2b544',
        2,
      );
    }

    if (sceneKey === 'fixpoint') {
      const shown = seg(p, 0.08, 0.8) * grid4.length;
      drawField(field4, grid4, shown);
      const count = countUpTo(grid4, shown);
      const d = Math.min(grid4.length - 1, Math.max(0, Math.ceil(shown) - 1));
      if (!narrow()) label(
        p > 0.82 ? `3063 / 10000` : `${L(lang, 'Schicht', 'layer')} ${d} · ${count}`,
        v(10.5, 0.5, 0),
        p > 0.82 ? '#7cf29a' : '#f2b544',
        2.4,
      );
    }

    if (sceneKey === 'outro') {
      setKeys(data.keys.map((e) => e.key), Math.floor(t * 2) % 6, Math.max(0, Math.sin(t * 2 * Math.PI)));
      display('★ 5 ★');
    }

    // Camera: scene path, pulled back on narrow (portrait) screens.
    const [[fp, ft], [tp, tt]] = cams[sceneKey];
    const k = ease(p);
    const target = lerpV(ft, tt, k);
    const pos = lerpV(fp, tp, k);
    const aspect = camera.aspect || 16 / 9;
    const small = narrow() ? 1.15 : 1;
    const pull = small * (aspect < 1.3 ? Math.min(2.6, 1.5 / aspect) : 1);
    camera.position.copy(target.clone().add(pos.sub(target).multiplyScalar(pull)));
    camera.lookAt(target);
  }

  return { update };
}
