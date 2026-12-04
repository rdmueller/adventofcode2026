// Day 4 world: a bead workshop. A chain of coloured beads lies on a dark table;
// cloudy beads (colour unknown) are milky glass. Below the chain sit the loop's
// slots: bead i drops into slot i mod p, and each slot may only ever see one colour.
// Everything is computed from (scene, progress) — no hidden state.

const S = 0.9; // distance between beads on the chain
const R = 0.3; // bead radius
const SLOT_Z = 1.9; // slots sit this far in front of the chain
const COLOURS = { r: 0xe8484a, o: 0xf28c28, y: 0xf2d43c, g: 0x4cc46a, b: 0x3f86e8, v: 0x9a5be0 };
const CLOUD = 0xc9d2e3;
const OK = 0x7cf29a;
const BAD = 0xff5a5a;

const clamp01 = (x) => Math.min(1, Math.max(0, x));
const ease = (x) => (x < 0.5 ? 2 * x * x : 1 - (-2 * x + 2) ** 2 / 2);
const seg = (p, a, b) => clamp01((p - a) / (b - a));

/** Walk the slot test for loop length p: per bead, where it goes and whether it clashes. */
export const slotWalk = (chain, p) => {
  const slot = new Array(p).fill('?');
  const steps = [];
  for (let i = 0; i < chain.length; i++) {
    const ch = chain[i];
    const k = i % p;
    const clash = ch !== '?' && slot[k] !== '?' && slot[k] !== ch;
    if (!clash && ch !== '?' && slot[k] === '?') slot[k] = ch;
    steps.push({ i, ch, k, clash });
    if (clash) break;
  }
  return { steps, fits: !steps.at(-1)?.clash };
};

export function createWorld({ THREE, scene, camera, renderer, script }) {
  const { clean, wild, trap, glue } = script.data;
  const v = (x, y, z) => new THREE.Vector3(x, y, z);
  const lerpV = (a, b, k) => new THREE.Vector3().lerpVectors(a, b, k);

  // ---- Stage: a dark workbench ----
  scene.background = new THREE.Color(0x0c0a10);
  scene.fog = new THREE.Fog(0x0c0a10, 22, 50);
  scene.add(new THREE.HemisphereLight(0xd8d0ff, 0x1a1208, 0.55));
  const lamp = new THREE.SpotLight(0xfff0d8, 60, 40, 0.75, 0.5, 1.4);
  lamp.position.set(0, 12, 4);
  lamp.castShadow = true;
  lamp.shadow.mapSize.set(1024, 1024);
  scene.add(lamp, lamp.target);

  const woodTex = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = '#2a1c12';
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 70; i++) {
      g.strokeStyle = `rgba(${60 + ((i * 29) % 40)},${38 + ((i * 17) % 20)},22,0.5)`;
      g.lineWidth = 1 + (i % 3);
      g.beginPath();
      const y = (i * 37) % 256;
      g.moveTo(0, y);
      g.bezierCurveTo(80, y + 6, 170, y - 6, 256, y + 2);
      g.stroke();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(6, 6);
    return tex;
  })();
  const table = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.85 }));
  table.rotation.x = -Math.PI / 2;
  table.receiveShadow = true;
  scene.add(table);

  // ---- Beads (pooled) ----
  const beadGeo = new THREE.SphereGeometry(R, 24, 16);
  const beads = Array.from({ length: 160 }, () => {
    const m = new THREE.Mesh(beadGeo, new THREE.MeshStandardMaterial({ roughness: 0.25, metalness: 0.1, transparent: true }));
    m.castShadow = true;
    m.visible = false;
    scene.add(m);
    return m;
  });
  let beadCount = 0;
  const bead = (ch, pos, { scale = 1, opacity = 1, glow = 0 } = {}) => {
    if (beadCount >= beads.length) return;
    const m = beads[beadCount++];
    m.visible = true;
    m.position.copy(pos);
    m.scale.setScalar(scale);
    const cloudy = ch === '?';
    m.material.color.setHex(cloudy ? CLOUD : COLOURS[ch]);
    m.material.emissive.setHex(cloudy ? 0x000000 : COLOURS[ch]);
    m.material.emissiveIntensity = glow;
    m.material.opacity = (cloudy ? 0.42 : 1) * opacity;
    m.material.roughness = cloudy ? 0.9 : 0.25;
  };

  // ---- Thread and marks (pooled thin cylinders) ----
  const rodGeo = new THREE.CylinderGeometry(1, 1, 1, 8, 1, true);
  rodGeo.translate(0, 0.5, 0);
  rodGeo.rotateX(Math.PI / 2);
  const rods = Array.from({ length: 80 }, () => {
    const m = new THREE.Mesh(rodGeo, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }));
    m.visible = false;
    scene.add(m);
    return m;
  });
  let rodCount = 0;
  const rod = (a, b, color, k = 1, opacity = 0.9, width = 0.03) => {
    if (k <= 0 || rodCount >= rods.length) return;
    const m = rods[rodCount++];
    m.visible = true;
    m.position.copy(a);
    m.lookAt(b);
    m.scale.set(width, width, Math.max(1e-3, a.distanceTo(b) * k));
    m.material.color.setHex(color);
    m.material.opacity = opacity;
  };

  // ---- Slots: open trays in front of the chain ----
  const trayGeo = new THREE.BoxGeometry(0.82, 0.08, 0.82);
  const trays = Array.from({ length: 24 }, () => {
    const m = new THREE.Mesh(trayGeo, new THREE.MeshStandardMaterial({ color: 0x40362e, roughness: 0.7, emissive: 0x000000 }));
    m.receiveShadow = true;
    m.visible = false;
    scene.add(m);
    return m;
  });
  let trayCount = 0;
  const tray = (pos, state = 0) => {
    const m = trays[trayCount++];
    m.visible = true;
    m.position.copy(pos);
    m.material.emissive.setHex(state < 0 ? BAD : state > 0 ? OK : 0x000000);
    m.material.emissiveIntensity = state ? 0.6 : 0;
  };

  // ---- Text sprites ----
  const texCache = new Map();
  const textTexture = (text, color) => {
    const key = `${text}|${color}`;
    if (!texCache.has(key)) {
      const c = document.createElement('canvas');
      c.width = 512;
      c.height = 128;
      const g = c.getContext('2d');
      g.font = 'bold 72px "JetBrains Mono", monospace';
      const w = Math.min(496, g.measureText(text).width + 64);
      g.fillStyle = 'rgba(10,8,16,0.82)';
      g.beginPath();
      g.roundRect(256 - w / 2, 8, w, 112, 28);
      g.fill();
      g.fillStyle = color;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(text, 256, 68);
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      texCache.set(key, tex);
      if (texCache.size > 48) {
        const [oldKey, old] = texCache.entries().next().value;
        texCache.delete(oldKey);
        old.dispose();
      }
    }
    return texCache.get(key);
  };
  const labels = Array.from({ length: 6 }, () => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false, depthTest: false }));
    s.renderOrder = 10;
    s.visible = false;
    scene.add(s);
    return s;
  });
  let labelCount = 0;
  const label = (text, pos, color = '#f2b544', size = 1) => {
    const s = labels[labelCount++];
    const tex = textTexture(text, color);
    if (s.material.map !== tex) {
      s.material.map = tex;
      s.material.needsUpdate = true;
    }
    const big = ((renderer?.domElement.clientWidth ?? 1000) < 700 ? 1.45 : 1) * size;
    s.scale.set(3.2 * big, 0.8 * big, 1);
    s.position.copy(pos);
    s.visible = true;
  };

  // ---- Layout helpers ----
  const chainX = (i, n) => (i - (n - 1) / 2) * S;
  const chainPos = (i, n, z = 0) => v(chainX(i, n), R, z);
  const slotPos = (k, p, z = SLOT_Z) => v((k - (p - 1) / 2) * S * 1.25, 0.04, z);

  /** Chain of beads with its thread. */
  const drawChain = (chain, { z = 0, opacity = 1, dim = () => false, glow = () => 0, xShift = 0 } = {}) => {
    const n = chain.length;
    if (n > 1) rod(v(chainX(0, n) - 0.5 + xShift, R, z), v(chainX(n - 1, n) + 0.5 + xShift, R, z), 0xd8cbb0, 1, 0.5 * opacity, 0.015);
    [...chain].forEach((ch, i) => {
      const pos = chainPos(i, n, z);
      pos.x += xShift;
      bead(ch, pos, { opacity: dim(i) ? 0.25 * opacity : opacity, glow: glow(i) });
    });
  };

  /**
   * Animate the slot test for loop length p, progress k in [0, 1].
   * Beads copy down into their slot, one after the other; a clash flashes red.
   * Returns 'run' | 'fit' | 'clash'.
   */
  const drawSlots = (chain, p, k, { z = SLOT_Z } = {}) => {
    const n = chain.length;
    const { steps, fits } = slotWalk(chain, p);
    const q = k * steps.length;
    const stacks = new Array(p).fill(0);
    const firstColour = new Array(p).fill('?');
    let clashSlot = -1;
    steps.forEach((st, idx) => {
      const local = q - idx;
      if (local <= 0) return;
      const t = ease(clamp01(local));
      const from = chainPos(st.i, n);
      const h = stacks[st.k];
      const to = slotPos(st.k, p, z);
      to.y = R + 0.1 + h * 0.18;
      const pos = lerpV(from, to, t);
      pos.y += Math.sin(t * Math.PI) * 1.1;
      bead(st.ch, pos, { scale: 0.75, glow: st.clash && local >= 1 ? 0.9 : 0 });
      if (local >= 1) {
        stacks[st.k]++;
        if (st.ch !== '?' && firstColour[st.k] === '?') firstColour[st.k] = st.ch;
        if (st.clash) clashSlot = st.k;
      }
    });
    const done = q >= steps.length;
    for (let s = 0; s < p; s++) tray(slotPos(s, p, z), s === clashSlot ? -1 : done && fits ? 1 : 0);
    if (clashSlot >= 0) return 'clash';
    return done ? 'fit' : 'run';
  };

  /** Several attempts p = 1, 2, … within one progress window; returns the attempt shown. */
  const attempts = (chain, ps, p0, p1, z = SLOT_Z) => {
    const span = (p1 - p0) / ps.length;
    const i = Math.min(ps.length - 1, Math.max(0, Math.floor((clamp01((pClamp - p0) / (p1 - p0)) * ps.length) - 1e-9)));
    const pp = ps[i];
    const k = seg(pClamp, p0 + i * span, p0 + (i + 0.82) * span);
    const state = drawSlots(chain, pp, k, { z });
    return { p: pp, state };
  };
  let pClamp = 0;

  const LABEL_Y = 1.9;

  // Long chain for intro/cost/glue visuals: a loop of 5 repeated, with cloudy beads sprinkled in.
  const longChain = (len, loop = 'ygbvr', cloudEvery = 4) =>
    Array.from({ length: len }, (_, i) => (i % cloudEvery === 2 || (i * 7) % 11 === 3 ? '?' : loop[i % loop.length])).join('');
  const introChain = longChain(23);
  const costChain = longChain(24, 'gbyvro', 3);
  const glued = glue.join('');

  // ---- Camera: frame a width of w world units, centred at target ----
  camera.setViewOffset(1000, 1000, 0, -150, 1000, 1000);
  camera.updateProjectionMatrix();
  const cams = {
    intro: [[v(-7, 5, 14.5), v(0, 0.3, 0.6)], [v(0, 13, 14), v(0, 0.3, 0.6)]],
    task: [[v(0, 7.5, 8.5), v(0, 0.3, 1.6)], [v(0, 7, 8), v(0, 0.3, 1.6)]],
    wild: [[v(0, 7, 7.5), v(0, 0.3, 1.6)], [v(0.5, 6.5, 7.5), v(0, 0.3, 1.6)]],
    trap: [[v(0, 6.5, 7), v(0, 0.3, 1.6)], [v(-0.5, 6.5, 7), v(0, 0.3, 1.6)]],
    slots: [[v(0, 8, 8.5), v(0, 0.3, 1.6)], [v(0.5, 7.5, 8.5), v(0, 0.3, 1.6)]],
    cost: [[v(0, 15.5, 14.5), v(0, 0.3, 2.2)], [v(0, 16, 15), v(0, 0.3, 2.4)]],
    glue: [[v(0, 8, 8.5), v(0, 0.3, 1.6)], [v(0, 7.5, 8.5), v(0, 0.3, 1.6)]],
    outro: [[v(0, 13, 14), v(0, 0.3, 1)], [v(6, 15, 16), v(0, 0, 0.5)]],
  };

  function update(sceneKey, p, { t }) {
    beadCount = rodCount = trayCount = labelCount = 0;
    pClamp = p;
    for (const m of [...beads, ...rods, ...trays, ...labels]) m.visible = false;

    if (sceneKey === 'intro') {
      // The chain slides in; a loop of five beads circles at the machine on the left.
      const n = introChain.length;
      const shown = seg(p, 0.05, 0.75) * n;
      [...introChain].forEach((ch, i) => {
        const a = clamp01(shown - i);
        if (a > 0) bead(ch, chainPos(i, n).add(v(0, (1 - a) * 1.5, 0)), { opacity: a });
      });
      if (shown >= n) rod(v(chainX(0, n) - 0.5, R, 0), v(chainX(n - 1, n) + 0.5, R, 0), 0xd8cbb0, 1, 0.5, 0.015);
      const loop = 'ygbvr';
      const centre = v(0, R + 0.4, -2);
      [...loop].forEach((ch, i) => {
        const a = t * 1.2 + (i / loop.length) * Math.PI * 2;
        bead(ch, v(centre.x + Math.cos(a) * 0.9, centre.y, centre.z + Math.sin(a) * 0.9), { glow: 0.25 });
      });
    }

    if (sceneKey === 'task') {
      const n = clean.length;
      // Copies of the loop light up in turn; the tail beyond the end is cut off.
      const copy = Math.floor(seg(p, 0.35, 0.85) * 3.999);
      drawChain(clean, { glow: (i) => (p > 0.35 && Math.floor(i / 3) === copy ? 0.6 : 0) });
      for (let c = 1; c * 3 < n + 3; c++) {
        const x = chainX(c * 3 - 0.5, n);
        if (p > 0.3) rod(v(x, 0.02, -0.6), v(x, 0.02, 0.6), 0xf2b544, 1, 0.8, 0.025);
      }
      if (p > 0.55) {
        // The cut-off part: two ghost beads past the end.
        bead('b', chainPos(n, n), { opacity: 0.18 });
        bead('r', chainPos(n + 1, n), { opacity: 0.18 });
        label('✂', v(chainX(n - 0.5, n), LABEL_Y - 0.6, 0), '#ff8a7a', 0.6);
      }
      if (p > 0.2) drawSlots(clean, 3, seg(p, 0.2, 0.9));
      label(p > 0.9 ? 'p = 3 ✓' : 'p = 3', v(slotPos(2, 3).x + 2.4, 0.6, SLOT_Z), p > 0.9 ? '#7cf29a' : '#f2b544', 0.8);
    }

    if (sceneKey === 'wild') {
      drawChain(wild);
      const { p: pp, state } = attempts(wild, [2, 3], 0.2, 0.95);
      const colour = state === 'clash' ? '#ff8a7a' : state === 'fit' ? '#7cf29a' : '#f2b544';
      label(`p = ${pp}${state === 'clash' ? ' ✗' : state === 'fit' ? ' ✓' : ''}`, v(3.3, 0.6, SLOT_Z), colour, 0.8);
    }

    if (sceneKey === 'trap') {
      // Neighbour check: the chain against itself shifted by 1 — every pair "fits".
      const n = trap.length;
      drawChain(trap);
      const k = seg(p, 0.12, 0.3);
      if (k > 0 && p < 0.62) {
        [...trap].forEach((ch, i) => {
          const pos = chainPos(i + 1, n, 1.1);
          pos.x -= (1 - k) * S;
          bead(ch, pos, { opacity: 0.85 });
        });
        for (let i = 1; i < n; i++) {
          if (p > 0.3 + i * 0.07) rod(chainPos(i, n), chainPos(i, n, 1.1), OK, 1, 0.9, 0.04);
        }
        if (p > 0.48) label('p = 1 ?', v(2.8, 0.6, 1.1), '#7cf29a', 0.8);
      }
      if (p >= 0.62) {
        const state = drawSlots(trap, 1, seg(p, 0.62, 0.9), { z: 1.6 });
        label(state === 'clash' ? 'r ≠ b ✗' : 'p = 1', v(2.8, 0.6, 1.6), state === 'clash' ? '#ff8a7a' : '#f2b544', 0.8);
      }
    }

    if (sceneKey === 'slots') {
      const chain = 'yb?y?by?';
      drawChain(chain);
      const { p: pp, state } = attempts(chain, [1, 2, 3], 0.18, 0.96);
      const colour = state === 'clash' ? '#ff8a7a' : state === 'fit' ? '#7cf29a' : '#f2b544';
      label(`p = ${pp}${state === 'clash' ? ' ✗' : state === 'fit' ? ' ✓' : ''}`, v(slotPos(pp - 1, pp).x + 2.3, 0.6, SLOT_Z), colour, 0.8);
    }

    if (sceneKey === 'cost') {
      // One row per attempt: how far does it get before the first clash?
      const n = costChain.length;
      drawChain(costChain);
      const rows = 6;
      for (let pp = 1; pp <= rows; pp++) {
        const { steps, fits } = slotWalk(costChain, pp);
        const z = 0.5 + pp * 0.62;
        const k = seg(p, 0.1 + pp * 0.08, 0.2 + pp * 0.08);
        const end = chainPos(steps.at(-1).i, n, z);
        rod(v(chainX(0, n), 0.05, z), end, fits ? OK : 0xb8a88a, k, 0.85, 0.05);
        if (k >= 1) bead(fits ? 'g' : 'r', v(end.x, 0.2, z), { scale: 0.5, glow: 0.8 });
      }
      label(p > 0.8 ? 'p = 6 ✓' : 'O(n²)', v(5, 0.6, 2.6), p > 0.8 ? '#7cf29a' : '#f2b544', 1.4);
    }

    if (sceneKey === 'glue') {
      // Three pieces drift together into one chain, then the slots test p = 3.
      const k = ease(seg(p, 0.25, 0.5));
      const n = glued.length;
      let idx = 0;
      glue.forEach((piece, j) => {
        [...piece].forEach((ch) => {
          const pos = chainPos(idx, n);
          pos.x += (j - 1) * 1.6 * (1 - k);
          bead(ch, pos);
          idx++;
        });
        if (p < 0.25) label('2', v(chainX(idx - 1.5, n) + (j - 1) * 1.6, LABEL_Y - 0.5, 0), '#f2b544', 0.5);
      });
      if (k >= 1) rod(v(chainX(0, n) - 0.5, R, 0), v(chainX(n - 1, n) + 0.5, R, 0), 0xd8cbb0, 1, 0.5, 0.015);
      if (p < 0.25) label('2 + 2 + 2 = 6', v(0, 0.6, SLOT_Z), '#f2b544', 0.8);
      if (p > 0.5) {
        const state = drawSlots(glued, 3, seg(p, 0.52, 0.8));
        label(state === 'fit' ? 'p = 3 ✓' : 'p = 3', v(slotPos(2, 3).x + 2.4, 0.6, SLOT_Z), state === 'fit' ? '#7cf29a' : '#f2b544', 0.8);
      }
    }

    if (sceneKey === 'outro') {
      drawChain(introChain, { glow: (i) => 0.25 + 0.25 * Math.sin(t * 2 + i * 0.6) });
    }

    // Camera: scene path, pulled back on narrow (portrait) screens so the chain stays in view.
    const [[fp, ft], [tp, tt]] = cams[sceneKey];
    const k = ease(p);
    const target = lerpV(ft, tt, k);
    const pos = lerpV(fp, tp, k);
    const aspect = camera.aspect || 16 / 9;
    const small = (renderer?.domElement.clientWidth ?? 1000) < 700 ? 1.15 : 1;
    const pull = 1.0 * small * (aspect < 1.3 ? Math.min(2.6, 1.5 / aspect) : 1);
    camera.position.copy(target.clone().add(pos.sub(target).multiplyScalar(pull)));
    camera.lookAt(target);
  }

  return { update };
}
