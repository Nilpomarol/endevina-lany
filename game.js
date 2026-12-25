// Pure game logic: no page, no Spotify.
// The songs of the chosen decades and languages. Everything before 1960 counts as one decade, 1950.
export const pool = (songs, { decades, languages }) =>
  songs.filter(s => languages.includes(s.language) && decades.includes(Math.max(1950, Math.floor(s.year / 10) * 10)));

function shuffle(ids, random) {
  for (let i = ids.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [ids[i], ids[j]] = [ids[j], ids[i]];
  }
  return ids;
}

// The songs marked as wrong, `errors` being { id: what is wrong }. One replaced since then no longer appears.
export const marked = (songs, errors) => songs.filter(s => errors[s.id]).map(s => ({ ...s, why: errors[s.id] }));
export const asText = list => "Endevina l'any, cançons per revisar:\n\n" +
  list.map(s => `${s.title} – ${s.artist} (${s.year}): ${s.why}\nhttps://open.spotify.com/track/${s.id}`).join('\n\n');

// Songs already heard, as { id: day }, without those from more than three months ago.
export const remembered = (heard, today) => Object.fromEntries(Object.entries(heard ?? {}).filter(([, day]) => today - day < 90));

// Songs not heard lately go first. The others wait behind them, those of the oldest day first.
export function newGame(songs, choice, heard = {}, random = Math.random) {
  const day = id => heard[id] ?? -1;
  return { order: shuffle(pool(songs, choice).map(s => s.id), random).sort((a, b) => day(a) - day(b)), at: 0, clip: choice.clip };
}

// A game never runs out: at the last song, all of them are shuffled again behind it.
export function extend(game, random = Math.random) {
  if (game.at + 1 < game.order.length) return;
  const last = game.order.at(-1), again = shuffle([...new Set(game.order)], random);
  if (again[0] === last) again.push(again.shift());
  game.order.push(...again);
}

// The saved game, or null if there is none or one of its songs has left the list.
export function restore(saved, songs) {
  try {
    const { order, at, clip } = JSON.parse(saved);
    const ids = new Set(songs.map(s => s.id));
    return order.every(id => ids.has(id)) && Number.isInteger(at) && at >= 0 && at < order.length ? { order, at, clip: !!clip } : null;
  } catch {
    return null;
  }
}
