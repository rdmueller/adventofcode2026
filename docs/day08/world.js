// Day 8 world: letter tiles on a dark table. The chain grows tile by tile,
// copies fly backwards from their source to the end, a staircase shows the
// quadratic growth, and a ball hops back along a trail of positions.
// Everything is computed from (scene, progress, t) — no hidden state.

const OK = 0x7cf29a;
const BAD = 0xff5a5a;
const GOLD = 0xf2b544;
const BLUE = 0x6fb6ff;
const PURPLE = 0xc59bff;
const TILE = 0xe9dfcf;
const GHOST = 0x8c96aa;

const clamp01 = (x) => Math.min(1, Math.max(0, x));
const ease = (x) => (x < 0.5 ? 2 * x * x : 1 - (-2 * x + 2) ** 2 / 2);
const seg = (p, a, b) => clamp01((p - a) / (b - a));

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

  // ---- Letter tiles: a box with the letter on top and front ----
  const letterTex = new Map();
  const letterMap = (ch) => {
    if (!letterTex.has(ch)) {
      letterTex.set(ch, canvasTex(128, 128, (g) => {
        g.fillStyle = '#ffffff';
        g.fillRect(0, 0, 128, 128);
        g.fillStyle = '#1a1e28';
        g.font = 'bold 92px "JetBrains Mono", "DejaVu Sans Mono", monospace';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText(ch, 64, 70);
      }));
    }
    return letterTex.get(ch);
  };
  const plainMap = canvasTex(4, 4, (g) => {
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, 4, 4);
  });
  const S = 0.82; // tile size
  const tileGeo = new THREE.BoxGeometry(S, S, S);
  const tiles = Array.from({ length: 40 }, () => {
    const face = new THREE.MeshStandardMaterial({ roughness: 0.45, transparent: true });
    const side = new THREE.MeshStandardMaterial({ roughness: 0.45, transparent: true, map: plainMap });
    // Box faces: +x, -x, +y (top), -y, +z (front), -z
    const mesh = new THREE.Mesh(tileGeo, [side, side, face, side, face, side]);
    mesh.castShadow = true;
    mesh.visible = false;
    scene.add(mesh);
    return { mesh, face, side };
  });
  let tileCount = 0;
  const tile = (ch, pos, color = TILE, { opacity = 1, glow = 0.12, scale = 1 } = {}) => {
    if (tileCount >= tiles.length || opacity <= 0.01) return;
    const { mesh, face, side } = tiles[tileCount++];
    mesh.visible = true;
    mesh.position.copy(pos).add(v(0, (S / 2) * scale, 0));
    mesh.scale.setScalar(scale);
    const map = letterMap(ch);
    if (face.map !== map) {
      face.map = map;
      face.emissiveMap = map; // keeps the letter dark even when the tile glows
      face.needsUpdate = true;
    }
    for (const m of [face, side]) {
      m.color.setHex(color);
      m.emissive.setHex(color);
      m.emissiveIntensity = glow;
      m.opacity = opacity;
    }
  };

  // ---- Columns (staircase, bars, ramp) ----
  const colGeo = new THREE.BoxGeometry(1, 1, 1);
  colGeo.translate(0, 0.5, 0);
  const cols = Array.from({ length: 60 }, () => {
    const m = new THREE.Mesh(colGeo, new THREE.MeshStandardMaterial({ roughness: 0.5, transparent: true }));
    m.castShadow = true;
    m.visible = false;
    scene.add(m);
    return m;
  });
  let colCount = 0;
  const column = (x, z, w, h, d, color, opacity = 1, glow = 0.2) => {
    if (colCount >= cols.length || opacity <= 0.01) return;
    const m = cols[colCount++];
    m.visible = true;
    m.position.set(x, 0, z);
    m.scale.set(w, Math.max(0.001, h), d);
    m.material.color.setHex(color);
    m.material.emissive.setHex(color);
    m.material.emissiveIntensity = glow;
    m.material.opacity = opacity;
  };

  // ---- Hopping ball and its dotted trail ----
  const ball = new THREE.Mesh(
    new THREE.SphereGeometry(0.28, 24, 16),
    new THREE.MeshStandardMaterial({ color: GOLD, emissive: GOLD, emissiveIntensity: 0.9, roughness: 0.3 }),
  );
  ball.castShadow = true;
  scene.add(ball);
  const dotGeo = new THREE.SphereGeometry(0.07, 8, 6);
  const dotMat = new THREE.MeshBasicMaterial({ color: GOLD, transparent: true, opacity: 0.7 });
  const dots = Array.from({ length: 120 }, () => {
    const m = new THREE.Mesh(dotGeo, dotMat);
    m.visible = false;
    scene.add(m);
    return m;
  });
  let dotCount = 0;
  /** Point on a jump from a to b at fraction k (parabola of height h above the higher end). */
  const arc = (a, b, k, h) => {
    const p = lerpV(a, b, k);
    p.y += 4 * h * k * (1 - k);
    return p;
  };
  /** Dotted arc from a to b, drawn up to fraction k. */
  const trailArc = (a, b, k, h, n = 16) => {
    for (let i = 1; i < n && i / n <= k; i++) {
      if (dotCount >= dots.length) return;
      const d = dots[dotCount++];
      d.visible = true;
      d.position.copy(arc(a, b, i / n, h));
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
  const SIDE = v(1.4, 0, 0); // picture a bit left, room for captions on the right
  const ROWSIDE = v(2.4, 0, 0); // the 13-tile row is wide: more room for captions
  const cams = {
    intro: [[v(-5, 10, 12), C0], [v(2.4, 11, 11), ROWSIDE]],
    task: [[v(0, 11, 11), C0], [v(2.4, 11.5, 10.5), ROWSIDE]],
    growth: [[v(0, 6, 15), v(0, 1.8, 0)], [v(2, 6.5, 14), v(1.4, 1.8, 0)]],
    traps: [[v(2.4, 11.5, 10.5), ROWSIDE], [v(2.4, 11.5, 10), ROWSIDE]],
    part2: [[v(2, 6.5, 14), v(1.4, 1.8, 0)], [v(6, 16, 30), v(4, 6, 0)]],
    back: [[v(0, 11, 11), C0], [v(2.4, 11.5, 10.5), ROWSIDE]],
    hops: [[v(-2, 6, 15), v(0, 2.2, 0)], [v(2, 6.5, 14), v(1.4, 2.2, 0)]],
    numbers: [[v(-2, 5, 12), v(0, 2.2, 0)], [v(2, 5.5, 11.5), v(1.4, 2.2, 0)]],
    outro: [[v(0, 7, 9), C0], [v(3, 6, 9), C0]],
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

  // A row of tiles, 1-based position i -> place on the table.
  const ROW = 13;
  const at = (i, n = ROW) => v((i - (n + 1) / 2) * 0.95, 0, 0);
  const full = data.steps.at(-1);
  // Length before each step: seed, then after step 1, 2, 3 ...
  const lengths = [data.seed.length, ...data.steps.map((s) => s.length)];

  function update(sceneKey, p, { t, lang = 'de' }) {
    const [[fp, ft], [tp, tt]] = cams[sceneKey];
    const k = ease(p);
    const target = lerpV(ft, tt, k);
    const pos = lerpV(fp, tp, k);
    // Narrow screens show no side captions, so the picture needs no room for them.
    const sideX = (tg) => (tg.x > 1 ? tg.x : 0);
    // Phones get two-line subtitles: tall scenes aim lower, so the picture sits higher.
    const tall = ['growth', 'part2', 'hops', 'numbers'].includes(sceneKey);
    const rowScene = ['intro', 'task', 'traps', 'back'].includes(sceneKey);
    const shift = narrow() ? v(-(sideX(ft) * (1 - k) + sideX(tt) * k), tall ? -2.2 : -0.4, 0) : v(0, 0, 0);
    target.add(shift);
    pos.add(shift);
    const aspect = camera.aspect || 16 / 9;
    const small = narrow() ? (rowScene ? 1 : tall ? 1.65 : 1.25) : 1; // phones: overlay and subtitles take more of the frame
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
    tileCount = 0;
    colCount = 0;
    dotCount = 0;
    for (const s of labels) s.visible = false;
    for (const x of tiles) x.mesh.visible = false;
    for (const c of cols) c.visible = false;
    for (const d of dots) d.visible = false;
    ball.visible = false;
    const bob = (i) => 0.06 * Math.sin(t * 2 + i * 0.7);

    if (sceneKey === 'intro') {
      // The chain grows from the seed to its 13 letters.
      const shown = Math.round(3 + 10 * seg(p, 0.2, 0.75));
      for (let i = 1; i <= shown; i++) {
        tile(full[i - 1], at(i).add(v(0, bob(i), 0)), i <= 3 ? OK : TILE);
      }
      if (p > 0.75) caption(L(lang, 'Wo steckt das Wort?', 'Where is the word?'), '#f2b544', 1, seg(p, 0.75, 0.85));
    }

    if (sceneKey === 'task') {
      // Four steps, each in its own window: read (blue), then copy reversed to the end.
      const W0 = 0.1;
      const W = 0.17;
      const stepNow = Math.min(4, Math.floor((p - W0) / W) + 1); // 1..4 while p in the windows
      const word = seg(p, W0 + 4 * W, W0 + 4 * W + 0.05);
      if (p < W0) {
        for (let i = 1; i <= 3; i++) tile(full[i - 1], at(i), OK);
      } else {
        const s = stepNow;
        const q = seg(p, W0 + (s - 1) * W, W0 + s * W);
        const before = lengths[s - 1];
        for (let i = 1; i <= before; i++) {
          const read = i >= s && i <= 2 * s - 1 && word === 0;
          let color = i <= 3 ? OK : TILE;
          if (read) color = BLUE;
          const inWord = i >= data.start && i < data.start + data.length && word > 0;
          if (inWord) color = GOLD;
          tile(full[i - 1], at(i).add(v(0, inWord ? 0.4 * word : read ? 0.15 : 0, 0)), color, { glow: inWord ? 0.5 : 0.12 });
        }
        // New tiles fly from their source (2s - k) to the end, after a short read pause.
        const fly = ease(seg(q, 0.3, 0.9));
        for (let j = 0; j < s; j++) {
          const kk = j + 1;
          const src = 2 * s - kk;
          const dst = before + kk;
          if (word > 0 || q >= 1) {
            const inWord = dst >= data.start && dst < data.start + data.length && word > 0;
            tile(full[dst - 1], at(dst).add(v(0, inWord ? 0.4 * word : 0, 0)), inWord ? GOLD : TILE, { glow: inWord ? 0.5 : 0.12 });
          } else if (fly > 0) {
            tile(full[dst - 1], arc(at(src), at(dst), fly, 1.6), PURPLE, { glow: 0.4 });
          }
        }
        if (word > 0) {
          for (let i = 0; i < data.length; i++) label(String(data.start + i), at(data.start + i).add(v(0, 1.75, 0)), '#f2b544', 0.4, word);
          caption(`${data.start}…${data.start + data.length - 1} → ${data.word}`, '#f2b544', 1.1, word);
        } else {
          caption(L(lang, `Schritt ${s}: ${s} ab Stelle ${s}`, `step ${s}: ${s} from position ${s}`), '#6fb6ff');
        }
      }
    }

    if (sceneKey === 'growth' || sceneKey === 'part2') {
      // Staircase: column n holds the n letters of step n.
      const N = data.real.steps1;
      const grow = sceneKey === 'growth' ? seg(p, 0.1, 0.7) : 1;
      const fade = sceneKey === 'part2' ? 1 - 0.5 * seg(p, 0.1, 0.4) : 1;
      const shown = Math.round(N * grow);
      for (let n = 1; n <= shown; n++) {
        column((n - N / 2) * 0.2 - 0.1, 0, 0.16, n * 0.07, 0.6, n % 2 ? BLUE : PURPLE, fade);
      }
      if (sceneKey === 'growth') {
        const shownStep = shown >= N ? N : Math.floor(shown / 10) * 10; // few caption textures
        if (p > 0.15) caption(L(lang, `${shownStep} Schritte`, `${shownStep} steps`), '#6fb6ff', 1, 1, 0);
        if (p > 0.72) caption(L(lang, `${group(data.real.letters1, lang)} Buchstaben`, `${group(data.real.letters1, lang)} letters`), '#7cf29a', 1, 1, 1);
        label('N', v((shown - N / 2) * 0.2 - 0.1, shown * 0.07 + 0.5, 0), '#c59bff', 0.45, seg(p, 0.12, 0.2));
      } else {
        // The real staircase for part 2 would be ~243 000 times wider: a giant ramp rising behind.
        const r = ease(seg(p, 0.2, 0.75));
        column(6, -3, 9 * r, 12 * r, 2, GOLD, 0.35 + 0.4 * r, 0.3);
        if (p > 0.3) caption(L(lang, `${group(data.real.steps2, lang)} Schritte`, `${group(data.real.steps2, lang)} steps`), '#f2b544', 1, 1, 0);
        if (p > 0.6) caption(L(lang, '≈ 100 TB Kette', '≈ 100 TB chain'), '#ff8a7a', 1, 1, 1);
      }
    }

    if (sceneKey === 'traps') {
      if (p < 0.55) {
        // Positions from 1 (gold, above) vs. indices from 0 (grey, below).
        const a = seg(p, 0.1, 0.25);
        for (let i = 1; i <= 9; i++) {
          tile(full[i - 1], at(i, 9), i <= 3 ? OK : TILE);
          label(String(i), at(i, 9).add(v(0, 1.45, 0)), '#f2b544', 0.4, a);
          label(String(i - 1), at(i, 9).add(v(0, -0.05, 0.95)), '#8c96aa', 0.36, a);
        }
        caption(L(lang, 'Stelle 1 = Index 0', 'position 1 = index 0'), '#f2b544', 1, a);
      } else if (p < 0.8) {
        // One-letter seed: q -> qq -> step 2 needs position 3, which does not exist yet.
        const b = seg(p, 0.55, 0.62);
        tile('q', at(1, 3), OK, { opacity: b });
        tile('q', at(2, 3), BLUE, { opacity: b });
        const miss = seg(p, 0.62, 0.7);
        tile('?', at(3, 3).add(v(0, 0.1 * Math.sin(t * 8), 0)), BAD, { opacity: 0.35 + 0.4 * miss, glow: 0.6 });
        caption(L(lang, 'q → qq → ?', 'q → qq → ?'), '#ff8a7a', 1, b);
      } else {
        // My own miscount: after three steps there are nine letters, not ten.
        for (let i = 1; i <= 9; i++) tile(full[i - 1], at(i, 10), TILE);
        tile('?', at(10, 10), GHOST, { opacity: 0.3 });
        caption(L(lang, 'nach 3 Schritten: 9, nicht 10', 'after 3 steps: 9, not 10'), '#ff8a7a', 0.9);
      }
    }

    if (sceneKey === 'back') {
      // Letter 13 -> 4 -> 1, with the copied block of step 4 shown first.
      const [p0, p1, p2] = data.back;
      const block = seg(p, 0.12, 0.25);
      const h1 = ease(seg(p, 0.3, 0.55));
      const h2 = ease(seg(p, 0.62, 0.82));
      for (let i = 1; i <= ROW; i++) {
        let color = i <= 3 ? OK : TILE;
        if (block > 0 && i > lengths[3] && h1 < 1) color = PURPLE; // new in step 4
        if (block > 0 && i >= 4 && i <= 7 && h1 < 1) color = BLUE; // its source
        if (i === p0 || (i === p1 && h1 >= 1) || (i === p2 && h2 >= 1)) color = GOLD;
        tile(full[i - 1], at(i), color, { glow: color === GOLD ? 0.5 : 0.12 });
      }
      const top = (i) => at(i).add(v(0, S + 0.35, 0));
      ball.visible = true;
      ball.position.copy(h1 < 1 ? arc(top(p0), top(p1), h1, 2.2) : arc(top(p1), top(p2), h2, 1.2));
      trailArc(top(p0), top(p1), h1, 2.2, 24);
      trailArc(top(p1), top(p2), h2, 1.2, 12);
      label(String(p0), at(p0).add(v(0, -0.05, 0.95)), '#f2b544', 0.4);
      if (h1 > 0.9) label(String(p1), at(p1).add(v(0, -0.05, 0.95)), '#f2b544', 0.4);
      if (h2 > 0.9) label(String(p2), at(p2).add(v(0, -0.05, 0.95)), '#f2b544', 0.4);
      if (p < 0.3) caption(L(lang, 'Schritt 4: 10–13', 'step 4: 10–13'), '#c59bff');
      else if (p < 0.6) caption('n = 4, k = 4 → 4', '#6fb6ff', 0.9);
      else if (p < 0.85) caption('n = 1, k = 1 → 1', '#6fb6ff', 0.9);
      else caption(`${data.backFrom} → ${p1} → ${p2} = ${data.seed[p2 - 1]}`, '#f2b544', 1.1);
    }

    if (sceneKey === 'hops') {
      // Platforms on a log scale: height = log10(position).
      const tr = data.farTrail;
      const n = tr.length;
      const X = (i) => (i - (n - 1) / 2) * 1.5;
      const H = (i) => 0.3 * Math.log10(tr[i]) + 0.12;
      const pad = (i) => v(X(i), H(i) + 0.3, 0);
      const hop = seg(p, 0.12, 0.85) * (n - 1); // 0..n-1 hops
      const done = Math.floor(hop);
      for (let i = 0; i < n; i++) {
        const reached = i <= done;
        column(X(i), 0, 1.1, H(i), 1.1, i === n - 1 && reached ? GOLD : reached ? OK : GHOST, reached ? 1 : 0.45);
        if (reached || i === 0) label(group(tr[i], lang), pad(i).add(v(0, 0.75 + (i % 2) * 0.55, 0)), reached ? '#7cf29a' : '#8c96aa', i === 0 ? 0.42 : 0.5);
      }
      for (let i = 0; i < Math.min(done, n - 1); i++) trailArc(pad(i), pad(i + 1), 1, 1, 10);
      ball.visible = true;
      if (done >= n - 1) ball.position.copy(pad(n - 1));
      else {
        const f = ease(hop - done);
        ball.position.copy(arc(pad(done), pad(done + 1), f, 1));
        trailArc(pad(done), pad(done + 1), f, 1, 10);
      }
      caption(L(lang, `${Math.min(done, n - 1)} von ${n - 1} Sprüngen`, `${Math.min(done, n - 1)} of ${n - 1} hops`), '#f2b544');
      if (p > 0.88) caption(L(lang, `echt: ≤ ${data.real.maxHops} Sprünge`, `real: ≤ ${data.real.maxHops} hops`), '#7cf29a', 0.9, 1, 1);
    }

    if (sceneKey === 'numbers') {
      // Two bars on a log scale: our largest position and the safe-integer limit.
      const g = ease(seg(p, 0.1, 0.45));
      const h1 = 0.2 * 14 * g;
      const h2 = 0.2 * Math.log10(2 ** 53) * g;
      column(-1.6, 0, 1.6, h1, 1.6, GOLD);
      column(1.6, 0, 1.6, h2, 1.6, BLUE);
      if (g > 0) {
        label('10^14', v(-1.6, h1 + 0.7, 0), '#f2b544', 0.7, g);
        label('2^53', v(1.6, h2 + 0.7, 0), '#6fb6ff', 0.7, g);
        label(L(lang, 'unsere Stelle', 'our position'), v(-1.6, h1 + 0.15, 0.9), '#f2b544', 0.42, g);
        label(L(lang, 'exakte Grenze', 'exact limit'), v(1.6, h2 + 0.15, 0.9), '#6fb6ff', 0.42, g);
      }
      if (p > 0.55) caption('n ≈ √(2p)', '#c59bff');
      if (p > 0.7) caption(L(lang, 'dann ± 1 korrigieren', 'then fix ± 1'), '#7cf29a', 0.9, 1, 1);
    }

    if (sceneKey === 'outro') {
      [...data.word].forEach((ch, i) => {
        const glow = 0.3 + Math.max(0, Math.sin(t * 2.2 - i * 0.9));
        tile(ch, at(i + 1, data.word.length).multiplyScalar(1.5).add(v(0, 0.3 + bob(i) * 2, 0)), GOLD, { glow, scale: 1.3 });
      });
    }
  }

  return { update };
}
