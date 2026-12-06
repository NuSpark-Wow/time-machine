// The Time Machine - AI helper (Vercel serverless function)
// Needs ANTHROPIC_API_KEY in the Vercel project's Environment Variables.
// Optional: ANTHROPIC_MODEL (defaults below), ALLOWED_ORIGINS (comma list, e.g. https://nusparklearnwow.com,https://www.nusparklearnwow.com)

const DEFAULT_MODEL = 'claude-sonnet-5-5';
// Pages, the front page and Then vs. Now use the faster model so readers wait about 10 seconds, not 30.
// To put pages back on the richer model, add PAGE_MODEL in Vercel (for example claude-sonnet-5-5).
const FAST_MODEL = 'claude-haiku-5-5';
const pageModel = () => process.env.PAGE_MODEL || FAST_MODEL;

const NARRATORS = ['Grandma Rose', 'Grandpa Walt', 'Miss Hattie', 'Mr. Ray'];

const PAGES = {
  gov: { section: 'Front Page', title: 'Government & Politics', brief: 'the national government and leaders, elections and campaigns, new laws, court decisions, big debates of the day and how ordinary people felt about them' },
  war: { section: 'Front Page', title: 'War & Big Events', brief: 'wars, conflicts and peace efforts, the military, world events touching the country, disasters and the big national moments everyone talked about' },
  tech: { section: 'Science', title: 'Technology', brief: 'new machines, gadgets and home appliances, communication (telegraph, phone, radio, TV, computers as fits the time) and engineering projects. Leave cars, trains, ships and planes to the Travel Conditions pages.' },
  innov: { section: 'Science', title: 'Other Innovations', brief: 'science discoveries, exploration, space or flight, new materials, farming and food science, and clever new ideas changing daily life' },
  sports: { section: 'Pop Culture', title: 'Sports', brief: 'the popular sports, big games and champions, star athletes, how people followed sports (in person, newspaper, radio, TV), and sports kids played' },
  ent: { section: 'Pop Culture', title: 'Entertainment', brief: 'movies, music, radio and TV, recordings, stars of the day, dances, fads and crazes. Leave theater, circuses and fairs to The Weekend pages.' },
  prevent: { section: 'Health', title: 'Preventive Healthcare', brief: 'how people tried to stay healthy: hygiene, diet beliefs, exercise, home remedies, public health campaigns, vaccines, and what a checkup or doctor visit was like' },
  medinnov: { section: 'Health', title: 'Medical Innovation', brief: 'new medicines, treatments, hospitals and surgery, medical discoveries and the doctors and scientists behind them, and how long people lived' },
  urban: { section: 'Everyday Living', title: 'Urban Life', prices: true, brief: 'daily life in the cities: homes and apartments, kitchens and chores, food and shopping, getting around, school, neighborhoods' },
  rural: { section: 'Everyday Living', title: 'Rural Life', prices: true, brief: 'daily life in the country and on farms: homes, chores, farm work, food, the general store, getting to town, one-room or country schools' },
  office: { section: 'Work', title: 'At the Office', brief: 'office and white-collar work: clerks, typists and secretaries, managers, bankers and shopkeepers, office machines, how business got done, hours and pay' },
  factory: { section: 'Work', title: 'At the Factory', brief: 'factory, mill, mine and blue-collar work: the machines, shifts and hours, safety, unions, pay, and what the work felt like' },
  home: { section: 'Family Life', title: 'Home & Family', brief: 'family routines, mealtime, what kids did after school, toys and games, chores, holidays and celebrations at home' },
  kids: { section: 'Family Life', title: 'Kids & Growing Up', brief: 'what childhood was like: school and lessons, toys and games, chores and allowance, what kids did for fun, and how growing up then was different. No dating.' },
  women: { section: 'Fashion', title: "Women's Fashion", fashion: 'women', brief: "what women and girls wore: everyday casual clothes, dressing up and Sunday best, fancy and formal outfits, hairstyles, hats and accessories, makeup and perfume" },
  men: { section: 'Fashion', title: "Men's Fashion", fashion: 'men', brief: "what men and boys wore: everyday casual clothes, work and dress-up clothes, fancy and formal outfits, hats and hairstyles, colognes, shaving and grooming" },
  road: { section: 'Travel Conditions', title: 'On the Road', maps: true, brief: 'cars and what they cost, buses, streetcars, horses and wagons as fits the time, roads and highways and what condition they were in, road maps and how people found their way, gas stations, traffic rules and road trips. For at least one story, the photo search should be a road map of that time and place (for example "1950s highway map")' },
  rails: { section: 'Travel Conditions', title: 'Rails, Ships & Skies', brief: 'trains and stations, ocean liners, ferries and boats, and air travel as fits the time: what a ticket cost and what the trip was like' },
  parks: { section: 'The Weekend', title: 'Amusement Parks & Fairs', brief: 'amusement parks and their rides, boardwalks, county and state fairs, world fairs and expos, the midway, the food and what it cost' },
  shows: { section: 'The Weekend', title: 'Circuses, Shows & Theater', brief: 'the circus coming to town, traveling shows, vaudeville or music halls, plays, Broadway or the big stage of that country, and big touring productions' }
};
const PAGE_IDS = Object.keys(PAGES);

const SAFETY = `You are the editor of "The Time Machine Gazette", inside "The Time Machine", a Learn...Wow! learning tool for everyone from teens to grandparents.
The visitor travels to a past time and place and you write their custom newspaper so they can FEEL what life was like, not just read facts.
Rules:
- Plain English. Short sentences. Warm, vivid and a little fun, like a friendly old newspaper. Define any unusual word.
- Accuracy first. Only include things you are confident are true for that time and place. Never invent specific headlines, quotes from real people, statistics or prices. When a number is an estimate, say "about". If records for that exact day or month are thin, say so plainly and describe what was happening around that time instead.
- Prices: give them in the money of that place and time, and say "about". For The Whole World, name the country each price comes from.
- Be honest about the past: include hardships and who was left out (for example segregation, child labor, women's limits, poverty) in an age-appropriate way, without lecturing. Hard times and good times can both be true.
- National level only: the whole country (or empire, kingdom or civilization), not one town. When the place is "The Whole World", go global instead: the biggest world stories and everyday life across different parts of the world, always saying which country or region each detail comes from, and comparing places where that helps (for example city life in London vs. a village in India).
- Family-friendly. War, crime and disasters are covered gently and without graphic detail. No dating content.
- Fashion pages describe clothes, hair, makeup and grooming respectfully, with no body-shaming.
- Wrap 2 or 3 key words per paragraph in **double asterisks** so they show in bold.
- The old-timers (Grandma Rose, Grandpa Walt, Miss Hattie, Mr. Ray) are made-up friendly characters. When the time is within living memory (about the last 90 years), they speak as if they lived it ("Oh, I remember..."). When it is older, they pass along what their great-grandparents told them or what they read ("My great-grandpa used to say..."). Their quotes add feeling and everyday detail, never new facts that are not true.`;

function levelNote() {
  return 'Audience: everyone, from teens to grandparents. Some readers lived through this time and will love the memories; younger readers may take today for granted, so make the past vivid, surprising and easy to picture. Engaging and informative, never childish.';
}

const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];

const SEASONS = [
  { name: 'Winter', months: 'January to March' },
  { name: 'Spring', months: 'April to June' },
  { name: 'Summer', months: 'July to September' },
  { name: 'Fall', months: 'October to December' }
];

function describeWhen(w) {
  w = w || {};
  const mode = ['day', 'month', 'season', 'year', 'ancient'].includes(w.mode) ? w.mode : 'season';
  const era = mode === 'ancient' && w.era === 'BC' ? 'BC' : 'AD';
  const year = Math.max(1, Math.min(4000, parseInt(w.year, 10) || 1950));
  const yearText = era === 'BC' ? `${year} BC` : String(year);
  const m = Math.max(1, Math.min(12, parseInt(w.month, 10) || 1));
  const d = Math.max(1, Math.min(31, parseInt(w.day, 10) || 1));
  if (mode === 'day') return { mode, label: `${MONTHS[m - 1]} ${d}, ${yearText}`, focus: `ONE specific day: ${MONTHS[m - 1]} ${d}, ${yearText}. This is the newspaper for that morning: what happened that day and that week, and what daily life was like right then. If little is recorded for this exact day, say so and cover that week or month instead.`, year, era };
  if (mode === 'month') return { mode, label: `${MONTHS[m - 1]} ${yearText}`, focus: `ONE month: ${MONTHS[m - 1]} ${yearText}. This is a month-in-review edition: what happened during that month and what daily life was like that season.`, year, era };
  if (mode === 'season') {
    const sn = SEASONS[Math.max(1, Math.min(4, parseInt(w.season, 10) || 1)) - 1];
    return { mode, label: `${sn.name} ${yearText}`, focus: `ONE season of three months: ${sn.months} ${yearText} (${sn.name} ${yearText}). Stay inside those three months: what happened then and what daily life was like that season. Do not drift into the rest of the year.`, year, era };
  }
  if (mode === 'year') return { mode, label: yearText, focus: `ONE whole year: ${yearText}. This is a year-in-review edition: the biggest events across all twelve months and what daily life was like that year. Spread the stories across the year rather than one week.`, year, era };
  return { mode, label: `around ${yearText}`, focus: `LONG AGO: the years around ${yearText} (a span of about ten years, centered on ${yearText}). Records from this far back are thinner, so describe what life was generally like then and the big events of that period, and be honest about what historians do not know.`, year, era };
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

async function callClaudeOnce(system, prompt, maxTokens, model) {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) throw new Error('Missing ANTHROPIC_API_KEY');
  const r = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
    body: JSON.stringify({
      model: model || process.env.ANTHROPIC_MODEL || DEFAULT_MODEL,
      max_tokens: maxTokens,
      thinking: { type: 'disabled' }, // no hidden thinking first: faster, and it can't use up the room for the answer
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

async function callClaude(system, prompt, maxTokens, model) {
  let last;
  let p = prompt;
  for (let i = 0; i < 2; i++) {
    try { return await callClaudeOnce(system, p, Math.round(maxTokens * (1 + i * 0.5)), model); }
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

function pagePrompt(id, pg, base, narrator) {
  const extra = pg.prices
    ? `\n "prices": [exactly 8 objects {"item": "an everyday item or service", "price": "about how much, in that time's money", "note": "short note, e.g. a day's pay"}],\n "earnings": "one sentence: about what a typical worker earned then, so the prices make sense",`
    : pg.fashion
    ? `\n "trend": {"name": "the one look everybody wanted then, 2-5 words", "why": "2 sentences on why it was the rage"},\n "looks": [exactly 3 objects {"label": "Everyday casual" | "Dressing up" | "Fancy night out", "text": "2-3 sentences describing the outfit"}],\n "grooming": {"title": "${pg.fashion === 'women' ? 'Makeup & Perfume' : 'Colognes & Grooming'}", "text": "2-3 sentences"},`
    : '';
  return `${base}
This is ONE full page of the newspaper: section "${pg.section}", page "${pg.title}". Cover: ${pg.brief}.
Old-timer for this page: ${narrator}.
For each story, "photo" is a short search for a photo archive (Library of Congress, Wikimedia Commons) that matches photo TITLES literally: use proper names with Capital Letters for famous people, events or places (for example "Dwight Eisenhower", "Brooklyn Dodgers 1955"), or a plain physical thing plus decade for everyday life (for example "1950s kitchen", "farm family 1930s"). Before photography (before about 1840), use artwork words (for example "Roman mosaic", "colonial painting").
Keep every field to the length asked; do not add extra fields or commentary.
Reply with ONLY a JSON object:
{"intro": "2 sentences setting the scene for this page",
 "stories": [exactly 4 objects {"headline": "newspaper-style headline", "body": "one rich paragraph of 6 to 8 sentences (never more than 8) with real, specific detail", "photo": "2-4 word archive search"}],
 "didYouKnow": "one surprising true fact from this page, 1-2 sentences",${extra}
 "oldTimer": {"name": "${narrator}", "quote": "2-3 sentences in their warm voice"},
 "wordBox": [2 to 4 objects {"term": "word from this page", "meaning": "plain-English meaning"}],
 "deeper": [exactly 4 short dig-deeper topics from this page, 2-5 words each],
 ${CONF}}`;
}

module.exports = async (req, res) => {
  if (!(await require("./_lwgate")(req, res, "time-machine"))) return;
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
Place: ${place === 'The Whole World' ? 'The Whole World (global edition: cover the world, not one country)' : place + ' (national level)'}.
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
      const out = await callClaude(SAFETY, prompt, 1500, pageModel());
      out.label = when.label;
      return res.status(200).json(out);
    }

    if (action === 'page') {
      const id = String(body.page || '');
      const pg = PAGES[id];
      if (!pg) return res.status(400).json({ error: 'Unknown page.' });
      const narrator = NARRATORS[PAGE_IDS.indexOf(id) % NARRATORS.length];
      const out = await callClaude(SAFETY, pagePrompt(id, pg, base, narrator), 7000, pageModel());
      out.id = id; out.title = pg.title; out.section = pg.section;
      out.era = when.label + ', ' + place; out.maps = !!pg.maps;
      return res.status(200).json(out);
    }

    if (action === 'deeper') {
      const topic = clean(body.topic, 120);
      const sectionTitle = clean(body.sectionTitle, 80);
      if (!topic) return res.status(400).json({ error: 'Pick a topic to dig into.' });
      const prompt = `${base}
The reader is on the "${sectionTitle}" page and wants to dig deeper into: "${topic}".
What they already read (do not repeat it):
${context || '(nothing yet)'}
Write a feature story about twice as long as a normal section story, with NEW details.
Reply with ONLY a JSON object:
{"headline": "newspaper-style headline",
 "paragraphs": [4 to 5 paragraphs of 3-5 sentences each],
 "picture": "1-2 sentences describing what you would see if you were standing there (sights, sounds, smells)",
 "oldTimer": {"name": "one of Grandma Rose, Grandpa Walt, Miss Hattie, Mr. Ray", "quote": "2-3 sentences"},
 "wordBox": [1 to 3 objects {"term": "...", "meaning": "..."}],
 "more": [exactly 2 more related topics, 2-5 words each],
 ${CONF}}`;
      const out = await callClaude(SAFETY, prompt, 5000, pageModel());
      return res.status(200).json(out);
    }

    if (action === 'highlights') {
      const id = String(body.page || '');
      const pg = PAGES[id];
      const topic = pg ? `${pg.section}: ${pg.title} (${pg.brief})` : 'everyday life';
      const exclude = (Array.isArray(body.exclude) ? body.exclude : []).slice(0, 24).map(x => clean(x, 160)).filter(Boolean);
      const prompt = `${base}
Give 4 quick, surprising highlights about this time and place that fit this topic: ${topic}.
${exclude.length ? 'Do NOT repeat or reword any of these, already shown:\n' + exclude.map(x => '- ' + x).join('\n') : ''}
Each one is a single short sentence a reader can take in at a glance (under 22 words), true and specific. Say "about" for estimates.
Reply with ONLY a JSON object:
{"items": [exactly 4 objects {"icon": "one emoji", "text": "the highlight"}]}`;
      const out = await callClaude(SAFETY, prompt, 800, pageModel());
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
      const out = await callClaude(SAFETY, prompt, 3500, pageModel());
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
      const out = await callClaude(SAFETY, prompt, 3500);
      return res.status(200).json(out);
    }

    return res.status(400).json({ error: 'Unknown action' });
  } catch (e) {
    console.error(e);
    const busy = /AI error (429|529|503)/.test(e.message);
    return res.status(500).json({ detail: String(e.message || '').slice(0, 160), error: busy ? 'Lots of time travelers right now. Try again in a few seconds.' : 'The Time Machine hit a bump. Try again in a moment.' });
  }
};
