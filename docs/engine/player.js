// Reusable film player: three.js scene + narrated timeline + subtitles + DE/EN.
//
// A film is a list of segments. Each segment has narration text per language
// and a scene key. tools/tts.mjs turns the text into audio/{lang}/{id}.mp3 and
// a manifest with durations and word timings. Without a manifest the player
// falls back to estimated durations, so a film can be previewed before audio exists.
//
// The world is rendered statelessly: world.update(sceneKey, progress, info) must
// derive everything from its arguments. That keeps scrubbing and language
// switching trivial.
import * as THREE from 'three';

const UI = {
  de: { play: 'Abspielen', pause: 'Pause', start: 'Film starten', subtitles: 'Untertitel' },
  en: { play: 'Play', pause: 'Pause', start: 'Start film', subtitles: 'Subtitles' },
};

const clamp01 = (x) => Math.min(1, Math.max(0, x));
const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/** Spread words evenly over the duration when no real timings exist. */
const estimateWords = (text, duration) => {
  const words = text.split(/\s+/).filter(Boolean);
  const step = duration / Math.max(1, words.length);
  return words.map((w, i) => ({ w, start: i * step, end: (i + 1) * step }));
};

/** Group words into subtitle lines: break after sentence ends or every 9 words. */
const chunkWords = (words) => {
  const chunks = [];
  let current = [];
  for (const word of words) {
    current.push(word);
    if (/[.!?…:]$/.test(word.w) || current.length >= 9) {
      chunks.push(current);
      current = [];
    }
  }
  if (current.length) chunks.push(current);
  return chunks;
};

const el = (tag, cls, parent, html) => {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (html !== undefined) node.innerHTML = html;
  if (parent) parent.appendChild(node);
  return node;
};

function buildUi(root) {
  const stage = el('div', 'film-stage', root);
  const canvas = el('canvas', 'film-canvas', stage);
  const overlay = el('div', 'film-overlay', stage);
  const subtitle = el('div', 'film-subtitle', stage);
  const bigPlay = el('button', 'film-bigplay', stage, '<span>▶</span>');
  const controls = el('div', 'film-controls', root);
  const playBtn = el('button', 'film-btn film-play', controls, '▶');
  const scrub = el('div', 'film-scrub', controls);
  const chapters = el('div', 'film-chapters', scrub);
  const range = el('input', 'film-range', scrub);
  Object.assign(range, { type: 'range', min: 0, max: 1000, value: 0, step: 1 });
  const time = el('span', 'film-time', controls, '0:00 / 0:00');
  const ccBtn = el('button', 'film-btn film-cc on', controls, 'CC');
  const langs = el('div', 'film-langs', controls);
  const langBtns = Object.fromEntries(
    ['de', 'en'].map((l) => [l, el('button', 'film-btn film-lang', langs, l.toUpperCase())]),
  );
  return { stage, canvas, overlay, subtitle, bigPlay, playBtn, range, chapters, time, ccBtn, langBtns };
}

async function loadTimeline(script, lang) {
  let manifest = null;
  try {
    const res = await fetch(`audio/${lang}/manifest.json`, { cache: 'no-cache' });
    if (res.ok) manifest = await res.json();
  } catch {
    /* no audio yet: estimated timings */
  }
  let start = 0;
  const segments = script.segments.map((seg, index) => {
    const text = seg.text[lang];
    const audio = manifest?.segments?.find((m) => m.id === seg.id);
    const duration = audio ? audio.duration : Math.max(3, text.split(/\s+/).length / 2.6);
    const entry = {
      ...seg,
      index,
      text,
      start,
      duration,
      words: audio ? audio.words : estimateWords(text, duration),
      audio: audio ? `audio/${lang}/${audio.file}` : null,
    };
    entry.chunks = chunkWords(entry.words);
    start += duration;
    return entry;
  });
  return { segments, total: start, lang };
}

export async function createFilm({ root, script, createWorld }) {
  const params = new URLSearchParams(location.search);
  let lang = params.get('lang') ?? (navigator.language?.startsWith('de') ? 'de' : 'en');
  if (!['de', 'en'].includes(lang)) lang = 'en';

  const ui = buildUi(root);
  const renderer = new THREE.WebGLRenderer({ canvas: ui.canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(45, 16 / 9, 0.1, 300);
  const world = createWorld({ THREE, scene, camera, renderer, script });

  const audio = new Audio();
  audio.preload = 'auto';
  let audioSegment = -1; // index of the segment whose audio is loaded

  let timeline = await loadTimeline(script, lang);
  let t = 0;
  let playing = false;
  let subtitlesOn = true;
  let lastFrame = performance.now();
  let lastOverlay = null;

  const segmentAt = (time) =>
    timeline.segments.find((s) => time < s.start + s.duration) ?? timeline.segments.at(-1);

  function syncAudio(force = false) {
    const seg = segmentAt(t);
    if (!seg.audio) {
      audio.pause();
      audioSegment = -1;
      return;
    }
    if (force || audioSegment !== seg.index) {
      audioSegment = seg.index;
      if (!audio.src.endsWith(seg.audio)) audio.src = seg.audio;
      audio.currentTime = Math.max(0, t - seg.start);
    }
    // Compare against the manifest duration: right after a src change audio.duration
    // is NaN until metadata arrives, and that silently skipped play().
    if (playing && audio.paused && t - seg.start < seg.duration - 0.05) {
      audio.play().catch(() => {});
    }
    if (!playing && !audio.paused) audio.pause();
  }

  function setPlaying(value) {
    playing = value;
    if (playing && t >= timeline.total - 0.05) t = 0;
    ui.playBtn.textContent = playing ? '❚❚' : '▶';
    ui.playBtn.title = UI[lang][playing ? 'pause' : 'play'];
    ui.bigPlay.classList.toggle('hidden', playing || t > 0);
    lastFrame = performance.now();
    syncAudio(true);
  }

  function seek(time) {
    t = Math.min(Math.max(0, time), timeline.total - 0.001);
    ui.bigPlay.classList.add('hidden');
    syncAudio(true);
  }

  async function setLang(next) {
    const seg = segmentAt(t);
    const fraction = (t - seg.start) / seg.duration;
    lang = next;
    timeline = await loadTimeline(script, lang);
    const same = timeline.segments[seg.index];
    t = same.start + fraction * same.duration;
    document.documentElement.lang = lang;
    for (const [l, btn] of Object.entries(ui.langBtns)) btn.classList.toggle('on', l === lang);
    ui.bigPlay.title = UI[lang].start;
    ui.ccBtn.title = UI[lang].subtitles;
    lastOverlay = null;
    drawChapters();
    script.onLang?.(lang);
    syncAudio(true);
  }

  function drawChapters() {
    ui.chapters.innerHTML = '';
    for (const seg of timeline.segments.slice(1)) {
      const tick = el('span', 'film-tick', ui.chapters);
      tick.style.left = `${(seg.start / timeline.total) * 100}%`;
    }
  }

  function renderSubtitle(seg, local) {
    if (!subtitlesOn) {
      ui.subtitle.innerHTML = '';
      return;
    }
    const chunk =
      seg.chunks.find((c) => local < c.at(-1).end + 0.15) ?? seg.chunks.at(-1) ?? [];
    ui.subtitle.innerHTML = chunk
      .map((w) => `<span class="${local >= w.start ? 'said' : ''}">${w.w}</span>`)
      .join(' ');
  }

  function renderOverlay(seg, p) {
    const html = seg.overlay?.[lang] ?? '';
    const show = html && p >= (seg.overlayAt ?? 0.1);
    const key = show ? `${seg.id}:${lang}` : null;
    if (key === lastOverlay) return;
    lastOverlay = key;
    ui.overlay.classList.remove('visible');
    if (show) {
      ui.overlay.innerHTML = html;
      ui.overlay.classList.toggle('title', Boolean(seg.overlayPlain));
      requestAnimationFrame(() => ui.overlay.classList.add('visible'));
    }
  }

  function resize() {
    const { clientWidth: w, clientHeight: h } = ui.stage;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }

  function frame(now) {
    const dt = Math.min(0.1, (now - lastFrame) / 1000);
    lastFrame = now;
    if (playing) {
      let seg = segmentAt(t);
      const audioDrives = seg.audio && audioSegment === seg.index && !audio.paused && !audio.ended;
      t = audioDrives ? seg.start + audio.currentTime : t + dt;
      if (t >= timeline.total) {
        t = timeline.total - 0.001;
        setPlaying(false);
      } else if (segmentAt(t).index !== seg.index) {
        syncAudio(true);
      }
    }
    const seg = segmentAt(t);
    const local = t - seg.start;
    const p = clamp01(local / seg.duration);
    world.update(seg.scene, p, { t, seg, lang, timeline });
    renderOverlay(seg, p);
    renderSubtitle(seg, local);
    if (document.activeElement !== ui.range) ui.range.value = Math.round((t / timeline.total) * 1000);
    ui.time.textContent = `${fmt(t)} / ${fmt(timeline.total)}`;
    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  }

  ui.playBtn.addEventListener('click', () => setPlaying(!playing));
  ui.bigPlay.addEventListener('click', () => setPlaying(true));
  ui.stage.addEventListener('click', (e) => {
    if (e.target === ui.canvas) setPlaying(!playing);
  });
  ui.range.addEventListener('input', () => seek((ui.range.value / 1000) * timeline.total));
  ui.ccBtn.addEventListener('click', () => {
    subtitlesOn = !subtitlesOn;
    ui.ccBtn.classList.toggle('on', subtitlesOn);
  });
  for (const [l, btn] of Object.entries(ui.langBtns)) btn.addEventListener('click', () => setLang(l));
  window.addEventListener('keydown', (e) => {
    // Leave keys to focused controls (buttons, links, text fields); only the scrubber shares them.
    const interactive = e.target.closest?.('input, textarea, select, button, a, [contenteditable]');
    if (interactive && e.target !== ui.range) return;
    if (e.code === 'Space') {
      e.preventDefault();
      setPlaying(!playing);
    } else if (e.code === 'ArrowRight') seek(t + 5);
    else if (e.code === 'ArrowLeft') seek(t - 5);
  });
  new ResizeObserver(resize).observe(ui.stage);

  await setLang(lang);
  if (params.has('t')) seek(Number(params.get('t')));
  resize();
  requestAnimationFrame(frame);

  // Test hook (Playwright): jump to a moment and read the timeline.
  window.__film = {
    seek,
    get t() {
      return t;
    },
    get timeline() {
      return timeline;
    },
    setLang,
  };
}
