// The Time Machine - live page writer (Vercel Edge function)
// Streams each newspaper page to the reader as the AI writes it, so stories appear on screen in seconds.
// Uses the same ANTHROPIC_API_KEY as the rest of the tool. Nothing to set up in Vercel: the line below tells Vercel how to run it.
// The prompts here are copied from timemachine.js; keep the two in step when pages change.

export const config = { runtime: 'edge' };

const DEFAULT_MODEL = 'claude-sonnet-5-5';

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


function allowedOrigin(req) {
  const allowed = (process.env.ALLOWED_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean);
  const origin = req.headers.get('origin') || '';
  return !(allowed.length && origin && !allowed.includes(origin));
}

export default async function handler(req) {
  const json = (o, status) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json' } });
  if (req.method !== 'POST') return json({ error: 'POST only' }, 405);
  if (!allowedOrigin(req)) return json({ error: 'This tool only works on Learn...Wow! sites.' }, 403);
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return json({ error: 'The Time Machine is not set up yet.' }, 500);
  let body = {};
  try { body = await req.json(); } catch (e) {}
  const id = String(body.page || '');
  const pg = PAGES[id];
  if (!pg) return json({ error: 'Unknown page.' }, 400);
  const when = describeWhen(body.when);
  const place = clean(body.place, 80) || 'United States';
  const base = `${levelNote()}
Time: ${when.focus}
Place: ${place === 'The Whole World' ? 'The Whole World (global edition: cover the world, not one country)' : place + ' (national level)'}.
${oldTimesNote(when)}`;
  const narrator = NARRATORS[PAGE_IDS.indexOf(id) % NARRATORS.length];

  const r = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
    body: JSON.stringify({
      model: process.env.ANTHROPIC_MODEL || DEFAULT_MODEL,
      max_tokens: 7000, stream: true, thinking: { type: 'disabled' }, system: SAFETY,
      messages: [{ role: 'user', content: pagePrompt(id, pg, base, narrator) + '\n\nFormatting rule: inside text values never use double quote marks; use single quotes instead. Reply with ONLY the JSON object.' }]
    })
  });
  if (!r.ok || !r.body) return json({ error: 'busy' }, r.status === 429 || r.status === 529 ? 503 : 502);

  const upstream = r.headers.get('content-type') || '';
  const dec = new TextDecoder(), enc = new TextEncoder();
  const hdrs = { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-cache, no-transform', 'x-accel-buffering': 'no', 'x-tm-upstream': upstream.slice(0, 60) };
  // If the AI answered all at once instead of word by word, pass the whole answer along.
  if (!upstream.includes('event-stream')) {
    let txt = '';
    try { const d = await r.json(); txt = (d.content || []).map(c => c.text || '').join(''); } catch (e) {}
    return new Response(txt, { status: 200, headers: hdrs });
  }
  let buf = '';
  const stream = new ReadableStream({
    async start(ctl) {
      const reader = r.body.getReader();
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buf += dec.decode(value, { stream: true });
          let nl;
          while ((nl = buf.indexOf('\n')) >= 0) {
            const line = buf.slice(0, nl).trim(); buf = buf.slice(nl + 1);
            if (!line.startsWith('data:')) continue;
            let ev; try { ev = JSON.parse(line.slice(5)); } catch (e) { continue; }
            if (ev.type === 'content_block_delta' && ev.delta && typeof ev.delta.text === 'string') ctl.enqueue(enc.encode(ev.delta.text));
          }
        }
      } catch (e) {}
      ctl.close();
    }
  });
  return new Response(stream, { status: 200, headers: hdrs });
}
