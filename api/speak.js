// The Time Machine - newsreader voices (ElevenLabs text-to-speech)
// Needs ELEVENLABS_API_KEY in the Vercel project's Environment Variables (same key as Remember When).
// Without it, the page falls back to the browser's built-in voice.
// Optional: ELEVENLABS_MODEL (defaults to eleven_flash_v2_5, about half the credits of the studio models)
// Health check you can open in a browser: /api/speak  (never shows the key)

const VOICES = {
  thomas: 'FzF9ACIefsb6wbrYVjf1', // Thomas - measured, classic newsreader
  max: 'Gfpl8Yo74Is0W6cPUWWT',    // Max - friendly documentary
  emily: 'VUGQSU6BSEjkbudnJbOj',  // Emily - confident news anchor
  patti: 'ayiIksXRlEDJgUD8qqCv'   // Patti - mature, warm, confident
};
const cache = new Map(); // the same words in the same voice don't cost twice (resets when the server sleeps)

function allowedRequest(req) {
  if (String(process.env.LOCK_OFF || '') === '1') return true;
  const sites = ['nusparkpublishing.com', 'nusparkmarketing.com', 'nusparklearnwow.com']
    .concat(String(process.env.ALLOWED_SITES || '').split(',').map(s => s.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '')).filter(Boolean));
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || '').toLowerCase().split(':')[0];
  const ok = u => {
    try {
      const h = new URL(u).hostname.toLowerCase();
      return h === host || h === 'localhost' || h === '127.0.0.1' || sites.some(d => h === d || h.endsWith('.' + d));
    } catch (e) { return false; }
  };
  const origin = req.headers.origin, ref = req.headers.referer || req.headers.referrer;
  if (origin && origin !== 'null') return ok(origin);
  if (ref) return ok(ref);
  return req.method === 'GET';
}

module.exports = async (req, res) => {
  if (!(await require("./_lwgate")(req, res, "time-machine"))) return;
  if (!allowedRequest(req)) return res.status(403).json({ error: 'not_allowed', message: 'This tool only works on Learn...Wow! sites.' });
  const key = process.env.ELEVENLABS_API_KEY;
  const model = process.env.ELEVENLABS_MODEL || 'eleven_flash_v2_5';

  if (req.method === 'GET') {
    const out = { api_key_set: !!key, model };
    if (key) {
      for (const [name, id] of Object.entries(VOICES)) {
        try {
          const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${id}?output_format=mp3_22050_32`, {
            method: 'POST', headers: { 'xi-api-key': key, 'content-type': 'application/json' },
            body: JSON.stringify({ text: 'Hi.', model_id: model })
          });
          out[name] = r.ok ? 'working' : `error ${r.status}: ${(await r.text()).slice(0, 160)}`;
        } catch (e) { out[name] = 'error: ' + e.message; }
      }
    }
    return res.status(200).json(out);
  }
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  if (!key) return res.status(501).json({ error: 'voice_off' });

  const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
  const who = VOICES[body.voice] ? body.voice : 'thomas';
  const text = String(body.text || '').replace(/\s+/g, ' ').trim().slice(0, 1200);
  if (!text) return res.status(400).json({ error: 'empty' });
  const speed = ({ slow: 0.85, fast: 1.08 })[body.speed] || 0.95;
  const ck = who + '|' + speed + '|' + text;
  if (cache.has(ck)) return res.status(200).json(cache.get(ck));

  try {
    const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${VOICES[who]}?output_format=mp3_44100_64`, {
      method: 'POST',
      headers: { 'xi-api-key': key, 'content-type': 'application/json', accept: 'audio/mpeg' },
      body: JSON.stringify({ text, model_id: model, voice_settings: { stability: 0.6, similarity_boost: 0.8, style: 0.1, speed } })
    });
    if (!r.ok) {
      console.error('Voice error', r.status, (await r.text()).slice(0, 200));
      return res.status(502).json({ error: 'voice_failed' });
    }
    const out = { audio: Buffer.from(await r.arrayBuffer()).toString('base64') };
    if (cache.size > 150) cache.clear();
    cache.set(ck, out);
    return res.status(200).json(out);
  } catch (e) {
    console.error(e);
    return res.status(502).json({ error: 'voice_failed' });
  }
};
