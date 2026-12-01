import { test } from 'node:test';
import assert from 'node:assert/strict';
import { wordsFromAlignment } from './tts.mjs';

test('wordsFromAlignment groups character timings into words', () => {
  const text = 'Hi du.';
  const alignment = {
    characters: [...text],
    character_start_times_seconds: [0, 0.1, 0.2, 0.3, 0.4, 0.5],
    character_end_times_seconds: [0.1, 0.2, 0.3, 0.4, 0.5, 0.6],
  };
  assert.deepEqual(wordsFromAlignment(alignment), [
    { w: 'Hi', start: 0, end: 0.2 },
    { w: 'du.', start: 0.3, end: 0.6 },
  ]);
});
