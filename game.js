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

export const newGame = (songs, choice, random = Math.random) =>
  ({ order: shuffle(pool(songs, choice).map(s => s.id), random), at: 0, clip: choice.clip });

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
