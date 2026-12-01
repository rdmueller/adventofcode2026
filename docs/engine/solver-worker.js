// Runs a day's solve.js off the main thread. Message in: { module, input }.
// Message out per part: { part, result, ms } or { part, error }; finally { done: true }.
self.onmessage = async ({ data: { module, input } }) => {
  const solution = await import(module);
  for (const part of ['part1', 'part2']) {
    if (typeof solution[part] !== 'function') continue;
    const start = performance.now();
    try {
      const result = solution[part](input);
      self.postMessage({ part, result: String(result), ms: performance.now() - start });
    } catch (err) {
      self.postMessage({ part, error: String(err?.message ?? err) });
    }
  }
  self.postMessage({ done: true });
};
