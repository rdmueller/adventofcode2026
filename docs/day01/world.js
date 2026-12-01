// Day 1 world: crates with IDs fall in, sort themselves into stacks (the Map),
// the top three glow. Everything is computed from (scene, progress) — no hidden state.

const SCENES = ['intro', 'list', 'count', 'top3', 'rare3', 'map', 'topk', 'tie', 'outro'];
const CRATE = 0.8;
const GAP = 0.06;

const clamp01 = (x) => Math.min(1, Math.max(0, x));
const ease = (x) => (x < 0.5 ? 2 * x * x : 1 - (-2 * x + 2) ** 2 / 2);
const bounce = (x) => {
  const n = 7.5625;
  const d = 2.75;
  if (x < 1 / d) return n * x * x;
  if (x < 2 / d) return n * (x -= 1.5 / d) * x + 0.75;
  if (x < 2.5 / d) return n * (x -= 2.25 / d) * x + 0.9375;
  return n * (x -= 2.625 / d) * x + 0.984375;
};
const stagger = (p, i, n, spread, len) => clamp01((p - (i / n) * spread) / len);

export function createWorld({ THREE, scene, camera, script }) {
  const { ids, tieCrate } = script.data;
  const lerpV = (a, b, k) => new THREE.Vector3().lerpVectors(a, b, k);
  const v = (x, y, z) => new THREE.Vector3(x, y, z);

  // ---- Model: frequency table, stacks ordered by count desc, then smaller ID ----
  const counts = new Map();
  for (const id of ids) counts.set(id, (counts.get(id) ?? 0) + 1);
  const order = [...counts.keys()].sort((a, b) => counts.get(b) - counts.get(a) || a - b);
  const top3 = new Set(order.slice(0, 3));
  const rare3 = new Set(order.slice(-3));
  const stackX = (id) => (order.indexOf(id) - (order.length - 1) / 2) * 1.7;
  const slotY = (slot) => CRATE / 2 + slot * (CRATE + GAP);

  // ---- Stage ----
  scene.background = new THREE.Color(0x120e0b);
  scene.fog = new THREE.Fog(0x120e0b, 14, 42);
  scene.add(new THREE.HemisphereLight(0xffe2b8, 0x1a120c, 0.55));
  const lamp = new THREE.SpotLight(0xffd59a, 140, 40, Math.PI / 4.5, 0.5, 1.6);
  lamp.position.set(0, 11, 3);
  lamp.target.position.set(0, 0, 0);
  lamp.castShadow = true;
  lamp.shadow.mapSize.set(1024, 1024);
  scene.add(lamp, lamp.target);
  const rim = new THREE.DirectionalLight(0x8fb4ff, 0.35);
  rim.position.set(-8, 6, -10);
  scene.add(rim);

  const plankTexture = (base, lines) => {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = base;
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < lines; i++) {
      g.fillStyle = `rgba(0,0,0,${0.15 + (i % 3) * 0.07})`;
      g.fillRect(0, (i * 256) / lines, 256, 3);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    return tex;
  };

  const floorTex = plankTexture('#4a3a2c', 8);
  floorTex.repeat.set(10, 10);
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(80, 80),
    new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.95 }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  const wallTex = plankTexture('#2e241c', 6);
  wallTex.rotation = Math.PI / 2;
  wallTex.repeat.set(12, 3);
  const wall = new THREE.Mesh(
    new THREE.PlaneGeometry(60, 16),
    new THREE.MeshStandardMaterial({ map: wallTex, roughness: 1 }),
  );
  wall.position.set(0, 8, -9);
  wall.receiveShadow = true;
  scene.add(wall);

  // Dust motes drifting in the lamp light.
  const DUST = 700;
  const dustBase = new Float32Array(DUST * 3);
  for (let i = 0; i < DUST; i++) {
    dustBase[i * 3] = (Math.random() - 0.5) * 24;
    dustBase[i * 3 + 1] = Math.random() * 10;
    dustBase[i * 3 + 2] = -9 + Math.random() * 13;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustBase.slice(), 3));
  const dust = new THREE.Points(
    dustGeo,
    new THREE.PointsMaterial({ color: 0xffe6c0, size: 0.035, transparent: true, opacity: 0.5 }),
  );
  scene.add(dust);

  // ---- Crates ----
  const hue = (id) => ((id * 47) % 360) / 360;
  const crateTexture = (id) => {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const g = c.getContext('2d');
    const base = new THREE.Color().setHSL(hue(id), 0.45, 0.42);
    g.fillStyle = `#${base.getHexString()}`;
    g.fillRect(0, 0, 256, 256);
    g.strokeStyle = 'rgba(0,0,0,0.35)';
    g.lineWidth = 14;
    g.strokeRect(7, 7, 242, 242);
    g.lineWidth = 4;
    for (const y of [86, 170]) {
      g.beginPath();
      g.moveTo(14, y);
      g.lineTo(242, y);
      g.stroke();
    }
    g.fillStyle = '#fff7ea';
    g.font = 'bold 120px "JetBrains Mono", monospace';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(String(id), 128, 136);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  };

  const materials = new Map();
  for (const id of new Set([...ids, tieCrate])) {
    const tex = crateTexture(id);
    materials.set(
      id,
      new THREE.MeshStandardMaterial({
        map: tex,
        roughness: 0.8,
        emissiveMap: tex,
        emissive: 0xffffff,
        emissiveIntensity: 0,
      }),
    );
  }

  const boxGeo = new THREE.BoxGeometry(CRATE, CRATE, CRATE);
  const makeCrate = (id) => {
    const mesh = new THREE.Mesh(boxGeo, materials.get(id));
    mesh.castShadow = mesh.receiveShadow = true;
    scene.add(mesh);
    return mesh;
  };

  const seen = new Map();
  const crates = ids.map((id, i) => {
    const slot = seen.get(id) ?? 0;
    seen.set(id, slot + 1);
    const spacing = 0.88;
    return {
      id,
      i,
      mesh: makeCrate(id),
      line: v((i - (ids.length - 1) / 2) * spacing, CRATE / 2, 2.6),
      stack: v(stackX(id), slotY(slot), -1),
      spin: ((i * 37) % 11) / 11 - 0.5,
      // Messy but non-overlapping: 2 rows × 11 slots, permuted, with a little jitter.
      // A rotated crate needs up to 0.8·√2 ≈ 1.13; slots are ≥ 1.17 apart.
      heap: v(-6.25 + ((i * 7) % 11) * 1.25 + (((i * 13) % 5) - 2) * 0.02, CRATE / 2, -5.4 + Math.floor(i / 11) * 1.4 + ((i % 3) - 1) * 0.15),
      heapRot: ((i * 71) % 13) / 13 * Math.PI,
    };
  });
  const extra = {
    mesh: makeCrate(tieCrate),
    stack: v(stackX(tieCrate), slotY(counts.get(tieCrate)), -1),
  };

  // ---- Count labels above stacks ----
  const labelTextures = new Map();
  const labelTexture = (text, color) => {
    const key = `${text}|${color}`;
    if (!labelTextures.has(key)) {
      const c = document.createElement('canvas');
      c.width = 256;
      c.height = 128;
      const g = c.getContext('2d');
      g.fillStyle = color;
      g.font = 'bold 84px "JetBrains Mono", monospace';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(text, 128, 64);
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      labelTextures.set(key, tex);
    }
    return labelTextures.get(key);
  };
  const labels = new Map(
    order.map((id) => {
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false }));
      sprite.scale.set(1.3, 0.65, 1);
      scene.add(sprite);
      return [id, sprite];
    }),
  );

  // ---- Camera path: [from, to] per scene, each "to" equals next "from" ----
  const cams = {
    intro: [[v(0, 2.2, 24), v(0, 2.5, -3)], [v(0, 6, 17), v(0, 1, 0)]],
    list: [[v(0, 6, 17), v(0, 1, 0)], [v(2.5, 6.5, 15.5), v(0, 1, 0.5)]],
    count: [[v(2.5, 6.5, 15.5), v(0, 1, 0.5)], [v(-2, 7, 14), v(0, 1.5, -1)]],
    top3: [[v(-2, 7, 14), v(0, 1.5, -1)], [v(-3.2, 8.5, 13), v(-3, 4.4, -1)]],
    rare3: [[v(-3.2, 8.5, 13), v(-3, 4.4, -1)], [v(3.72, 5.6, 11.45), v(2.5, 2.6, -1)]],
    map: [[v(3.72, 5.6, 11.45), v(2.5, 2.6, -1)], [v(-3.72, 5.6, 11.45), v(0, 2.8, -1)]],
    topk: [[v(-3.72, 5.6, 11.45), v(0, 2.8, -1)], [v(0, 10, 13), v(0, 2.4, -1)]],
    tie: [[v(0, 10, 13), v(0, 2.4, -1)], [v(-0.8, 5, 10), v(-0.85, 2.8, -1)]],
    outro: [[v(-0.8, 5, 10), v(-0.85, 2.8, -1)], [v(0, 14, 21), v(0, 1, -1)]],
  };

  /** Which end of the ranking a stack belongs to in this scene: 'top', 'rare' or null. */
  const highlight = (id, sceneKey) => {
    const top = top3.has(id) ? 'top' : null;
    const rare = rare3.has(id) ? 'rare' : null;
    if (sceneKey === 'top3' || sceneKey === 'tie') return top;
    if (sceneKey === 'rare3') return rare;
    if (['map', 'topk', 'outro'].includes(sceneKey)) return top ?? rare;
    return null;
  };

  const glowFor = (id, sceneKey, p, t) => {
    const pulse = 0.5 + 0.5 * Math.sin(t * 4);
    const h = highlight(id, sceneKey);
    if (sceneKey === 'top3' || sceneKey === 'rare3') return h ? clamp01(p * 3) * (0.3 + 0.3 * pulse) : 0;
    if (sceneKey === 'tie') {
      const contenders = id === order[2] || id === tieCrate;
      return contenders && p > 0.25 ? 0.2 + 0.5 * pulse : h ? 0.2 : 0;
    }
    return h ? 0.35 : 0;
  };

  function update(sceneKey, p, { t }) {
    const s = SCENES.indexOf(sceneKey);
    const at = (name) => SCENES.indexOf(name);

    // Camera
    const [[fromPos, fromTarget], [toPos, toTarget]] = cams[sceneKey];
    const k = ease(p);
    camera.position.copy(lerpV(fromPos, toPos, k));
    if (sceneKey === 'map') {
      const angle = 0.29 - k * 0.58;
      camera.position.set(Math.sin(angle) * 13, 5.6, -1 + Math.cos(angle) * 13);
    }
    camera.lookAt(lerpV(fromTarget, toTarget, k));

    // Lamp flicker and dust drift (purely time based)
    lamp.intensity = 140 * (0.93 + 0.07 * Math.sin(t * 13) * Math.sin(t * 3.1));
    const pos = dustGeo.attributes.position.array;
    for (let i = 0; i < DUST; i++) {
      pos[i * 3] = dustBase[i * 3] + Math.sin(t * 0.3 + i) * 0.4;
      pos[i * 3 + 1] = (dustBase[i * 3 + 1] + t * 0.08 * ((i % 5) + 1) * 0.3) % 10;
      pos[i * 3 + 2] = dustBase[i * 3 + 2] + Math.cos(t * 0.25 + i * 0.7) * 0.4;
    }
    dustGeo.attributes.position.needsUpdate = true;

    // Crates
    const arrived = new Map();
    for (const c of crates) {
      const m = c.mesh;
      m.rotation.set(0, 0, 0);
      m.visible = true;
      if (s < at('list')) {
        m.position.copy(c.heap);
        m.rotation.y = c.heapRot;
        continue;
      }
      if (s === at('list')) {
        const local = ease(stagger(p, c.i, ids.length, 0.7, 0.16));
        m.position.copy(lerpV(c.heap, c.line, local));
        m.position.y += Math.sin(Math.PI * local) * 3;
        m.rotation.y = (1 - local) * c.heapRot;
        continue;
      }
      if (s === at('count')) {
        const local = ease(stagger(p, c.i, ids.length, 0.72, 0.16));
        m.position.copy(lerpV(c.line, c.stack, local));
        m.position.y += Math.sin(Math.PI * local) * 2.2;
        m.rotation.y = Math.sin(Math.PI * local) * c.spin * 2;
        if (local >= 1) arrived.set(c.id, (arrived.get(c.id) ?? 0) + 1);
        continue;
      }
      m.position.copy(c.stack);
    }

    // Extra crate for the tie scene
    const e = extra.mesh;
    e.visible = s >= at('tie') && (s > at('tie') || p > 0.12);
    if (e.visible) {
      const local = s > at('tie') ? 1 : clamp01((p - 0.12) / 0.15);
      e.position.copy(extra.stack);
      e.position.y += (1 - bounce(local)) * 8;
    }

    // Glow + dimming of the losers in the ranking scenes
    for (const [id, mat] of materials) {
      mat.emissiveIntensity = glowFor(id, sceneKey, p, t);
      mat.emissive.set(highlight(id, sceneKey) === 'rare' ? 0x8cc8ff : 0xffffff);
      const dim = s >= at('top3') && s < at('tie') && !highlight(id, sceneKey) ? 0.45 : 1;
      mat.color.setScalar(dim);
    }

    // Labels: live count while stacking, full count afterwards
    for (const [id, sprite] of labels) {
      let n = 0;
      if (s === at('count')) n = arrived.get(id) ?? 0;
      else if (s > at('count')) n = counts.get(id) + (id === tieCrate && e.visible && s >= at('tie') ? 1 : 0);
      sprite.visible = n > 0;
      if (!n) continue;
      const tie = s === at('tie') && p > 0.25 && (id === order[2] || id === tieCrate);
      const h = highlight(id, sceneKey);
      const color = tie ? '#ff7a5c' : h === 'top' ? '#f2b544' : h === 'rare' ? '#8cc8ff' : '#f3ece4';
      const tex = labelTexture(`×${n}`, color);
      if (sprite.material.map !== tex) {
        sprite.material.map = tex;
        sprite.material.needsUpdate = true;
      }
      sprite.position.set(stackX(id), slotY(n) + 0.25, -1);
    }
  }

  return { update };
}
