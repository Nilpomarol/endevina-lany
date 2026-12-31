// Pure game logic: no page, no Spotify.
// Everything before 1960 counts as one decade, 1950.
export const decade = year => Math.max(1950, Math.floor(year / 10) * 10);
// The songs of the chosen decades and languages.
export const pool = (songs, { decades, languages }) =>
  songs.filter(s => languages.includes(s.language) && decades.includes(decade(s.year)));

// Letters and digits only, without accents: "Lax'n'Busto" is found with "laxn" and "Lluís" with "lluis".
const plain = text => text.normalize('NFD').replace(/[^\p{L}\p{N} ]/gu, '').toLowerCase().trim();
// The songs that pass every filter. An empty one lets all of them through.
export function search(songs, { decades, languages, artist }) {
  const name = plain(artist);
  return songs.filter(s => (!decades.length || decades.includes(decade(s.year))) && (!languages.length || languages.includes(s.language)) && plain(s.artist).includes(name));
}

// How likely a song still is when the last one, the one before and so on have its decade.
// Not lower: ruling a decade out would be a hint of the next year.
const DECADE = [.5, .7, .85];
// The same for its language, but gentler the more of the songs are in it: with all of them, it changes nothing.
const LANGUAGE = [.12, .6];
// For each song that a decade has above its share of the last 15. Below it, the decade becomes as much more likely.
const BALANCE = .85;
// How likely a song still is when its year is at most two away from the last one.
const CLOSE = .4;
// Everyone in "Shakira & Alejandro Sanz" or "Bad Bunny i Jhay Cortez" counts as an artist.
const artists = song => song.artist.toLowerCase().split(/, | & | i | y /);

// Puts the songs in a random order that spreads decades, languages and artists, to be played behind those in `before`.
// In any 30 songs an artist may come twice, but not in a row, and a third time only if nothing else is left.
// Songs not heard lately go first, then those of the oldest day, unless the only ones left would break that.
function lineUp(songs, heard, random, before = []) {
  const left = songs.map(s => ({ id: s.id, year: s.year, decade: decade(s.year), language: s.language, artists: artists(s), day: heard[s.id] ?? -1 }));
  const byId = new Map(left.map(s => [s.id, s])), line = before.map(id => byId.get(id));
  const place = new Map(before.map((id, i) => [id, i])), apart = Math.floor(songs.length / 2);   // for a song that comes again
  const share = {}, spoken = {};   // how much of the songs each decade and each language is
  for (const s of left) {
    share[s.decade] = (share[s.decade] ?? 0) + 1 / songs.length;
    spoken[s.language] = (spoken[s.language] ?? 0) + 1 / songs.length;
  }
  while (left.length) {
    const recent = line.slice(-30).reverse(), seen = new Map(), less = {};
    recent.forEach((s, i) => s.artists.forEach(a => seen.set(a, { times: (seen.get(a)?.times ?? 0) + 1, ago: seen.get(a)?.ago ?? i + 1 })));
    DECADE.forEach((f, i) => { if (recent[i]) less[recent[i].decade] = (less[recent[i].decade] ?? 1) * f; });
    LANGUAGE.forEach((f, i) => { if (recent[i]) less[recent[i].language] = (less[recent[i].language] ?? 1) * f ** (1 - spoken[recent[i].language]); });
    const lately = recent.slice(0, 15);
    for (const d in share) less[d] = (less[d] ?? 1) * BALANCE ** (lately.filter(s => s.decade === +d).length - share[d] * lately.length);
    let from = [], fitting = false, sum = 0;
    for (const s of left) {
      if (line.length - place.get(s.id) <= apart) continue;
      let times = 0, ago = Infinity;
      for (const a of s.artists) {
        const known = seen.get(a);
        if (known) times = Math.max(times, known.times), ago = Math.min(ago, known.ago);
      }
      const fits = times < 2 && ago > 1;
      if (fitting && (!fits || s.day > from[0].s.day)) continue;
      if (fits && (!fitting || s.day < from[0].s.day)) from = [], fitting = true, sum = 0;   // better than all those before
      const weight = (less[s.decade] ?? 1) * (less[s.language] ?? 1) * (Math.abs(s.year - recent[0]?.year) <= 2 ? CLOSE : 1)
        * (times ? (times > 1 ? .02 : .5) * (ago <= 5 ? .1 : 1) : 1);
      from.push({ s, weight });
      sum += weight;
    }
    let at = random() * sum;
    const { s } = from.find(r => (at -= r.weight) < 0) ?? from.at(-1);
    line.push(s);
    left.splice(left.indexOf(s), 1);
  }
  return line.slice(before.length).map(s => s.id);
}

// The songs marked as wrong, `errors` being { id: what is wrong }. One replaced since then no longer appears.
export const marked = (songs, errors) => songs.filter(s => errors[s.id]).map(s => ({ ...s, why: errors[s.id] }));
export const asText = list => "Endevina l'any, cançons per revisar:\n\n" +
  list.map(s => `${s.title} – ${s.artist} (${s.year}): ${s.why}\nhttps://open.spotify.com/track/${s.id}`).join('\n\n');

// Songs already heard, as { id: day }, without those from more than three months ago.
export const remembered = (heard, today) => Object.fromEntries(Object.entries(heard ?? {}).filter(([, day]) => today - day < 90));

export const newGame = (songs, choice, heard = {}, random = Math.random) =>
  ({ order: lineUp(pool(songs, choice), heard, random), at: 0, clip: choice.clip });

// The last 50 games, the latest first, with this one brought up to date: when it started and its first `count` songs.
export const record = (past, { start, order }, count) =>
  [{ start, songs: [...new Set(order.slice(0, count))] }, ...past.filter(g => g.start !== start)].slice(0, 50);

// The songs with these ids, by year. Those that have left the list are skipped.
export const byYear = (songs, ids) => songs.filter(s => ids.includes(s.id)).sort((a, b) => a.year - b.year);

// These songs in the order given, one per line with tabs between, to paste in a spreadsheet and see how they were drawn.
export const asTable = (songs, ids) => [['núm.', 'any', 'idioma', 'artista', 'títol'],
  ...ids.map(id => songs.find(s => s.id === id)).filter(Boolean).map((s, i) => [i + 1, s.year, s.language, s.artist, s.title])].map(row => row.join('\t')).join('\n');

// A game never runs out: at the last song, all of them go again behind it, in another order.
export function extend(game, songs, random = Math.random) {
  if (game.at + 1 < game.order.length) return;
  const played = new Set(game.order);
  game.order.push(...lineUp(songs.filter(s => played.has(s.id)), {}, random, game.order));
}

// The saved game, or null if there is none or one of its songs has left the list.
export function restore(saved, songs) {
  try {
    const { order, at, clip, start } = JSON.parse(saved);
    const ids = new Set(songs.map(s => s.id));
    return order.every(id => ids.has(id)) && Number.isInteger(at) && at >= 0 && at < order.length ? { order, at, clip: !!clip, ...(start && { start }) } : null;
  } catch {
    return null;
  }
}
