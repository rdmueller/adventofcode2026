// "Solve it yourself": visitors paste their puzzle input, the browser runs the
// day's solve.js (the same file the tests and the CLI use). Nothing is uploaded.
// Texts carry data-de/data-en so the page's language switch translates them.

const T = (de, en) => `data-de="${de}" data-en="${en}"`;

export function mountSolver({ root, module }) {
  root.classList.add('solver');
  root.innerHTML = `
    <h2 ${T('Selbst lösen', 'Solve it yourself')}>Selbst lösen</h2>
    <p ${T(
      'Füge deinen Rätsel-Input ein oder wähle die Datei. Gerechnet wird in deinem Browser mit derselben <code>solve.js</code> wie in den Tests – nichts wird hochgeladen.',
      'Paste your puzzle input or pick the file. Your browser runs the same <code>solve.js</code> as the tests – nothing is uploaded.',
    )}></p>
    <textarea rows="6" spellcheck="false" aria-label="Puzzle input"></textarea>
    <div class="solver-actions">
      <button type="button" class="solver-run" ${T('Lösen', 'Solve')}>Lösen</button>
      <label class="solver-file"><input type="file" accept=".txt,text/plain" hidden>
        <span ${T('Datei wählen …', 'Choose file …')}>Datei wählen …</span></label>
    </div>
    <dl class="solver-results" aria-live="polite"></dl>`;

  const textarea = root.querySelector('textarea');
  const results = root.querySelector('.solver-results');
  const button = root.querySelector('.solver-run');
  let worker = null;

  root.querySelector('input[type=file]').addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (file) textarea.value = await file.text();
  });

  button.addEventListener('click', () => {
    const input = textarea.value;
    if (!input.trim()) {
      textarea.focus();
      return;
    }
    worker?.terminate();
    worker = new Worker(new URL('./solver-worker.js', import.meta.url), { type: 'module' });
    results.innerHTML = '';
    button.disabled = true;
    worker.onmessage = ({ data }) => {
      if (data.done) {
        button.disabled = false;
        worker.terminate();
        return;
      }
      const n = data.part.at(-1);
      const dt = document.createElement('dt');
      dt.dataset.de = `Teil ${n}`;
      dt.dataset.en = `Part ${n}`;
      dt.textContent = document.documentElement.lang === 'en' ? dt.dataset.en : dt.dataset.de;
      const dd = document.createElement('dd');
      if (data.error) {
        dd.className = 'error';
        dd.textContent = data.error;
      } else {
        dd.innerHTML = `<code></code> <small>${data.ms.toFixed(1)} ms</small>`;
        dd.querySelector('code').textContent = data.result;
      }
      results.append(dt, dd);
    };
    worker.onerror = (e) => {
      button.disabled = false;
      results.innerHTML = `<dd class="error"></dd>`;
      results.firstChild.textContent = e.message;
    };
    worker.postMessage({ module: new URL(module, location.href).href, input });
  });
}
