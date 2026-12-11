// Day 11 world: a glowing number line. Tokens hop along it while the film's
// four-line program runs, a mirror plane folds two starts together, a tree of
// pieces keeps doubling, and a staircase of bars (starts per end value) is cut,
// moved and added line by line.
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

// ---- The film's staircase, with plain numbers (values stay tiny here) ----
const FAR = 1e6;
const holds = (cond, v) => !cond || (cond[0] === '<' ? v < cond[1] : v > cond[1]);
const moveOne = ({ op, x }, [lo, hi, n]) => (op === 'add' ? [lo + x, hi + x, n] : [x - hi, x - lo, n]);
/** Split [lo, hi, n] segments into the part a line touches (yes) and the rest (no). */
const cut = (segs, cond) => {
  if (!cond) return [segs, []];
  const yes = [];
  const no = [];
  const edge = cond[0] === '<' ? cond[1] - 1 : cond[1] + 1;
  for (const [lo, hi, n] of segs) {
    if (cond[0] === '<') {
      if (lo <= Math.min(hi, edge)) yes.push([lo, Math.min(hi, edge), n]);
      if (Math.max(lo, edge + 1) <= hi) no.push([Math.max(lo, edge + 1), hi, n]);
    } else {
      if (Math.max(lo, edge) <= hi) yes.push([Math.max(lo, edge), hi, n]);
      if (lo <= Math.min(hi, edge - 1)) no.push([lo, Math.min(hi, edge - 1), n]);
    }
  }
  return [yes, no];
};
const addSegs = (a, b) => {
  const ev = [];
  for (const [lo, hi, n] of [...a, ...b]) ev.push([lo, n], [hi + 1, -n]);
  ev.sort((p, q) => p[0] - q[0]);
  const out = [];
  let level = 0;
  for (let i = 0; i < ev.length; i++) {
    level += ev[i][1];
    if (i + 1 < ev.length && ev[i + 1][0] === ev[i][0]) continue;
    if (i + 1 >= ev.length || level === 0) continue;
    const [from, to] = [ev[i][0], ev[i + 1][0] - 1];
    const last = out.at(-1);
    if (last && last[2] === level && last[1] + 1 === from) last[1] = to;
    else out.push([from, to, level]);
  }
  return out;
};
/** steps[i] = { before, yes, no, moved, after } for program line i. */
const staircase = (program) => {
  let segs = [[-FAR, FAR, 1]];
  return program.map((ins) => {
    const [yes, no] = cut(segs, ins.cond);
    const moved = yes.map((s) => moveOne(ins, s));
    const step = { before: segs, yes, no, moved, after: addSegs(moved, no) };
    segs = step.after;
    return step;
  });
};

export function createWorld({ THREE, scene, camera, renderer, script }) {
  const { data } = script;
  const v = (x, y, z) => new THREE.Vector3(x, y, z);
  const lerpV = (a, b, k) => new THREE.Vector3().lerpVectors(a, b, k);
  const narrow = () => (renderer?.domElement.clientWidth ?? 1000) < 700;
  const L = (lang, de, en) => (lang === 'de' ? de : en);
  const group = (n, lang) => n.toLocaleString(lang === 'de' ? 'de-DE' : 'en-US');
  const steps = staircase(data.program);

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

  // ---- Pool: boxes ----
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
  const tokens = Array.from({ length: 30 }, () => {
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
    intro: [[v(-4, 8, 11), v(0, 0.6, 0)], [v(4.6, 8.5, 10), SIDE(3.1)]],
    task: [[v(3.2, 7, 10), SIDE(3.1)], [v(3.3, 7.4, 9.5), SIDE(3.1)]],
    mirror: [[v(3.2, 7, 10), SIDE(3.1)], [v(3.3, 7.4, 9.5), SIDE(3.1)]],
    part2: [[v(3, 7, 11), SIDE(3.0)], [v(3.3, 7.5, 10.5), SIDE(3.1)]],
    doubling: [[v(2, 8, 10), v(3.2, 0.6, -2)], [v(3.6, 8.5, 9.5), v(3.4, 0.6, -2)]],
    count: [[v(3.2, 7, 10), SIDE(3.1)], [v(3.3, 7.4, 9.6), SIDE(3.1)]],
    traps: [[v(3.2, 7, 9.5), SIDE(3.1)], [v(3.3, 7.4, 9), SIDE(3.1)]],
    real: [[v(-2, 5, 13), v(1.4, 1.6, 0)], [v(2, 5.5, 12.5), v(1.6, 1.6, 0)]],
    outro: [[v(0, 8, 10), v(0, 0.6, 0)], [v(3, 7.5, 10), v(0, 0.6, 0)]],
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

  // ---- Number line ----
  const [W0, W1] = data.window;
  const S = 10.4 / (W1 - W0); // world units per value
  const X = (val) => (val - (W0 + W1) / 2) * S;
  const LINE_Y = 0.1;
  const H = 0.9; // bar height per start
  const at = (val, y = 0) => v(X(val), LINE_Y + 0.28 + y, 0);
  const numberLine = ({ ticks = [0, 25, 50, 75, 100], opacity = 1 } = {}) => {
    box(0, 0, 0, X(W1) - X(W0) + 0.4, LINE_Y, 0.5, SLAB, { glow: 0.08, opacity });
    for (const tv of ticks) {
      box(X(tv), 0, 0.3, 0.05, LINE_Y + 0.02, 0.3, GHOST, { glow: 0.4, opacity });
      label(String(tv), v(X(tv), 0.1, 1.05), '#8c96aa', 0.42, opacity);
    }
  };
  /** Bars for [lo, hi, n] segments, clipped to the window; lift raises them, dx shifts them. */
  const bars = (segs, color, { lift = 0, opacity = 1, glow = 0.25, z = 0 } = {}) => {
    for (const [lo, hi, n] of segs) {
      const a = Math.max(lo, W0) - 0.5;
      const b = Math.min(hi, W1) + 0.5;
      if (b <= a) continue;
      box((X(a) + X(b)) / 2, LINE_Y + lift, z, (b - a) * S * 0.98, n * H, 0.5, color, { opacity, glow });
    }
  };
  /** Bars of segs while flying from their place to where line ins puts them (k: 0 → 1). */
  const flying = (segs, ins, k, color) => {
    for (const s of segs) {
      const [lo, hi] = s;
      const [mlo, mhi] = moveOne(ins, s);
      const a = Math.max(lo, W0 - 40);
      const b = Math.min(hi, W1 + 40);
      const c0 = (a + b) / 2;
      const c1 = ins.op === 'add' ? c0 + ins.x : ins.x - c0;
      const c = c0 + (c1 - c0) * ease(k);
      const half = (b - a + 1) / 2;
      const clipped = [Math.round(c - half + 0.5), Math.round(c + half - 0.5), s[2]];
      if (mhi < W0 - 40 || mlo > W1 + 40) continue;
      bars([clipped], color, { lift: 1.6 * Math.sin(Math.PI * k), opacity: 0.9, glow: 0.45, z: 0.6 * Math.sin(Math.PI * k) });
    }
  };
  /** Token position while hopping along a list of values, k from 0 to list.length - 1. */
  const hopping = (vals, k) => {
    const i = Math.min(vals.length - 1, Math.floor(k));
    const j = Math.min(vals.length - 1, i + 1);
    const f = ease(k - i);
    const p = lerpV(at(vals[i]), at(vals[j]), f);
    if (vals[i] !== vals[j]) p.y += 1.2 * Math.sin(Math.PI * f);
    return p;
  };
  const lineText = (i, lang) => {
    const ins = data.program[i];
    const body = ins.op === 'add' ? `acc ${ins.x < 0 ? '−' : '+'} ${Math.abs(ins.x)}` : `${ins.x} − acc`;
    const cond = ins.cond ? (lang === 'de' ? ` wenn acc ${ins.cond[0]} ${ins.cond[1]}` : ` if acc ${ins.cond[0]} ${ins.cond[1]}`) : '';
    return `${i + 1}: ${body}${cond}`;
  };
  /** A thin wall marking the edge of a condition (between two integers). */
  const fence = (val, color = BAD, opacity = 1) => box(X(val), 0, 0, 0.05, 2.6, 0.9, color, { opacity: 0.55 * opacity, glow: 0.8 });

  function update(sceneKey, p, { t, lang = 'de' }) {
    const [[fp, ft], [tp, tt]] = cams[sceneKey];
    const k = ease(p);
    const target = lerpV(ft, tt, k);
    const pos = lerpV(fp, tp, k);
    // Narrow screens show no side captions, so the picture needs no room for them.
    const sideX = (tg) => (tg.x > 1 ? tg.x : 0);
    const tall = ['real', 'doubling'].includes(sceneKey);
    const shift = narrow() ? v(-(sideX(ft) * (1 - k) + sideX(tt) * k), tall ? -1.2 : -0.6, 0) : v(0, 0, 0);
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
    for (const s of labels) s.visible = false;
    for (const b of boxes) b.visible = false;
    for (const m of tokens) m.visible = false;

    if (sceneKey === 'intro' || sceneKey === 'outro') {
      // The final staircase pulses; in the outro a token rests on the film's target 96.
      numberLine();
      const glow = 0.3 + 0.2 * Math.sin(t * 3);
      bars(steps.at(-1).after, sceneKey === 'outro' ? OK : BLUE, { glow });
      if (sceneKey === 'intro') {
        const k2 = (t * 0.6) % (data.run.length - 1);
        token(hopping(data.run, k2).add(v(0, 2, 0)), GOLD, { glow: 0.8 });
        if (p > 0.55) caption(L(lang, 'vorwärts leicht, rückwärts…?', 'forwards easy, backwards…?'), '#f2b544', 0.9, seg(p, 0.55, 0.63), 1);
      } else {
        token(at(96, 2 * H + 0.1 * Math.abs(Math.sin(t * 3))), GOLD, { glow: 0.9 });
      }
    }

    if (sceneKey === 'task') {
      // Start 20 hops through the four lines; line 3 is skipped (the token shakes).
      numberLine({ ticks: [0, 20, 50, 77, 100] });
      const kk = seg(p, 0.25, 0.9) * (data.run.length - 1);
      const i = Math.min(data.program.length - 1, Math.floor(kk));
      const cur = data.run[Math.min(data.run.length - 1, Math.round(kk))];
      const tp = hopping(data.run, kk);
      const skipped = i === 2 && kk < 3 && kk > 2;
      if (skipped) tp.x += 0.06 * Math.sin((kk - 2) * Math.PI * 6);
      token(tp, GOLD, { glow: 0.8 });
      label(String(cur), tp.clone().add(v(0, 0.75, 0)), '#f2b544', 0.6);
      for (const [n, val] of data.run.entries()) {
        if (n <= kk + 0.5 && n > 0) box(X(val), LINE_Y, -0.05, 0.12, 0.05, 0.12, GOLD, { glow: 0.8, opacity: 0.6 });
      }
      const ins = data.program[i];
      if (ins.cond && p > 0.25 && p < 0.92) fence(ins.cond[1] + (ins.cond[0] === '>' ? 0.5 : -0.5), skipped ? BAD : OK);
      if (p > 0.25 && p < 0.92) caption(lineText(i, lang), skipped ? '#ff8a7a' : '#e8ecf4', 0.8);
      if (skipped) caption(L(lang, 'greift nicht', 'does not apply'), '#ff8a7a', 0.8, 1, 1);
      if (p >= 0.92) caption(L(lang, 'Start 20 → 77', 'start 20 → 77'), '#7cf29a', 1, seg(p, 0.92, 0.96));
    }

    if (sceneKey === 'mirror') {
      // Two starts, 1 and 35; line 2 mirrors values above 20 around 25 and folds 42 onto 8.
      numberLine({ ticks: [0, 25, 50, 75, 100] });
      const kk = seg(p, 0.3, 0.85) * (data.fold[0].length - 1);
      const mirrorOn = kk > 1 && kk < 2;
      if (p > 0.1 && p < 0.88) {
        const o = Math.min(seg(p, 0.1, 0.18), 1 - seg(p, 0.84, 0.88));
        box(X(25), 0, 0, 0.06, 3.2, 1.6, PURPLE, { opacity: (mirrorOn ? 0.55 : 0.25) * o, glow: 0.9 });
        label(L(lang, 'Spiegel 25', 'mirror 25'), v(X(25), 3.6, 0), '#c59bff', 0.5, o);
        fence(20.5, BAD, o * (mirrorOn ? 1 : 0.5));
      }
      data.fold.forEach((path, n) => {
        const tp = hopping(path, kk);
        const merged = kk >= 2;
        token(tp.add(v(0, merged ? 0.45 * n : 0, 0)), merged ? OK : n ? PURPLE : BLUE, { glow: 0.7 });
        if (!merged || n === 1) label(String(path[Math.min(path.length - 1, Math.round(kk))]), tp.clone().add(v(0, 0.75, 0)), merged ? '#7cf29a' : n ? '#c59bff' : '#6fb6ff', 0.55);
      });
      if (p > 0.3 && p < 0.88) caption(lineText(Math.min(3, Math.floor(kk)), lang), '#e8ecf4', 0.8);
      if (p >= 0.86) caption(L(lang, '1 und 35 → 96', '1 and 35 → 96'), '#7cf29a', 1, seg(p, 0.86, 0.9));
    }

    if (sceneKey === 'part2') {
      // A pillar on the target; candidates drift in from both infinite ends with question marks.
      numberLine({ ticks: [0, 50, 96], opacity: 1 });
      box(X(96), LINE_Y, 0, 0.35, 2.2 + 0.1 * Math.sin(t * 3), 0.35, GOLD, { glow: 0.6 });
      label(L(lang, 'Ziel', 'target'), v(X(96), 3, 0), '#f2b544', 0.55);
      for (let i = 0; i < 18; i++) {
        const phase = (t * 0.15 + i / 18) % 1;
        const side = i % 2 ? 1 : -1;
        const val = 50 + side * (90 - 140 * phase) * (0.6 + 0.4 * ((i * 7) % 5) / 4);
        const o = Math.min(1, 4 * phase, 4 * (1 - phase)) * seg(p, 0.05, 0.2);
        token(at(val, 0.4 + 0.3 * ((i * 3) % 4)).setZ(-1 + ((i * 5) % 7) * 0.3), i % 3 ? BLUE : PURPLE, { glow: 0.5, opacity: o, size: 0.7 });
      }
      label('… −∞', v(X(W0) - 0.4, 0.3, 0), '#8c96aa', 0.5, seg(p, 0.3, 0.4));
      label('+∞ …', v(X(W1) + 0.4, 0.3, 0), '#8c96aa', 0.5, seg(p, 0.3, 0.4));
      if (p > 0.45) caption(L(lang, 'unendlich viele Kandidaten', 'infinitely many candidates'), '#ff8a7a', 0.9, seg(p, 0.45, 0.52));
    }

    if (sceneKey === 'doubling') {
      // A tree of pieces: every row is cut once more; then the real numbers.
      const rows = 7;
      const grow = seg(p, 0.08, 0.6) * rows;
      for (let r = 0; r < rows; r++) {
        const o = clamp01(grow - r);
        if (o <= 0) break;
        const n = 2 ** r;
        const w = 7 / n;
        for (let i = 0; i < n; i++) {
          const x = -3.5 + w * (i + 0.5);
          box(x, 0, -5 + r * 0.8, w * 0.86, 0.25 + 0.05 * r, 0.5, r % 2 ? PURPLE : BLUE, { opacity: o, glow: 0.3 });
        }
        if (!narrow()) label(String(n), v(-4.3, 0.4, -5 + r * 0.8), '#8c96aa', 0.42, o);
      }
      if (p > 0.6) caption(L(lang, `Zeile 70: ${group(data.real.piecesAtLine70, lang)} Stücke`, `line 70: ${group(data.real.piecesAtLine70, lang)} pieces`), '#ff8a7a', 0.85, seg(p, 0.6, 0.66));
      if (p > 0.75) caption(L(lang, 'rückwärts: ≈ 1,55 · 10¹⁴ Punkte', 'backwards: ≈ 1.55 · 10¹⁴ points'), '#ff8a7a', 0.85, seg(p, 0.75, 0.81), 1);
    }

    if (sceneKey === 'count') {
      // The staircase, line by line: highlight the touched part, fly it, add it back.
      numberLine({ ticks: [0, 25, 50, 75, 100] });
      const q = seg(p, 0.22, 0.92) * steps.length;
      const i = Math.min(steps.length - 1, Math.floor(q));
      const f = q - i;
      const st = steps[i];
      const ins = data.program[i];
      if (p < 0.22) {
        bars([[-FAR, FAR, 1]], BLUE, { glow: 0.25 });
        if (p > 0.08) caption(L(lang, 'am Anfang: überall 1', 'at first: 1 everywhere'), '#e8ecf4', 0.85, seg(p, 0.08, 0.14));
      } else if (p >= 0.92) {
        bars(st.after, OK, { glow: 0.35 });
        for (const [lo, hi, n] of data.ends) {
          const mid = (lo + Math.min(hi, W1)) / 2;
          label(`${n}×`, v(X(mid), n * H + 0.6, 0), '#7cf29a', 0.5, seg(p, 0.92, 0.95));
        }
        label(L(lang, 'Lücke', 'gap'), v(X(92.5), 0.7, 0), '#ff8a7a', 0.45, seg(p, 0.93, 0.96));
        caption(L(lang, 'Antwort = Höhe beim Ziel', 'answer = height at the target'), '#7cf29a', 0.85, seg(p, 0.92, 0.96));
      } else {
        caption(lineText(i, lang), '#e8ecf4', 0.8);
        if (ins.cond) fence(ins.cond[1] + (ins.cond[0] === '>' ? 0.5 : -0.5), BAD, f < 0.8 ? 1 : 1 - (f - 0.8) * 5);
        if (f < 0.25) {
          bars(st.no, BLUE);
          bars(st.yes, GOLD, { glow: 0.3 + 0.3 * seg(f, 0, 0.25) });
          caption(L(lang, 'schneiden', 'cut'), '#f2b544', 0.8, 1, 1);
        } else if (f < 0.7) {
          bars(st.no, BLUE);
          flying(st.yes, ins, seg(f, 0.25, 0.7), GOLD);
          caption(ins.op === 'add' ? L(lang, 'verschieben', 'shift') : L(lang, 'spiegeln', 'mirror'), '#f2b544', 0.8, 1, 1);
        } else {
          bars(st.after, BLUE, { glow: 0.3 + 0.3 * (1 - seg(f, 0.7, 1)) });
          caption(L(lang, 'addieren', 'add'), '#7cf29a', 0.8, 1, 1);
        }
      }
    }

    if (sceneKey === 'traps') {
      // Left half: the strict edge of "< 10". Right half: mirroring reverses three coloured steps.
      if (p < 0.45) {
        const o = Math.min(seg(p, 0.02, 0.1), 1 - seg(p, 0.4, 0.45));
        for (let val = 6; val <= 13; val++) {
          const x = (val - 9.5) * 0.9;
          const yes = val < 10;
          box(x, 0, 0, 0.8, 0.12, 0.8, yes ? GOLD : SLAB, { glow: yes ? 0.5 : 0.1, opacity: o });
          label(String(val), v(x, 0.6, 0.2), yes ? '#f2b544' : '#8c96aa', 0.5, o);
        }
        box(0, 0, 0, 0.05, 1.8, 1, BAD, { opacity: 0.6 * o, glow: 0.8 });
        caption(L(lang, '„< 10“ heißt „≤ 9“', '“< 10” means “≤ 9”'), '#f2b544', 0.85, o);
      } else {
        const o = seg(p, 0.45, 0.52);
        const flip = ease(seg(p, 0.55, 0.75));
        const parts = [[BLUE, 1, 'A'], [PURPLE, 2, 'B'], [GOLD, 3, 'C']];
        parts.forEach(([color, n, name], i) => {
          const x0 = (i - 1) * 2.2;
          const x = x0 * (1 - 2 * flip);
          const lift = 1.2 * Math.sin(Math.PI * flip);
          box(x, lift, 0, 2, n * 0.6, 0.6, color, { opacity: o, glow: 0.3 });
          label(name, v(x, lift + n * 0.6 + 0.5, 0), '#e8ecf4', 0.5, o);
        });
        box(0, 0, 0, 0.05, 2.6, 1.2, PURPLE, { opacity: 0.4 * o, glow: 0.8 });
        caption(flip < 1 ? 'A B C' : 'C B A', '#c59bff', 0.85, o);
        if (p > 0.8) caption(L(lang, '∞ → 10⁶⁰ · BigInt', '∞ → 10⁶⁰ · BigInt'), '#e8ecf4', 0.85, seg(p, 0.8, 0.86), 1);
      }
    }

    if (sceneKey === 'real') {
      // Three bars on a log scale: pieces without merging (line 70), staircase steps at most, at the end.
      const g = ease(seg(p, 0.1, 0.55));
      const list = [
        [data.real.piecesAtLine70, BAD, '#ff8a7a', L(lang, 'Stücke (Zeile 70)', 'pieces (line 70)'), L(lang, 'Stücke', 'pieces')],
        [data.real.maxSegments, OK, '#7cf29a', L(lang, 'Stufen, höchstens', 'steps, at most'), 'max'],
        [data.real.finalSegments, GOLD, '#f2b544', L(lang, 'Stufen am Ende', 'steps at the end'), L(lang, 'Ende', 'end')],
      ];
      list.forEach(([n, color, css, name, short], i) => {
        const x = (i - 1) * (narrow() ? 3 : 2.6) + 0.9;
        const h = (narrow() ? 0.5 : 0.6) * Math.log10(n) * g;
        box(x, 0, 0, 1.5, h, 1.5, color, { glow: 0.25 });
        if (h > 0.05) {
          label(group(n, lang), v(x, h + 0.6, 0), css, 0.7);
          if (narrow()) label(short, v(x, h + 1.15, 0), css, 0.45);
          else label(name, v(x, 0.1, 1.5), css, 0.5);
        }
      });
      if (p > 0.6) caption(L(lang, `${data.real.lines} Zeilen · ${data.real.guarded} Bedingungen`, `${data.real.lines} lines · ${data.real.guarded} conditions`), '#e8ecf4', 0.85, seg(p, 0.6, 0.66));
      if (p > 0.7) caption(L(lang, '≈ 0,1 s', '≈ 0.1 s'), '#7cf29a', 0.85, seg(p, 0.7, 0.76), 1);
    }
  }

  return { update };
}
