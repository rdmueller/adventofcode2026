// Day 2 world: an endless path of stepping stones in six repeating colours, a little robot
// hopping along it (lane A: program as written, lane B: greedy order), and a ring of six
// stones that shows why the path is really a circle. Everything is computed from
// (scene, progress) — no hidden state.

const SCENES = ['intro', 'task', 'run1', 'ring', 'rule2', 'run2', 'backwards', 'buckets', 'trap', 'outro'];
const HEX = [0xe5483b, 0xf08a2c, 0xf2cf3a, 0x4cb36a, 0x3f7fe0, 0x9a5ad8];
const CSS = HEX.map((h) => `#${h.toString(16).padStart(6, '0')}`);
const STONES = 34;
const S = 1.35; // distance between stones
const LANE_A = 0;
const LANE_B = 2.6;
const RING = { x: -9, z: -1, r: 2.6 };
const HOPS_END = 0.8; // run scenes: hops fill [0, HOPS_END], then the sum overlay

const clamp01 = (x) => Math.min(1, Math.max(0, x));
const ease = (x) => (x < 0.5 ? 2 * x * x : 1 - (-2 * x + 2) ** 2 / 2);
const step = (from, to) => ((to - from - 1 + 6) % 6) + 1;

/** Stone positions (cumulative index) visited by a program, starting on red at index 0. */
const route = (program, colours) => {
  const stops = [{ at: 0, colour: 0, dist: 0, sum: 0 }];
  for (const ch of program) {
    const prev = stops.at(-1);
    const colour = colours.indexOf(ch);
    const dist = step(prev.colour, colour);
    stops.push({ at: prev.at + dist, colour, dist, sum: prev.sum + dist });
  }
  return stops;
};

export function createWorld({ THREE, scene, camera, script }) {
  const { colours, program, greedy } = script.data;
  const v = (x, y, z) => new THREE.Vector3(x, y, z);
  const lerpV = (a, b, k) => new THREE.Vector3().lerpVectors(a, b, k);
  const routeA = route(program, colours);
  const routeB = route(greedy, colours);

  // ---- Stage: dusk over a meadow ----
  scene.background = new THREE.Color(0x0e1420);
  scene.fog = new THREE.Fog(0x0e1420, 16, 48);
  scene.add(new THREE.HemisphereLight(0xbcd2ff, 0x1d2a18, 0.7));
  const sun = new THREE.DirectionalLight(0xffd7a8, 1.6);
  sun.position.set(8, 14, 9);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 20, bottom: -20, near: 1, far: 60 });
  scene.add(sun, sun.target);

  const groundTex = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = '#1f3320';
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 900; i++) {
      g.fillStyle = `rgba(${60 + ((i * 37) % 40)},${90 + ((i * 53) % 60)},50,0.35)`;
      g.fillRect((i * 97) % 256, (i * 61) % 256, 2, 5);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(30, 30);
    return tex;
  })();
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(160, 160),
    new THREE.MeshStandardMaterial({ map: groundTex, roughness: 1 }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  // Fireflies.
  const FLIES = 260;
  const flyBase = new Float32Array(FLIES * 3);
  for (let i = 0; i < FLIES; i++) {
    flyBase[i * 3] = -20 + ((i * 7919) % 6000) / 100;
    flyBase[i * 3 + 1] = 0.4 + ((i * 131) % 300) / 100;
    flyBase[i * 3 + 2] = -10 + ((i * 577) % 1600) / 100;
  }
  const flyGeo = new THREE.BufferGeometry();
  flyGeo.setAttribute('position', new THREE.BufferAttribute(flyBase.slice(), 3));
  scene.add(new THREE.Points(flyGeo, new THREE.PointsMaterial({ color: 0xfff1a0, size: 0.07, transparent: true, opacity: 0.8 })));

  // ---- Stones ----
  const stoneGeo = new THREE.CylinderGeometry(0.5, 0.56, 0.22, 28);
  const stoneMats = HEX.map((h) => new THREE.MeshStandardMaterial({ color: h, roughness: 0.6, emissive: h, emissiveIntensity: 0 }));
  const lane = (z) =>
    Array.from({ length: STONES }, (_, i) => {
      const mats = stoneMats[i % 6].clone();
      const mesh = new THREE.Mesh(stoneGeo, mats);
      mesh.position.set(i * S, 0.11, z);
      mesh.castShadow = mesh.receiveShadow = true;
      scene.add(mesh);
      return mesh;
    });
  const stonesA = lane(LANE_A);
  const stonesB = lane(LANE_B);
  const ringStones = HEX.map((_, c) => {
    const mesh = new THREE.Mesh(stoneGeo, stoneMats[c].clone());
    mesh.scale.set(1.4, 1, 1.4);
    mesh.position.copy(ringPos(c, 0.11));
    mesh.castShadow = mesh.receiveShadow = true;
    scene.add(mesh);
    return mesh;
  });
  function ringPos(c, y) {
    // Clockwise seen from the camera (which looks along -z): r at the top, then o, y, g, b, v.
    const a = (c / 6) * Math.PI * 2;
    return v(RING.x + Math.sin(a) * RING.r, y, RING.z - Math.cos(a) * RING.r);
  }

  // ---- Text sprites ----
  const texCache = new Map();
  const textTexture = (text, color, bg) => {
    const key = `${text}|${color}|${bg}`;
    if (!texCache.has(key)) {
      const c = document.createElement('canvas');
      c.width = 256;
      c.height = 128;
      const g = c.getContext('2d');
      if (bg) {
        g.fillStyle = bg;
        g.beginPath();
        g.roundRect(8, 8, 240, 112, 28);
        g.fill();
      }
      g.fillStyle = color;
      g.font = 'bold 78px "JetBrains Mono", monospace';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(text, 128, 68);
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      texCache.set(key, tex);
    }
    return texCache.get(key);
  };
  const makeSprite = (w, h) => {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false }));
    sprite.scale.set(w, h, 1);
    sprite.visible = false;
    scene.add(sprite);
    return sprite;
  };
  const setText = (sprite, text, color = '#f3ece4', bg = null) => {
    const tex = textTexture(text, color, bg);
    if (sprite.material.map !== tex) {
      sprite.material.map = tex;
      sprite.material.needsUpdate = true;
    }
    sprite.visible = true;
  };

  // Program tiles (letters on coloured cards), the hop-distance labels and the odometers.
  const tiles = [...program].map(() => makeSprite(0.9, 0.45));
  const hopLabels = Array.from({ length: 5 }, () => makeSprite(0.9, 0.45));
  const odoA = makeSprite(1.6, 0.8);
  const odoB = makeSprite(1.6, 0.8);
  const ringLabels = HEX.map(() => makeSprite(1.1, 0.55));
  const bucketLabels = HEX.map(() => makeSprite(1.3, 0.65));

  // ---- Robots ----
  const makeRobot = () => {
    const group = new THREE.Group();
    const shell = new THREE.MeshStandardMaterial({ color: 0xe8e4dc, roughness: 0.35, metalness: 0.2 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x23262e, roughness: 0.5 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.5, 0.5), shell);
    body.position.y = 0.45;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.26, 24, 16), shell);
    head.position.y = 0.92;
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.1, 0.05), dark);
    visor.position.set(0, 0.95, 0.24);
    const eye = new THREE.MeshStandardMaterial({ color: 0x9ff3ff, emissive: 0x9ff3ff, emissiveIntensity: 1.2 });
    const eyes = [-0.08, 0.08].map((x) => {
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), eye);
      m.position.set(x, 0.95, 0.27);
      return m;
    });
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.3), dark);
    stick.position.y = 1.3;
    const bulbMat = new THREE.MeshStandardMaterial({ color: HEX[0], emissive: HEX[0], emissiveIntensity: 1.4 });
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.07, 14, 10), bulbMat);
    bulb.position.y = 1.47;
    const legs = [-0.17, 0.17].map((x) => {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.22), dark);
      m.position.set(x, 0.11, 0);
      return m;
    });
    group.add(body, head, visor, ...eyes, stick, bulb, ...legs);
    group.traverse((m) => {
      if (m.isMesh) m.castShadow = true;
    });
    scene.add(group);
    return { group, bulbMat, body };
  };
  const robotA = makeRobot();
  const robotB = makeRobot();
  const ringBot = makeRobot();
  ringBot.group.scale.setScalar(0.8);

  // Ghost cubes for the "all permutations" false trail.
  const GHOSTS = 140;
  const ghostGeo = new THREE.BoxGeometry(0.22, 0.22, 0.22);
  const ghosts = Array.from({ length: GHOSTS }, (_, i) => {
    const m = new THREE.Mesh(ghostGeo, new THREE.MeshStandardMaterial({ color: HEX[i % 6], transparent: true, opacity: 0.8 }));
    m.visible = false;
    scene.add(m);
    return {
      m,
      a: (i * 2.399) % (Math.PI * 2),
      h: ((i * 37) % 100) / 100,
      r: 1.2 + ((i * 53) % 100) / 45,
    };
  });

  // ---- Helpers: robot on a route at progress k (0..1 over all hops) ----
  /** Where a robot is after `k` (0..1) of its hops; also which hop is in flight. */
  const onRoute = (stops, laneZ, k) => {
    const hops = stops.length - 1;
    const f = clamp01(k) * hops;
    const i = Math.min(hops - 1, Math.floor(f));
    const local = k >= 1 ? 1 : ease(f - i);
    const a = stops[i];
    const b = stops[i + 1];
    const x = (a.at + (b.at - a.at) * local) * S;
    const y = 0.22 + Math.sin(Math.PI * local) * (0.3 + b.dist * 0.12);
    return { pos: v(x, y, laneZ), hop: i, local, done: k >= 1 ? hops : local >= 1 ? i + 1 : i };
  };

  const placeRobot = (robot, pos, colour, hopLocal = 1) => {
    robot.group.visible = true;
    robot.group.position.copy(pos);
    robot.group.rotation.set(0, Math.PI / 2, 0);
    robot.body.scale.y = 1 - 0.18 * Math.sin(Math.PI * Math.min(1, hopLocal * 1.2)) * (hopLocal < 1 ? 1 : 0);
    robot.bulbMat.color.setHex(HEX[colour]);
    robot.bulbMat.emissive.setHex(HEX[colour]);
  };

  // ---- Camera path: [from, to] per scene ----
  const cams = {
    intro: [[v(-6, 2.4, 14), v(4, 0.5, 0)], [v(-3, 4.5, 10), v(3, 0.6, 0.8)]],
    task: [[v(-3, 4.5, 10), v(3, 0.6, 0.8)], [v(0, 5.5, 10.5), v(3.5, 2.2, 0.8)]],
    ring: [[v(-8, 12, 9), v(-8, 0, -3.4)], [v(-8, 13, 7.5), v(-8, 0, -3.4)]],
    rule2: [[v(-1.5, 6, 12), v(4, 2.4, 1.2)], [v(-0.5, 5.5, 11), v(4, 2.2, 1.4)]],
    backwards: [[v(-8, 13, 7.5), v(-8, 0, -3.4)], [v(-10, 12.5, 8), v(-8, 0, -3.4)]],
    buckets: [[v(-10, 12.5, 8), v(-8, 0, -3.4)], [v(-6.5, 12.5, 8.5), v(-6.5, 0, -3.4)]],
    trap: [[v(-6.5, 12.5, 8.5), v(-6.5, 0, -3.4)], [v(-6.5, 11, 10), v(-6.5, 0.8, -3.4)]],
    outro: [[v(12, 8, 15), v(24, 1.5, 1)], [v(22, 12, 20), v(27, 1.5, 1)]],
  };

  // ---- Layouts for the program tiles ----
  const tileRow = (i, n, cx, y, z, gap = 1.05) => v(cx + (i - (n - 1) / 2) * gap, y, z);
  // Original index -> greedy index (stable: equal letters keep their order).
  const greedySlot = (() => {
    const used = new Set();
    return [...program].map((ch) => {
      const j = [...greedy].findIndex((g, idx) => g === ch && !used.has(idx));
      used.add(j);
      return j;
    });
  })();

  function hideAll() {
    for (const s of [...tiles, ...hopLabels, odoA, odoB, ...ringLabels, ...bucketLabels]) s.visible = false;
    for (const g of ghosts) g.m.visible = false;
    for (const m of [...stonesA, ...stonesB, ...ringStones]) m.material.emissiveIntensity = 0;
    robotA.group.visible = robotB.group.visible = ringBot.group.visible = false;
  }

  const tileOf = (sprite, ch, pos, glow = false) => {
    const c = colours.indexOf(ch);
    setText(sprite, ch, glow ? '#ffffff' : '#101010', CSS[c]);
    sprite.position.copy(pos);
    sprite.scale.set(glow ? 1.05 : 0.9, glow ? 0.52 : 0.45, 1);
  };

  /** Run scene: one robot hops its route; labels show each hop's length and the running sum. */
  function runLane(robot, stops, laneZ, stones, odo, letters, p) {
    const k = p / HOPS_END;
    const r = onRoute(stops, laneZ, k);
    placeRobot(robot, r.pos, stops[Math.min(r.done, stops.length - 1)].colour, r.local);
    for (let h = 0; h < r.done; h++) {
      const b = stops[h + 1];
      setText(hopLabels[h], `+${b.dist}`, CSS[b.colour], 'rgba(10,12,18,0.75)');
      hopLabels[h].position.set(b.at * S, 0.75, laneZ + 0.85);
      stones[b.at].material.emissiveIntensity = 0.55;
    }
    // Current instruction as a tile above the robot, while hopping.
    if (k < 1) tileOf(tiles[0], letters[r.hop], v(r.pos.x, r.pos.y + 1.85, laneZ), true);
    const sum = stops[r.done].sum;
    setText(odo, `Σ ${sum}`, '#f2b544', 'rgba(10,12,18,0.8)');
    odo.position.set(r.pos.x, k < 1 ? 3.6 : 2.3, laneZ);
    return r;
  }

  function update(sceneKey, p, { t }) {
    const s = SCENES.indexOf(sceneKey);
    const at = (name) => SCENES.indexOf(name);
    hideAll();

    // Fireflies drift.
    const pos = flyGeo.attributes.position.array;
    for (let i = 0; i < FLIES; i++) {
      pos[i * 3] = flyBase[i * 3] + Math.sin(t * 0.4 + i) * 0.6;
      pos[i * 3 + 1] = flyBase[i * 3 + 1] + Math.sin(t * 0.9 + i * 1.3) * 0.25;
      pos[i * 3 + 2] = flyBase[i * 3 + 2] + Math.cos(t * 0.3 + i * 0.7) * 0.6;
    }
    flyGeo.attributes.position.needsUpdate = true;

    const k = ease(p);
    let camPos;
    let camTarget;
    if (cams[sceneKey]) {
      const [[fp, ft], [tp, tt]] = cams[sceneKey];
      camPos = lerpV(fp, tp, k);
      camTarget = lerpV(ft, tt, k);
    }

    // Robots at rest: lane A at its finish once run1 is done, lane B from rule2 on.
    const endA = routeA.at(-1);
    const endB = routeB.at(-1);
    if (s < at('run1')) placeRobot(robotA, v(0, 0.22, LANE_A), 0);
    else if (s > at('run1')) placeRobot(robotA, v(endA.at * S, 0.22, LANE_A), endA.colour);
    if (s === at('rule2')) placeRobot(robotB, v(0, 0.22, LANE_B), 0);
    else if (s > at('run2')) placeRobot(robotB, v(endB.at * S, 0.22, LANE_B), endB.colour);

    if (sceneKey === 'intro') {
      // A wave of light runs down the path: the six colours repeat forever.
      for (let i = 0; i < STONES; i++) stonesA[i].material.emissiveIntensity = 0.6 * clamp01(1 - Math.abs(i - p * 40) / 3);
    }

    if (sceneKey === 'task') {
      [...program].forEach((ch, i) => {
        const appear = clamp01((p - 0.25 - i * 0.07) / 0.1);
        if (appear > 0) tileOf(tiles[i], ch, tileRow(i, program.length, 3.5, 1.4 + (1 - appear) * 1.5, 1.3));
      });
      // Demo: highlight the next stone of each colour ahead of the robot (1..6 away).
      const c = Math.floor(clamp01((p - 0.6) / 0.4) * 6) % 6;
      if (p > 0.6) stonesA[step(0, c)].material.emissiveIntensity = 0.7;
    }

    if (sceneKey === 'run1') {
      const r = runLane(robotA, routeA, LANE_A, stonesA, odoA, program, p);
      camTarget = v(r.pos.x + 1.5, 2.2, 0.4);
      camPos = v(r.pos.x - 3, 6.5, 12);
    }

    if (sceneKey === 'ring' || sceneKey === 'backwards' || sceneKey === 'buckets' || sceneKey === 'trap') {
      // The six-field ring with a small robot on it.
      let c = 0;
      let bot = ringPos(0, 0.22);
      if (sceneKey === 'ring') {
        // Hop g -> y (5 fields), then r -> r (6 fields, full lap).
        const walk = (from, dist, q) => {
          const f = from + dist * ease(clamp01(q));
          return { c: Math.round(f) % 6, pos: ringPos(f % 6, 0.22 + Math.sin(Math.PI * ((f - from) % 1)) * 0.4) };
        };
        let w;
        if (p < 0.2) w = { c: 3, pos: ringPos(3, 0.22) };
        else if (p < 0.5) w = walk(3, 5, (p - 0.2) / 0.3);
        else if (p < 0.6) w = { c: 0, pos: ringPos(0, 0.22) };
        else w = walk(0, 6, (p - 0.6) / 0.35);
        c = w.c;
        bot = w.pos;
        const from = p < 0.55 ? 3 : 0;
        const dist = p < 0.55 ? 5 : 6;
        const q = p < 0.55 ? (p - 0.2) / 0.3 : (p - 0.6) / 0.35;
        const passed = Math.floor(clamp01(q) * dist + 1e-6);
        for (let n = 1; n <= passed; n++) {
          const cc = (from + n) % 6;
          setText(ringLabels[cc], String(n), '#ffffff', 'rgba(10,12,18,0.75)');
          ringLabels[cc].position.copy(ringPos(cc, 0.9));
        }
        ringStones[from].material.emissiveIntensity = 0.5;
      }
      if (sceneKey === 'backwards') {
        // From red: own colour 6, then backwards 5, 4, 3, 2, 1.
        for (let back = 0; back < 6; back++) {
          if (p < 0.25 + back * 0.1) continue;
          const cc = (6 - back) % 6;
          const d = step(0, cc);
          setText(ringLabels[cc], String(d), d >= 5 ? '#f2b544' : '#f3ece4', 'rgba(10,12,18,0.75)');
          ringLabels[cc].position.copy(ringPos(cc, 0.9));
          ringStones[cc].material.emissiveIntensity = 0.12 * d;
        }
      }
      if (sceneKey === 'buckets' || sceneKey === 'trap') {
        // Six counters next to the ring, used up pick by pick (greedy order).
        const left = [0, 0, 0, 0, 0, 0];
        for (const ch of program) left[colours.indexOf(ch)]++;
        const picks = sceneKey === 'trap' ? greedy.length : Math.floor(clamp01((p - 0.3) / 0.6) * (greedy.length + 0.999));
        for (let i = 0; i < picks; i++) {
          c = colours.indexOf(greedy[i]);
          left[c]--;
        }
        bot = ringPos(c, 0.22);
        HEX.forEach((_, cc) => {
          setText(bucketLabels[cc], `${colours[cc]}:${left[cc]}`, '#101010', CSS[cc]);
          bucketLabels[cc].position.set(RING.x + RING.r + 2.4, 0.5, RING.z - 2.6 + cc * 1.0);
          if (sceneKey === 'buckets') ringStones[cc].material.emissiveIntensity = left[cc] ? 0.35 : 0;
        });
        if (sceneKey === 'buckets') {
          greedy.split('').forEach((ch, i) => {
            if (i < picks) tileOf(tiles[i], ch, tileRow(i, greedy.length, RING.x, 0.9, RING.z), i === picks - 1);
          });
        }
      }
      if (sceneKey === 'trap') {
        // A swirl of "all orders" collapses; the one greedy order remains.
        const fade = 1 - clamp01((p - 0.55) / 0.35);
        for (const g of ghosts) {
          if (fade <= 0) break;
          const a = g.a + t * (0.6 + g.h);
          const r = g.r * (0.4 + 0.6 * fade);
          g.m.visible = true;
          g.m.position.set(RING.x + Math.cos(a) * r, 2.2 + (g.h - 0.5) * 2.6 * fade, RING.z + Math.sin(a) * r);
          g.m.rotation.set(a, a * 0.7, 0);
          g.m.material.opacity = 0.85 * fade;
        }
        greedy.split('').forEach((ch, i) => {
          const show = clamp01((p - 0.7) / 0.15);
          if (show > 0) tileOf(tiles[i], ch, tileRow(i, greedy.length, RING.x, 1.0 + (1 - show) * 0.6, RING.z), true);
        });
      }
      placeRobot(ringBot, bot, c);
      ringBot.group.rotation.y = Math.atan2(bot.x - RING.x, bot.z - RING.z) + Math.PI / 2;
    }

    if (sceneKey === 'rule2') {
      // Tiles rearrange: original order slides into the greedy order.
      const m = ease(clamp01((p - 0.35) / 0.35));
      [...program].forEach((ch, i) => {
        const from = tileRow(i, program.length, 3.5, 1.5, 1.3);
        const to = tileRow(greedySlot[i], program.length, 3.5, 1.5, 1.3);
        const pos = lerpV(from, to, m);
        pos.y += Math.sin(Math.PI * m) * (i % 2 ? 0.8 : -0.5);
        tileOf(tiles[i], ch, pos, m >= 1);
      });
    }

    if (sceneKey === 'run2') {
      const r = runLane(robotB, routeB, LANE_B, stonesB, odoB, greedy, p);
      camTarget = v(r.pos.x + 1.5, 2.2, 1.6);
      camPos = v(r.pos.x - 3, 7.5, 14);
      // Lane A's final sum stays visible for comparison.
      setText(odoA, `Σ ${endA.sum}`, '#a89a8c', 'rgba(10,12,18,0.8)');
      odoA.position.set(endA.at * S, 2.3, LANE_A);
    }

    if (sceneKey === 'outro') {
      setText(odoA, `Σ ${endA.sum}`, '#a89a8c', 'rgba(10,12,18,0.8)');
      odoA.position.set(endA.at * S, 2.3, LANE_A);
      setText(odoB, `Σ ${endB.sum}`, '#f2b544', 'rgba(10,12,18,0.8)');
      odoB.position.set(endB.at * S, 2.3, LANE_B);
      for (const st of routeA.slice(1)) stonesA[st.at].material.emissiveIntensity = 0.35;
      for (const st of routeB.slice(1)) stonesB[st.at].material.emissiveIntensity = 0.55;
    }

    camera.position.copy(camPos);
    camera.lookAt(camTarget);
  }

  return { update };
}
