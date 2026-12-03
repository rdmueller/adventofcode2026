// Day 3 world: a night meadow with a grid of lanterns. Lit lanterns can be the corners of
// squares; squares are drawn as beams of light between lantern heads, probes as rings.
// Everything is computed from (scene, progress) — no hidden state.

const G = 1.7; // distance between lantern spots
const HEAD = 1.05; // height of a lantern head
const WARM = 0xffb347;
const SQ = [0xffc857, 0x5ad1e6, 0x8ee07a, 0xff7aa8, 0xb48cff, 0xff9f5a, 0x7ab8ff];
const OK = 0x7cf29a;
const BAD = 0xff5a5a;

const clamp01 = (x) => Math.min(1, Math.max(0, x));
const ease = (x) => (x < 0.5 ? 2 * x * x : 1 - (-2 * x + 2) ** 2 / 2);
const seg = (p, a, b) => clamp01((p - a) / (b - a));

export function createWorld({ THREE, scene, camera, renderer, script }) {
  const { field, axis, tilted } = script.data;
  const N = field.length;
  const lit = (x, y) => field[y]?.[x] === '#';
  const v = (x, y, z) => new THREE.Vector3(x, y, z);
  const lerpV = (a, b, k) => new THREE.Vector3().lerpVectors(a, b, k);
  /** Grid spot (column x, row y; fractions allowed) -> world position at head height. */
  const at = (x, y, h = HEAD) => v((x - (N - 1) / 2) * G, h, (y - (N - 1) / 2) * G);

  // ---- Stage: a dark meadow ----
  scene.background = new THREE.Color(0x070b14);
  scene.fog = new THREE.Fog(0x070b14, 18, 45);
  scene.add(new THREE.HemisphereLight(0x8fa8d8, 0x101810, 0.45));
  const moon = new THREE.DirectionalLight(0xb9c8ff, 0.9);
  moon.position.set(-8, 14, -6);
  moon.castShadow = true;
  moon.shadow.mapSize.set(1024, 1024);
  Object.assign(moon.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12, near: 1, far: 40 });
  scene.add(moon, moon.target);

  const groundTex = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = '#122014';
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 900; i++) {
      g.fillStyle = `rgba(${40 + ((i * 37) % 30)},${70 + ((i * 53) % 50)},45,0.4)`;
      g.fillRect((i * 97) % 256, (i * 61) % 256, 2, 5);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(24, 24);
    return tex;
  })();
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), new THREE.MeshStandardMaterial({ map: groundTex, roughness: 1 }));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  // Stars.
  const STARS = 400;
  const starPos = new Float32Array(STARS * 3);
  for (let i = 0; i < STARS; i++) {
    const a = (i * 2.399) % (Math.PI * 2);
    const r = 30 + ((i * 131) % 100) / 10;
    starPos[i * 3] = Math.cos(a) * r;
    starPos[i * 3 + 1] = 6 + ((i * 577) % 1800) / 100;
    starPos[i * 3 + 2] = Math.sin(a) * r;
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  scene.add(new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xdfe8ff, size: 0.12, fog: false })));

  // ---- Lanterns ----
  const haloTex = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d');
    const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, 'rgba(255,200,120,0.9)');
    grad.addColorStop(0.35, 'rgba(255,170,80,0.35)');
    grad.addColorStop(1, 'rgba(255,150,60,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  })();
  const postGeo = new THREE.CylinderGeometry(0.04, 0.06, HEAD - 0.1, 8);
  const postMat = new THREE.MeshStandardMaterial({ color: 0x2b2f38, roughness: 0.6, metalness: 0.4 });
  const headGeo = new THREE.SphereGeometry(0.17, 18, 12);
  const lanterns = [];
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const base = at(x, y, 0);
      const post = new THREE.Mesh(postGeo, postMat);
      post.position.set(base.x, (HEAD - 0.1) / 2, base.z);
      post.castShadow = true;
      const mat = new THREE.MeshStandardMaterial({ color: 0x3a3f4c, roughness: 0.3, emissive: WARM, emissiveIntensity: 0 });
      const head = new THREE.Mesh(headGeo, mat);
      head.position.copy(at(x, y));
      const halo = new THREE.Sprite(
        new THREE.SpriteMaterial({ map: haloTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }),
      );
      halo.position.copy(at(x, y));
      halo.scale.setScalar(1.5);
      scene.add(post, head, halo);
      lanterns.push({ x, y, mat, halo });
    }
  }
  const setLantern = (L, level) => {
    L.mat.emissiveIntensity = Math.max(0.12, 2.2 * level); // dark ones still hint at the grid
    L.mat.color.setHex(level > 0.05 ? 0xffe2b0 : 0x3a3f4c);
    L.halo.visible = level > 0.02;
    L.halo.material.opacity = level;
  };

  // ---- Beams (edges, diagonals) and rings (probes) ----
  const beamGeo = new THREE.CylinderGeometry(1, 1, 1, 8, 1, true);
  beamGeo.translate(0, 0.5, 0);
  beamGeo.rotateX(Math.PI / 2); // along +z, from 0 to 1
  const beams = Array.from({ length: 64 }, () => {
    const m = new THREE.Mesh(beamGeo, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }));
    m.visible = false;
    scene.add(m);
    return m;
  });
  let beamCount = 0;
  /** Beam from world point a towards b, grown to fraction k. */
  const beam = (a, b, color, k = 1, opacity = 0.95, width = 0.05) => {
    if (k <= 0 || beamCount >= beams.length) return;
    const m = beams[beamCount++];
    const len = a.distanceTo(b) * k;
    m.visible = true;
    m.position.copy(a);
    m.lookAt(b);
    m.scale.set(width, width, Math.max(1e-3, len));
    m.material.color.setHex(color);
    m.material.opacity = opacity;
  };
  /** Closed outline of a square (corners as grid spots), growing edge by edge with k. */
  const outline = (corners, color, k = 1, opacity = 0.95) => {
    const f = clamp01(k) * 4;
    for (let e = 0; e < 4; e++) {
      const [ax, ay] = corners[e];
      const [bx, by] = corners[(e + 1) % 4];
      beam(at(ax, ay), at(bx, by), color, clamp01(f - e), opacity);
    }
  };

  const ringGeo = new THREE.TorusGeometry(0.34, 0.04, 8, 32);
  ringGeo.rotateX(Math.PI / 2);
  const rings = Array.from({ length: 16 }, () => {
    const m = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ transparent: true }));
    m.visible = false;
    scene.add(m);
    return m;
  });
  let ringCount = 0;
  const ring = (x, y, color, scale = 1, opacity = 1) => {
    if (ringCount >= rings.length) return;
    const m = rings[ringCount++];
    m.visible = true;
    m.position.copy(at(x, y));
    m.scale.setScalar(scale);
    m.material.color.setHex(color);
    m.material.opacity = opacity;
  };

  // ---- Text sprites ----
  const texCache = new Map();
  const textTexture = (text, color, bg) => {
    const key = `${text}|${color}|${bg}`;
    if (!texCache.has(key)) {
      const c = document.createElement('canvas');
      c.width = 512;
      c.height = 128;
      const g = c.getContext('2d');
      g.font = 'bold 76px "JetBrains Mono", monospace';
      const w = Math.min(496, g.measureText(text).width + 64);
      if (bg) {
        g.fillStyle = bg;
        g.beginPath();
        g.roundRect(256 - w / 2, 8, w, 112, 28);
        g.fill();
      }
      g.fillStyle = color;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(text, 256, 68);
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      texCache.set(key, tex);
      // Bounded cache: the naive scene's counter changes every few frames.
      if (texCache.size > 48) {
        const [oldKey, old] = texCache.entries().next().value;
        texCache.delete(oldKey);
        old.dispose();
      }
    }
    return texCache.get(key);
  };
  const makeSprite = (w, h) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false, depthTest: false }));
    s.scale.set(w, h, 1);
    s.renderOrder = 10;
    s.visible = false;
    scene.add(s);
    return s;
  };
  const labels = Array.from({ length: 4 }, () => makeSprite(3.6, 0.9));
  let labelCount = 0;
  const label = (text, pos, color = '#f2b544') => {
    const s = labels[labelCount++];
    const tex = textTexture(text, color, 'rgba(8,10,18,0.8)');
    if (s.material.map !== tex) {
      s.material.map = tex;
      s.material.needsUpdate = true;
    }
    const big = (renderer?.domElement.clientWidth ?? 1000) < 700 ? 1.5 : 1;
    s.scale.set(3.6 * big, 0.9 * big, 1);
    s.position.copy(pos);
    s.visible = true;
  };
  const COUNTER = at(N + 0.7, (N - 1) / 2, HEAD);

  // ---- Precomputed walks ----
  // Part 1 walk: every pair in a row, in reading order, with its probe result.
  const pairs = [];
  field.forEach((row, y) => {
    const cols = [...row].flatMap((ch, x) => (ch === '#' ? [x] : []));
    for (let i = 0; i < cols.length; i++) {
      for (let j = i + 1; j < cols.length; j++) {
        const [a, b] = [cols[i], cols[j]];
        const d = b - a;
        pairs.push({ a, b, y, d, hitA: lit(a, y + d), hitB: lit(b, y + d) });
      }
    }
  });
  const squareOf = (pr) => [[pr.a, pr.y], [pr.b, pr.y], [pr.b, pr.y + pr.d], [pr.a, pr.y + pr.d]];
  const axisColour = (pr) => SQ[axis.findIndex((s) => s[0][0] === pr.a && s[0][1] === pr.y && s[1][0] === pr.b)];

  // Naive trail: a fixed pseudo-random sequence of groups of four lit lanterns.
  const litSpots = lanterns.filter((L) => lit(L.x, L.y));
  const k4 = litSpots.length;
  const GROUPS = (k4 * (k4 - 1) * (k4 - 2) * (k4 - 3)) / 24; // C(n, 4)
  const group = (n) => [0, 1, 2, 3].map((i) => litSpots[(n * 7 + i * (5 + (n % 4)) + i * i) % litSpots.length]);

  // ---- Camera ----
  // Shift the picture down: the narration cards sit at the top of the frame.
  camera.setViewOffset(1000, 1000, 0, -170, 1000, 1000);
  camera.updateProjectionMatrix();
  const cams = {
    intro: [[v(-9, 3, 14), v(0, 0.8, 0)], [v(-2, 10, 11), v(0, 0.4, 0.4)]],
    task: [[v(-2, 10, 11), v(0, 0.4, 0.4)], [v(0, 12, 8.5), v(0, 0, 0.3)]],
    naive: [[v(0, 12, 8.5), v(0, 0, 0.3)], [v(3, 11, 9.5), v(0, 0, 0.3)]],
    edge: [[v(0, 13, 7.5), v(0, 0, 0.6)], [v(0, 13.5, 7), v(0, 0, 0.6)]],
    rotate: [[v(0, 13.5, 7), v(0, 0, 0.6)], [v(-2, 12.5, 8.5), v(0, 0, 0.6)]],
    diagonal: [[v(-2, 12.5, 8.5), v(-0.8, 0, 1.2)], [v(-1, 11, 8.5), v(-0.8, 0, 1.6)]],
    parity: [[v(-3, 10, 6), v(-2.2, 0, -1.6)], [v(-2.5, 9.5, 5.5), v(-2.2, 0, -1.6)]],
    twice: [[v(0, 10.5, 8), v(0, 0, 0.6)], [v(1, 10, 8), v(0, 0, 0.6)]],
    boxes: [[v(-2, 11, 6), v(-1.7, 0, -1.4)], [v(-1, 11, 6.5), v(-1.7, 0, -1.4)]],
    outro: [[v(0, 12, 9), v(0, 0, 0.4)], [v(6, 16, 14), v(0, 0, 0)]],
  };

  function update(sceneKey, p, { t }) {
    beamCount = ringCount = labelCount = 0;
    for (const m of [...beams, ...rings, ...labels]) m.visible = false;
    for (const L of lanterns) setLantern(L, lit(L.x, L.y) ? 1 : 0);
    const flicker = (L) => 0.9 + 0.1 * Math.sin(t * 7 + L.x * 3 + L.y * 5);

    if (sceneKey === 'intro') {
      // Lanterns light up row by row, like a wave.
      for (const L of lanterns) setLantern(L, lit(L.x, L.y) ? seg(p, 0.15 + (L.x + L.y) * 0.05, 0.25 + (L.x + L.y) * 0.05) * flicker(L) : 0);
    }

    if (sceneKey === 'task') {
      outline(axis[0], SQ[0], seg(p, 0.6, 0.85));
      if (p > 0.6) for (const [x, y] of axis[0]) ring(x, y, SQ[0], 1 + 0.08 * Math.sin(t * 4));
    }

    if (sceneKey === 'naive') {
      // Groups of four flicker by, faster and faster: far too many to check.
      const n = Math.floor(t * (4 + p * 20));
      const gr = group(n);
      for (const L of gr) ring(L.x, L.y, BAD, 0.9);
      for (let i = 0; i < 4; i++) {
        const A = gr[i];
        const B = gr[(i + 1) % 4];
        beam(at(A.x, A.y), at(B.x, B.y), 0x9aa3b5, 1, 0.5, 0.03);
      }
      label(`#${(n % GROUPS) + 1} / ${GROUPS}`, COUNTER, '#ff8a7a');
    }

    if (sceneKey === 'edge') {
      // Walk all pairs in each row; probe d rows further down.
      const q = seg(p, 0.12, 0.9) * pairs.length;
      let found = 0;
      pairs.forEach((pr, i) => {
        const local = q - i;
        const square = pr.hitA && pr.hitB;
        if (local >= 1) {
          if (square) {
            outline(squareOf(pr), axisColour(pr));
            found++;
          }
          return;
        }
        if (local < 0) return;
        beam(at(pr.a, pr.y), at(pr.b, pr.y), 0xfff1c0, seg(local, 0, 0.35), 0.95, 0.06);
        if (local > 0.35) {
          beam(at(pr.a, pr.y), at(pr.a, pr.y + pr.d), 0x9aa3b5, seg(local, 0.35, 0.6), 0.45, 0.025);
          beam(at(pr.b, pr.y), at(pr.b, pr.y + pr.d), 0x9aa3b5, seg(local, 0.35, 0.6), 0.45, 0.025);
        }
        if (local > 0.6) {
          ring(pr.a, pr.y + pr.d, pr.hitA ? OK : BAD);
          ring(pr.b, pr.y + pr.d, pr.hitB ? OK : BAD);
        }
        if (local > 0.75 && square) outline(squareOf(pr), axisColour(pr), seg(local, 0.75, 1));
      });
      label(`Σ ${found}`, COUNTER);
    }

    if (sceneKey === 'rotate') {
      axis.forEach((s, i) => outline(s, SQ[i], 1, 0.45));
      let n = axis.length;
      tilted.forEach((s, i) => {
        const k = seg(p, 0.3 + i * 0.12, 0.42 + i * 0.12);
        outline(s, SQ[axis.length + i], k);
        if (k >= 1) n++;
      });
      label(`Σ ${n}`, COUNTER);
    }

    if (sceneKey === 'diagonal') {
      // Diagonal A–C fixes the square; turn the half-diagonal by ±90° around the centre.
      const [A, B, C, D] = tilted[0];
      const col = SQ[axis.length];
      const mid = [(A[0] + C[0]) / 2, (A[1] + C[1]) / 2];
      const half = [(C[0] - A[0]) / 2, (C[1] - A[1]) / 2];
      ring(...A, 0xfff1c0);
      ring(...C, 0xfff1c0);
      beam(at(...A), at(...C), 0xfff1c0, seg(p, 0.12, 0.3), 0.95, 0.05);
      if (p > 0.3) ring(...mid, 0xffffff, 0.45);
      if (p > 0.38) {
        const turn = (Math.PI / 2) * ease(seg(p, 0.4, 0.62));
        for (const sgn of [1, -1]) {
          const a = sgn * turn;
          const hx = half[0] * Math.cos(a) - half[1] * Math.sin(a);
          const hy = half[0] * Math.sin(a) + half[1] * Math.cos(a);
          beam(at(...mid), at(mid[0] + hx, mid[1] + hy), 0xffffff, 1, 0.8, 0.035);
        }
      }
      if (p > 0.64) {
        ring(...B, OK);
        ring(...D, OK);
      }
      outline(tilted[0], col, seg(p, 0.7, 0.92));
    }

    if (sceneKey === 'parity') {
      // Diagonal (0,0)–(1,2): centre (0.5, 1), corners would be (1.5, 0.5) and (−0.5, 1.5).
      const A = [0, 0];
      const C = [1, 2];
      ring(...A, 0xfff1c0);
      ring(...C, 0xfff1c0);
      beam(at(...A), at(...C), 0xfff1c0, seg(p, 0.12, 0.3), 0.95, 0.05);
      const mid = [0.5, 1];
      if (p > 0.3) ring(...mid, 0xffa94d, 0.45);
      const k = seg(p, 0.38, 0.6);
      for (const corner of [[1.5, 0.5], [-0.5, 1.5]]) {
        beam(at(...mid), at(...corner), 0xffffff, k, 0.8, 0.035);
        if (p > 0.6) {
          ring(...corner, BAD, 1 + 0.12 * Math.sin(t * 6));
        }
      }
      if (p > 0.62) label('✗  ½', at(2.6, 1, HEAD), '#ff8a7a');
    }

    if (sceneKey === 'twice') {
      // The same diamond, found once through each diagonal.
      const S = tilted[1];
      const col = SQ[axis.length + 1];
      const diags = [[S[0], S[2]], [S[1], S[3]]];
      let hits = 0;
      diags.forEach(([A, C], i) => {
        const a = 0.12 + i * 0.36;
        const k = seg(p, a, a + 0.12);
        if (k <= 0) return;
        const active = p < a + 0.36 || i === 1;
        beam(at(...A), at(...C), active ? 0xfff1c0 : 0x9aa3b5, k, active ? 0.95 : 0.5, 0.05);
        if (active) {
          ring(...A, 0xfff1c0);
          ring(...C, 0xfff1c0);
        }
        if (p > a + 0.14) hits++;
      });
      outline(S, col, seg(p, 0.26, 0.4), 0.95);
      label(p > 0.86 ? `${hits} ÷ 2 = 1` : `Σ ${hits}`, COUNTER);
    }

    if (sceneKey === 'boxes') {
      // A fully lit 4×4 corner; the 3×3 frame holds three squares.
      for (const L of lanterns) setLantern(L, L.x <= 3 && L.y <= 3 ? flicker(L) : 0.06);
      const s = 3;
      outline([[0, 0], [s, 0], [s, s], [0, s]], 0xffffff, seg(p, 0.1, 0.25), 0.25);
      let n = 0;
      for (let a = 0; a < s; a++) {
        const corners = [[a, 0], [s, a], [s - a, s], [0, s - a]];
        const k = seg(p, 0.28 + a * 0.15, 0.4 + a * 0.15);
        outline(corners, SQ[(a * 3) % SQ.length], k);
        if (k >= 1) n++;
      }
      label(p > 0.8 ? '4×4: 20' : `s = 3: ${n}`, at(5.2, 1.5, HEAD));
    }

    if (sceneKey === 'outro') {
      [...axis, ...tilted].forEach((s, i) => outline(s, SQ[i], 1, 0.6 + 0.35 * Math.sin(t * 2 + i)));
      for (const L of lanterns) if (lit(L.x, L.y)) setLantern(L, flicker(L));
    }

    // Camera: scene path, pulled back on narrow (portrait) screens so the field stays in view.
    const [[fp, ft], [tp, tt]] = cams[sceneKey];
    const k = ease(p);
    const target = lerpV(ft, tt, k);
    const pos = lerpV(fp, tp, k);
    const aspect = camera.aspect || 16 / 9;
    // Small stages (phones): cards and subtitles take a bigger share of the frame.
    const small = (renderer?.domElement.clientWidth ?? 1000) < 700 ? 1.3 : 1;
    const pull = 1.28 * small * (aspect < 1.3 ? Math.min(2.4, 1.45 / aspect) : 1);
    camera.position.copy(target.clone().add(pos.sub(target).multiplyScalar(pull)));
    camera.lookAt(target);
  }

  return { update };
}
