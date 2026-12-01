// Generates narration audio for a day's film with ElevenLabs.
//
//   NODE_USE_ENV_PROXY=1 node tools/tts.mjs <day> [de|en]
//
// Reads docs/dayNN/script.js, writes docs/dayNN/audio/{lang}/{segment}.mp3 and
// manifest.json (duration + word timings for subtitles). Segments whose text is
// unchanged (same hash) are skipped, so editing one sentence costs one request.
// The API key is injected by the proxy; the header only needs a placeholder.
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const VOICE = 'Bln19NIJw0MUD9YPzbVE'; // Kamal
const MODEL = 'eleven_multilingual_v2';
const TAIL = 0.45; // seconds of silence after each segment

/** Turn ElevenLabs character timings into word timings. Pure, tested. */
export function wordsFromAlignment({ characters, character_start_times_seconds: starts, character_end_times_seconds: ends }) {
  const words = [];
  let current = null;
  characters.forEach((ch, i) => {
    if (/\s/.test(ch)) {
      current = null;
      return;
    }
    if (!current) {
      current = { w: '', start: starts[i], end: ends[i] };
      words.push(current);
    }
    current.w += ch;
    current.end = ends[i];
  });
  return words.map(({ w, start, end }) => ({ w, start: round(start), end: round(end) }));
}

const round = (x) => Math.round(x * 1000) / 1000;
const hash = (text) => createHash('sha256').update(`${VOICE}|${MODEL}|${text}`).digest('hex').slice(0, 16);

async function synthesize(text, lang) {
  const res = await fetch(
    `https://api.elevenlabs.io/v1/text-to-speech/${VOICE}/with-timestamps?output_format=mp3_44100_128`,
    {
      method: 'POST',
      headers: { 'xi-api-key': 'proxy-injected', 'content-type': 'application/json' },
      body: JSON.stringify({
        text,
        model_id: MODEL,
        language_code: lang,
        voice_settings: { stability: 0.5, similarity_boost: 0.8, style: 0.2 },
      }),
    },
  );
  if (!res.ok) throw new Error(`ElevenLabs ${res.status}: ${await res.text()}`);
  return res.json();
}

async function main() {
  const [day, onlyLang] = process.argv.slice(2);
  if (!day) throw new Error('Usage: node tools/tts.mjs <day> [de|en]');
  const dir = new URL(`../docs/day${String(day).padStart(2, '0')}/`, import.meta.url);
  const { segments } = await import(pathToFileURL(new URL('script.js', dir).pathname).href);

  for (const lang of onlyLang ? [onlyLang] : ['de', 'en']) {
    const out = new URL(`audio/${lang}/`, dir);
    await mkdir(out, { recursive: true });
    const manifestUrl = new URL('manifest.json', out);
    const old = await readFile(manifestUrl, 'utf8').then(JSON.parse).catch(() => ({ segments: [] }));
    const manifest = { voice: VOICE, model: MODEL, segments: [] };

    for (const seg of segments) {
      const text = seg.text[lang];
      const h = hash(text);
      const cached = old.segments.find((s) => s.id === seg.id && s.hash === h);
      if (cached) {
        manifest.segments.push(cached);
        continue;
      }
      console.log(`[${lang}] ${seg.id} …`);
      const result = await synthesize(text, lang);
      const file = `${seg.id}.mp3`;
      await writeFile(new URL(file, out), Buffer.from(result.audio_base64, 'base64'));
      const words = wordsFromAlignment(result.alignment);
      manifest.segments.push({ id: seg.id, file, hash: h, duration: round(words.at(-1).end + TAIL), words });
    }
    await writeFile(manifestUrl, `${JSON.stringify(manifest, null, 1)}\n`);
    const total = manifest.segments.reduce((sum, s) => sum + s.duration, 0);
    console.log(`[${lang}] ${manifest.segments.length} segments, ${total.toFixed(1)} s`);
  }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) await main();
