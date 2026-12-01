// The Time Machine - AI helper (Vercel serverless function)
// Needs ANTHROPIC_API_KEY in the Vercel project's Environment Variables.
// Optional: ANTHROPIC_MODEL (defaults below), ALLOWED_ORIGINS (comma list, e.g. https://nusparklearnwow.com,https://www.nusparklearnwow.com)

const DEFAULT_MODEL = 'claude-sonnet-5-5';

const NARRATORS = ['Grandma Rose', 'Grandpa Walt', 'Miss Hattie', 'Mr. Ray'];

const SECTIONS = {
  headlines: { title: 'Front Page Headlines', kind: 'standard', brief: 'the big national news: government and leaders, elections, war and peace, major events, disasters, and what people were talking about' },
  science: { title: 'Science, Tech & Inventions', kind: 'standard', brief: 'new inventions, science discoveries, engineering projects, new machines and gadgets, transportation and communication technology of the time' },
  popculture: { title: 'Pop Culture & Fun', kind: 'standard', brief: 'sports, movies, theater and shows, music and radio or TV, stars of the day, games, fads and fun things people did' },
  health: { title: 'Health & Medicine', kind: 'standard', brief: 'how people stayed healthy, doctors and hospitals, common illnesses, new medicines or medical discoveries, what a doctor visit was like, life expectancy' },
  everyday: { title: 'Everyday Living', kind: 'pair', left: 'In the City', right: 'In the Country', brief: 'daily life compared in cities versus rural areas and farms: homes, kitchens, chores, food, shopping, getting around, school' },
  work: { title: 'Work & Business', kind: 'pair', left: 'At the Office', right: 'At the Factory', brief: 'work compared in offices (clerks, typists, managers, how business got done) versus factories and blue-collar jobs (shifts, machines, safety, pay)' },
  family: { title: 'Family Life & Going Out', kind: 'family', brief: 'home and family routines, what kids did, toys and games, mealtime, holidays, what people wore, and what going out was like (where people went for a night out or a weekend). Do not cover dating.' },
  nophones: { title: 'No Cell Phones? No Problem!', kind: 'nophones', brief: 'the everyday things people of that time did NOT have yet that we take for granted, what they did instead, and how they still had a good time' }
};

const SAFETY = `You are the editor of "The Time Machine Gazette", inside "The Time Machine", a Learn...Wow! learning tool for everyone from teens to grandparents.
The visitor travels to a past time and place and you write their custom newspaper so they can FEEL what life was like, not just read facts.
Rules:
- Plain English. Short sentences. Warm, vivid and a little fun, like a friendly old newspaper. Define any unusual word.
- Accuracy first. Only include things you are confident are true for that time and place. Never invent specific headlines, quotes from real people, statistics or prices. When a number is an estimate, say "about". If records for that exact day or month are thin, say so plainly and describe what was happening around that time instead.
- Prices: give them in the money of that place and time, and say "about".
- Be honest about the past: include hardships and who was left out (for example segregation, child labor, women's limits, poverty) in an age-appropriate way, without lecturing. Hard times and good times can both be true.
- National level only: the whole country (or empire, kingdom or civilization), not one town.
- Family-friendly. War, crime and disasters are covered gently and without graphic detail. No dating content.
- Wrap 2 or 3 key words per paragraph in **double asterisks** so they show in bold.
- The old-timers (Grandma Rose, Grandpa Walt, Miss Hattie, Mr. Ray) are made-up friendly characters. When the time is within living memory (about the last 90 years), they speak as if they lived it ("Oh, I remember..."). When it is older, they pass along what their great-grandparents told them or what they read ("My great-grandpa used to say..."). Their quotes add feeling and everyday detail, never new facts that are not true.`;

function levelNote() {
  return 'Audience: everyone, from teens to grandparents. Some readers lived through this time and will love the memories; younger readers may take today for granted, so make the past vivid, surprising and easy to picture. Engaging and informative, never childish.';
}

const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];

function describeWhen(w) {
  w = w || {};
  const mode = ['day','month','year'].includes(w.mode) ? w.mode : 'year';
  const era = w.era === 'BC' ? 'BC' : 'AD';
  const year = Math.max(1, Math.min(4000, parseInt(w.year, 10) || 1950));
  const yearText = era === 'BC' ? `${year} BC` : String(year);
  const m = Math.max(1, Math.min(12, parseInt(w.month, 10) || 1));
  const d = Math.max(1, Math.min(31, parseInt(w.day, 10) || 1));
  if (mode === 'day') return { mode, label: `${MONTHS[m - 1]} ${d}, ${yearText}`, focus: `ONE specific day: ${MONTHS[m - 1]} ${d}, ${yearText}. This is the newspaper for that morning: what happened that day and that week, and what daily life was like right then. If little is recorded for this exact day, say so and cover that week or month instead.`, year, era };
  if (mode === 'month') return { mode, label: `${MONTHS[m - 1]} ${yearText}`, focus: `ONE month: ${MONTHS[m - 1]} ${yearText}. This is a month-in-review edition: what happened during that month and what daily life was like that season.`, year, era };
  return { mode, label: yearText, focus: `ONE whole year: ${yearText}. This is a year-in-review edition: the biggest moments of the year and what daily life was like.`, year, era };
}

function oldTimesNote(when) {
  if (when.era === 'BC' || when.year < 1600) return 'Newspapers did not exist yet at this time. Write it as if a newspaper could have existed, and say so once, kindly.';
  return '';
}

function extractJSON(text) {
  let t = String(text || '').replace(/```json|```/g, '');
  const start = t.indexOf('{');
  const end = t.lastIndexOf('}');
  if (start === -1 || end === -1) throw new Error('No JSON in reply');
  t = t.slice(start, end + 1);
  try { return JSON.parse(t); }
  catch (e) {
    let fixed = t.replace(/[“”]/g, '"').replace(/,\s*([}\]])/g, '$1').replace(/\r?\n/g, ' ');
    try { return JSON.parse(fixed); } catch (e2) {}
    let out = '', inStr = false;
    for (let i = 0; i < fixed.length; i++) {
      const c = fixed[i];
      if (c === '\\' && inStr) { out += c + (fixed[i + 1] || ''); i++; continue; }
      if (c === '"') {
        if (!inStr) { inStr = true; out += c; continue; }
        const rest = fixed.slice(i + 1).trimStart();
        if (rest === '' || /^[,}\]:]/.test(rest)) { inStr = false; out += c; } else { out += '\\"'; }
        continue;
      }
      out += c;
    }
    return JSON.parse(out);
  }
}

const sleep = ms => new Promise(r => setTimeout(r, ms));

async function callClaudeOnce(system, prompt, maxTokens) {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) throw new Error('Missing ANTHROPIC_API_KEY');
  const r = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
    body: JSON.stringify({
      model: process.env.ANTHROPIC_MODEL || DEFAULT_MODEL,
      max_tokens: maxTokens,
      system,
      messages: [{ role: 'user', content: prompt + '\n\nFormatting rule: inside text values never use double quote marks; use single quotes instead.' }]
    })
  });
  if (!r.ok) {
    const t = await r.text();
    const err = new Error('AI error ' + r.status + ': ' + t.slice(0, 200));
    err.retry = [408, 409, 429, 500, 502, 503, 504, 529].includes(r.status);
    throw err;
  }
  const data = await r.json();
  const text = (data.content || []).map(c => c.text || '').join('');
  try { return extractJSON(text); }
  catch (e) {
    console.error('Reply that could not be read (stop: ' + data.stop_reason + '):', text.slice(0, 300));
    const err = new Error('Bad JSON (stop: ' + data.stop_reason + ')'); err.retry = true; err.badJSON = true; throw err;
  }
}

async function callClaude(system, prompt, maxTokens) {
  let last;
  let p = prompt;
  for (let i = 0; i < 3; i++) {
    try { return await callClaudeOnce(system, p, Math.round(maxTokens * (1 + i * 0.5))); }
    catch (e) {
      last = e; console.error('Attempt ' + (i + 1) + ' failed:', e.message);
      if (!e.retry) break;
      if (e.badJSON) p = prompt + '\n\nIMPORTANT: Your reply must be ONLY the JSON object, starting with { and ending with }. No sentences before or after it.';
      await sleep(700 * (i + 1));
    }
  }
  throw last;
}

function clean(s, max) {
  return String(s || '').replace(/\s+/g, ' ').trim().slice(0, max);
}

const CONF = `"confidence": "strong" if well documented, "some" if some details are estimated, "limited" if records are thin,
 "sourceNote": "one short honest sentence on how sure we can be and why"`;

function sectionPrompt(id, sec, base, narrator) {
  const shared = `${base}
Section: "${sec.title}". Cover: ${sec.brief}.
Old-timer for this section: ${narrator}.`;
  const tail = `"oldTimer": {"name": "${narrator}", "quote": "2-3 sentences in their warm voice"},
 "wordBox": [2 to 4 objects {"term": "word from this section", "meaning": "plain-English meaning"}],
 "deeper": [exactly 4 short dig-deeper topics from this section, 2-5 words each],
 ${CONF}}`;
  if (sec.kind === 'pair') {
    const prices = id === 'everyday'
      ? `\n "prices": [exactly 8 objects {"item": "an everyday item or service", "price": "about how much, in that time's money", "note": "short note, e.g. a day's pay"}],\n "earnings": "one sentence: about what a typical worker earned then, so the prices make sense",`
      : '';
    return `${shared}
Compare the two sides: "${sec.left}" and "${sec.right}".
Reply with ONLY a JSON object:
{"intro": "2 sentences setting the scene",
 "left": {"label": "${sec.left}", "stories": [exactly 2 objects {"headline": "newspaper-style headline", "body": "a rich paragraph of 5-7 sentences with real everyday detail"}]},
 "right": {"label": "${sec.right}", "stories": [exactly 2 objects {"headline": "...", "body": "5-7 sentences"}]},${prices}
 ${tail}`;
  }
  if (sec.kind === 'family') {
    return `${shared}
Reply with ONLY a JSON object:
{"intro": "2 sentences setting the scene",
 "stories": [exactly 3 objects {"headline": "newspaper-style headline", "body": "a rich paragraph of 5-7 sentences"}], one about home and kids, one about toys, games and holidays, one about going out,
 "wore": {"women": "1-2 sentences on what women and girls wore", "men": "1-2 sentences on what men and boys wore", "kids": "1-2 sentences on what children wore to school and play"},
 ${tail}`;
  }
  if (sec.kind === 'nophones') {
    return `${shared}
Pick things that truly did not exist yet or were rare for regular people at this exact time (for very old times, things like electric lights, running water, cars, radio could fit).
Reply with ONLY a JSON object:
{"intro": "2 sentences, starting with something like: That's right, no cell phones!",
 "didntHave": [exactly 6 objects {"thing": "something we have today", "instead": "2 sentences on what people did instead back then"}],
 "goodTimes": [exactly 4 short sentences about how people still had a good time, with real examples from that time],
 "lesson": "one warm sentence about what we can learn from them",
 ${tail}`;
  }
  return `${shared}
Reply with ONLY a JSON object:
{"intro": "1-2 sentences setting the scene",
 "stories": [exactly 3 objects {"headline": "newspaper-style headline", "body": "a rich paragraph of 5-7 sentences with real detail"}],
 "didYouKnow": "one surprising true fact from this section, 1-2 sentences",
 ${tail}`;
}

module.exports = async (req, res) => {
  const allowed = (process.env.ALLOWED_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean);
  const origin = req.headers.origin || '';
  if (allowed.length && origin && !allowed.includes(origin)) {
    return res.status(403).json({ error: 'This tool only works on Learn...Wow! sites.' });
  }
  if (origin) { res.setHeader('Access-Control-Allow-Origin', origin); res.setHeader('Vary', 'Origin'); }
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    const action = body.action;
    const when = describeWhen(body.when);
    const place = clean(body.place, 80) || 'United States';
    const question = clean(body.question, 500);
    const context = clean(body.context, 5000);
    const base = `${levelNote()}
Time: ${when.focus}
Place: ${place} (national level).
${oldTimesNote(when)}`;

    if (action === 'edition') {
      const prompt = `${base}
Write the masthead details for this edition.
If the place did not exist under that name at that time, set "placeNote" to one sentence explaining what it was then (for example a colony or kingdom); otherwise "".
Reply with ONLY a JSON object:
{"dateline": "the date line as an old paper would print it, e.g. Tuesday, June 14, 1955 (weekday only if you are sure)",
 "paperPrice": "about what a newspaper cost then, e.g. 5 cents, or Not yet invented",
 "welcome": "2-3 warm sentences welcoming the time traveler and setting the mood of that time and place",
 "bigPicture": "2 sentences: the single biggest thing going on then",
 "placeNote": "",
 "weather": "one short line on the season or typical weather, only if sensible, otherwise empty",
 "oldNewspaper": ${oldTimesNote(when) ? 'true' : 'false'},
 ${CONF}}`;
      const out = await callClaude(SAFETY, prompt, 900);
      out.label = when.label;
      return res.status(200).json(out);
    }

    if (action === 'section') {
      const id = String(body.section || '');
      const sec = SECTIONS[id];
      if (!sec) return res.status(400).json({ error: 'Unknown section.' });
      const n = Math.max(0, Object.keys(SECTIONS).indexOf(id)) % NARRATORS.length;
      const out = await callClaude(SAFETY, sectionPrompt(id, sec, base, NARRATORS[n]), 2600);
      out.id = id; out.title = sec.title; out.kind = sec.kind;
      return res.status(200).json(out);
    }

    if (action === 'deeper') {
      const topic = clean(body.topic, 120);
      const sectionTitle = clean(body.sectionTitle, 80);
      if (!topic) return res.status(400).json({ error: 'Pick a topic to dig into.' });
      const prompt = `${base}
The reader is in the "${sectionTitle}" section and wants to dig deeper into: "${topic}".
What they already read (do not repeat it):
${context || '(nothing yet)'}
Write a feature story about twice as long as a normal section story, with NEW details.
Reply with ONLY a JSON object:
{"headline": "newspaper-style headline",
 "paragraphs": [4 to 6 paragraphs of 3-5 sentences each],
 "picture": "1-2 sentences describing what you would see if you were standing there (sights, sounds, smells)",
 "oldTimer": {"name": "one of Grandma Rose, Grandpa Walt, Miss Hattie, Mr. Ray", "quote": "2-3 sentences"},
 "wordBox": [1 to 3 objects {"term": "...", "meaning": "..."}],
 "more": [exactly 2 more related topics, 2-5 words each],
 ${CONF}}`;
      const out = await callClaude(SAFETY, prompt, 2400);
      return res.status(200).json(out);
    }

    if (action === 'compare') {
      const prompt = `${base}
Make a THEN vs. NOW comparison between that time and today (2026), across everyday life.
For NOW, describe how it usually works on a smartphone or modern device when that makes sense.
Reply with ONLY a JSON object:
{"intro": "1-2 sentences",
 "rows": [exactly 8 objects {"topic": "2-4 words, e.g. Getting the news", "icon": "one emoji", "then": "2 sentences about that time, with a price or detail when known", "now": "1-2 sentences about today", "app": "short label for the phone screen, e.g. News app, Grocery app, Video call"}],
 "takeaway": "one warm sentence about what changed and what stayed the same"}
Use topics like: a loaf of bread, getting the news, talking to someone far away, listening to music, getting around, a kid after school, a workday, a night of fun. Adjust them to fit the time.`;
      const out = await callClaude(SAFETY, prompt, 2000);
      return res.status(200).json(out);
    }

    if (action === 'ask') {
      if (!question) return res.status(400).json({ error: 'Type a question first.' });
      const prompt = `${base}
The time traveler has been reading this edition:
${context || '(no edition yet)'}
Their question: "${question}"
If the question is too vague to answer well, set "clarify" to ONE short question and give 3 or 4 short tap "choices", with the first choice always "A general overview". Otherwise "clarify" is "" and "choices" is [].
Reply with ONLY a JSON object:
{"clarify": "", "choices": [],
 "headline": "short newspaper-style headline for the answer",
 "paragraphs": [2 to 4 paragraphs of 3-5 sentences],
 "wordBox": [0 to 3 objects {"term": "...", "meaning": "..."}],
 "followups": [exactly 2 short questions they might ask next],
 ${CONF}}`;
      const out = await callClaude(SAFETY, prompt, 1800);
      return res.status(200).json(out);
    }

    return res.status(400).json({ error: 'Unknown action' });
  } catch (e) {
    console.error(e);
    const busy = /AI error (429|529|503)/.test(e.message);
    return res.status(500).json({ detail: String(e.message || '').slice(0, 160), error: busy ? 'Lots of time travelers right now. Try again in a few seconds.' : 'The Time Machine hit a bump. Try again in a moment.' });
  }
};
