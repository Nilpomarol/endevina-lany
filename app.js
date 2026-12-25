import { asText, extend, marked, newGame, pool, remembered, restore } from './game.js';
import { account, CLIENT_ID, finishSignIn, signedIn, signIn, signOut, wholeSongs } from './spotify.js';

const $ = id => document.getElementById(id);
const all = selector => document.querySelectorAll(selector);
const SAVE = 'partida', CHOICE = 'tria', HEARD = 'sentides', NAME = 'compte', ERRORS = 'errors';
const CLIP = 30000;   // how much of each song the short mode plays, in ms
const PLAY = 'M8 3l19 12L8 27z', PAUSE = 'M7 4h6v22H7zM17 4h6v22h-6z';

// ---- Tiles: a quarter pattern turned four times. The song's place in the game picks its look.
// Each design has two shapes and the way each one moves while the song plays.
const PETAL = 'M50 50C50 26 66 8 92 8C92 34 74 50 50 50z', LEAF = 'M50 0C61 10 61 22 50 32C39 22 39 10 50 0z';
const SHAPES = [
  [PETAL, LEAF, 'sway', 'edge'],
  ['M18 0A32 32 0 0 0 82 0z', 'M50 50C52 34 62 24 80 20C76 38 66 48 50 50z', 'edge', 'spin'],
  ['M50 0A50 50 0 0 1 100 50H78A28 28 0 0 0 50 22z', 'M100 0V20A20 20 0 0 1 80 0z', 'swell', 'corner'],
  ['M50 50A25 25 0 0 1 50 0H100A50 50 0 0 1 50 50z', 'M64 19a8 8 0 1 0 16 0a8 8 0 1 0 -16 0z', 'swell', 'dot'],
  ['M50 50V12L61 25H75V39L88 50z', 'M100 0V27L73 0z', 'spin', 'corner'],
  ['M50 50V0H100z', 'M77 33a7 7 0 1 0 14 0a7 7 0 1 0 -14 0z', 'whirl', 'spin'],
  ['M50 3L97 50H79L50 21z', 'M100 0V24A24 24 0 0 1 76 0zM50 50V33L67 50z', 'swell', 'swell'],
  ['M50 50L37 27L50 4L63 27z', 'M100 0V36A36 36 0 0 1 64 0H75A25 25 0 0 0 100 25z', 'sway', 'corner'],
  ['M50 0Q94 6 100 50Q56 44 50 0z', 'M50 46Q40 34 50 18Q60 34 50 46z', 'swell', 'spin'],
  ['M31 27a19 19 0 1 0 38 0a19 19 0 1 0 -38 0z', 'M100 0C85 2 76 11 72 28C89 24 98 15 100 0z', 'sway', 'corner'],
  ['M50 50L91 0H100V9z', 'M33 0A17 17 0 0 0 67 0z', 'whirl', 'edge'],
  ['M50 50L45 7H55zM50 50L76.9 16.1L83.9 23.1z', 'M100 0V15A15 15 0 0 1 85 0z', 'spin', 'corner']
];
const INKS = [['#173F3A', '#D9A441', '#C9D9DF'], ['#D9A441', '#7A2435', '#F3F5F2'], ['#F3F5F2', '#D9A441', '#7A2435'], ['#5E87A0', '#173F3A', '#F3F5F2'],
  ['#F3F5F2', '#8FB3C4', '#173F3A'], ['#7A2435', '#5E87A0', '#F3F5F2'], ['#173F3A', '#7A2435', '#D9A441']];
const inks = k => INKS[k * 3 % INKS.length];
const turned = (d, attrs) => [0, 1, 2, 3].map(n => `<g transform="rotate(${n * 90} 50 50)"><path d="${d}" style="--n:${n}" ${attrs(n)}></path></g>`).join('');
const solid = (d, ink, name) => turned(d, () => `class="${name}" fill="${ink}" stroke="${ink}" stroke-width=".3"`);
function tile(k) {
  const [d1, d2, move1, move2] = SHAPES[(k * 5 + Math.floor(k / SHAPES.length)) % SHAPES.length], [a, b, ground] = inks(k);
  return `<path d="M0 0h100v100H0z" fill="${ground}"></path>${solid(d1, a, 'petal ' + move1)}${solid(d2, b, move2)}<circle cx="50" cy="50" r="7" fill="${ground}"></circle>`;
}
const FLOOR = 30;   // tiles that fit on the floor
const BLANK = '<path d="M0 0h100v100H0z" fill="#D5DDD9"></path>';
const tiles = laid => Array.from({ length: FLOOR }, (_, k) => `<svg viewBox="0 0 100 100" style="--k:${k}">${k < laid ? tile(k + 1) : BLANK}</svg>`).join('');
$('broken').innerHTML = `<path d="M0 0h100v100H0z" fill="#C9D9DF"></path>${turned(PETAL, n => n === 2 ? 'fill="none" stroke="#173F3A" stroke-width=".8" stroke-dasharray="2 2"' : 'fill="#173F3A"')}${solid(LEAF, '#D9A441', '')}<circle cx="50" cy="50" r="7" fill="#C9D9DF"></circle>`;

// ---- Small touches
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const bump = el => calm || el.animate([{ scale: 1 }, { scale: .88 }, { scale: 1.07 }, { scale: 1 }], { duration: 380, easing: 'ease-out' });

// Turns a tile of the landing page over to show another design.
async function turnOver(svg) {
  if (calm || svg.getAnimations().length) return;
  const half = (from, to, easing) => svg.animate([{ transform: `perspective(300px) rotateY(${from}deg)` }, { transform: `perspective(300px) rotateY(${to}deg)` }], { duration: 260, easing }).finished;
  await half(0, 90, 'ease-in');
  svg.innerHTML = tile(1 + Math.floor(Math.random() * 84));
  await half(-90, 0, 'ease-out');
}
setInterval(() => {
  if (document.hidden || $('home').hidden) return;
  turnOver(all('#home .floor svg')[Math.floor(Math.random() * 20)]);
  const letters = all('#home h1 span');
  if (Math.random() < .3) hop(letters[Math.floor(Math.random() * letters.length)]);
}, 900);
$('home').addEventListener('click', e => {
  const svg = e.target.closest('.floor svg'), letter = e.target.closest('h1 span');
  if (svg) turnOver(svg);
  if (letter) hop(letter);
});
const hop = letter => calm || letter.animate([{ transform: 'none' }, { transform: 'translateY(-.32em) rotate(-9deg)' }, { transform: 'translateY(.04em) scale(1.12, .86)' }, { transform: 'none' }], { duration: 520, easing: 'ease-out' });

// Petals fly out from whatever was just chosen.
function burst(el, petals = 10) {
  if (calm) return;
  const app = document.querySelector('.app'), a = app.getBoundingClientRect(), b = el.getBoundingClientRect();
  for (let n = 0; n < petals; n++) {
    const petal = document.createElement('i'), angle = (n + Math.random() * .6) * 360 / petals, far = b.width * .5 + 20 + Math.random() * 26;
    petal.className = 'confetti';
    petal.style.cssText = `left:${b.left - a.left + b.width / 2}px;top:${b.top - a.top + b.height / 2}px;background:${['#D9A441', '#7A2435', '#5E87A0', '#173F3A'][n % 4]}`;
    app.append(petal);
    petal.animate([
      { transform: `rotate(${angle}deg) translateY(${-b.height * .3}px) scale(.4)`, opacity: 1 },
      { transform: `rotate(${angle}deg) translateY(${-far}px) scale(1)`, opacity: 1, offset: .6 },
      { transform: `rotate(${angle + 25}deg) translateY(${-far - 8}px) scale(0)`, opacity: 1 }
    ], { duration: 620, easing: 'cubic-bezier(.2, .8, .4, 1)' }).finished.then(() => petal.remove());
  }
}

// The screen stays on while the app is in view. Phones drop this each time the app is left, and some only grant it after a tap.
let lock;
async function stayAwake() {
  if (!document.hidden && (!lock || lock.released)) lock = await navigator.wakeLock?.request('screen').catch(() => {});
}
document.addEventListener('visibilitychange', stayAwake);
document.addEventListener('click', stayAwake);
stayAwake();

// ---- State
let songs = [], game;
let state = 'loading';      // loading, tap (needs a tap to sound), on (has sounded)
let silent = true;          // no sound heard yet from the current song
let paused = true, dragging = false, waiting;
let from = 0, length = 0;   // the stretch of the song being played, in ms
let placed, rewinding;      // short mode: times sent to its start; going back to it
const song = (ahead = 0) => songs.find(s => s.id === game.order[game.at + ahead]);
const save = () => localStorage.setItem(SAVE, JSON.stringify(game));
const today = () => Math.floor(Date.now() / 864e5);
function heardBefore() {
  try { return remembered(JSON.parse(localStorage.getItem(HEARD)), today()); } catch { return {}; }
}
function errors() {
  try { return JSON.parse(localStorage.getItem(ERRORS)) ?? {}; } catch { return {}; }
}
const clock = ms => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`;

function show(id) {
  for (const s of all('.screen')) s.hidden = s.id !== id;
  for (const c of all('[data-count]')) c.textContent = game.at + 1;
  for (const f of all(`#${id} .floor`)) f.innerHTML = tiles(id === 'home' ? FLOOR : game.at + 1);
}

function flip(open) {
  const s = song();
  $('card').classList.toggle('open', open);
  $('card').setAttribute('aria-label', open ? `${s.year}, ${s.title}, ${s.artist}. Toca per tapar la carta` : 'Carta tapada. Toca per girar-la');
  $('linkName').textContent = open ? 'Obre a Spotify' : 'Spotify';
  // The link would give the song away, so it only works once the card is revealed.
  drawFlag();
  if (open) $('link').href = 'https://open.spotify.com/track/' + s.id; else $('link').removeAttribute('href');
}

function drawFlag() {
  const why = errors()[song().id];
  $('flag').textContent = why ? 'Error apuntat' : 'Hi ha un error';
  $('flag').classList.toggle('on', !!why);
}
function mark(id, why) {
  localStorage.setItem(ERRORS, JSON.stringify({ ...errors(), [id]: why }));   // without a reason it is no longer marked
  drawFlag();
}

function draw() {
  const loading = state === 'loading';
  $('hint').textContent = loading ? 'Carregant la cançó…' : state === 'tap' ? 'Toca per escoltar-la' : 'Toca per girar-la';
  $('cardTile').classList.toggle('loading', loading);
  $('listen').hidden = state !== 'tap' || $('card').classList.contains('open');
  $('seek').disabled = $('toggle').disabled = state !== 'on' || silent;
  $('card').classList.toggle('playing', state === 'on' && !paused);
  $('toggleIcon').setAttribute('d', paused && !loading ? PLAY : PAUSE);
  $('toggle').setAttribute('aria-label', paused ? 'Reprodueix' : 'Posa en pausa');
}

// ---- Players: one plays the current song while the other gets the next one ready.
const players = [...all('.player')].map(el => ({ el, id: null, ready: false, ctl: null }));
let cur = players[0], api, whole;   // whole: the signed-in player, which then does all the playing
const uri = id => 'spotify:track:' + id;
const startOf = s => game.clip ? Math.round(s.seconds * .3) : 0;   // in seconds; past the intro, towards the chorus

function load(p, s) {
  if (!s || p.id === s.id) return;
  p.id = s.id;
  if (whole) return;
  p.ready = false;
  if (p.ctl) p.ctl.loadUri(uri(s.id)); else create(p);
}

function create(p) {
  if (!api || p.made) return;
  const first = p.made = p.id, slot = p.el.firstElementChild;
  p.slot = slot;
  api.createController(slot, { uri: uri(first), width: '100%', height: 152 }, ctl => {
    if (p.slot !== slot) return;   // given up on, see renew
    p.ctl = ctl;
    ctl.addListener('ready', () => {
      p.ready = true;
      if (p !== cur) return;
      if (state === 'loading' && !$('play').hidden) ctl.play(); else preload();
    });
    ctl.addListener('playback_started', () => {
      if (p !== cur || !p.ready || state !== 'loading' || $('play').hidden) return;
      state = 'on';   // positions only come once a second, so do not wait for one to say it plays
      paused = false;
      draw();
    });
    ctl.addListener('playback_update', e => p === cur && heard(e.data));
    // Spotify marks its frame lazy, and since we cover it the browser can put off loading a song for many seconds.
    p.el.querySelector('iframe').loading = 'eager';
    if (p.id !== first) ctl.loadUri(uri(p.id));
  });
}

// Now and then Spotify's player stays loading for ever. A new one works.
function renew(p) {
  try { p.ctl?.destroy(); } catch {}   // it may not have got as far as having anything to remove
  p.el.replaceChildren(document.createElement('div'));
  Object.assign(p, { ctl: null, made: null, ready: false });
  create(p);
}

function preload() {
  const s = song(1);
  if (!s) return;
  if (!whole) load(players.find(p => p !== cur), s);
  new Image().src = s.cover;
}

function useWhole() {
  whole = wholeSongs({
    ready(on) {
      cur.ready = on;
      if (on && state === 'loading' && !$('play').hidden) cur.ctl.play();
    },
    heard,
    fail(kind) {
      if (kind !== 'browser') return trouble(kind);
      cur.ctl = whole = null;   // this browser cannot play protected music
      useEmbed();
      $('note').textContent = 'Aquest navegador només pot posar fragments. Proveu amb Chrome, Edge o Safari.';
    }
  });
  cur.ctl = { ...whole, play: () => whole.play(game.order.slice(game.at, game.at + 50), startOf(song())) };
}

function useEmbed() {
  window.onSpotifyIframeApiReady = ready => { api = ready; create(cur); };
  const script = document.createElement('script');
  script.src = 'https://open.spotify.com/embed/iframe-api/v1';
  document.body.append(script);
}

// ---- Playing
const TROUBLES = {
  offline: ['No hi ha connexió', 'Comproveu el wifi o les dades mòbils. La partida continuarà on era.', 'retry'],
  song: ['Aquesta cançó no sona', 'Spotify no la pot reproduir ara mateix. La podeu saltar i continuar jugant.', 'skip', 'retry'],
  premium: ['Cal un compte Premium', 'Aquest compte de Spotify no pot reproduir cançons senceres aquí.', 'other', 'previews'],
  expired: ['Torneu a entrar a Spotify', 'La sessió ha caducat. La partida continuarà on era.', 'enter', 'previews']
};
function trouble(kind) {
  clearTimeout(waiting);
  cur.ctl?.pause();
  const [what, why, first, second] = TROUBLES[kind];
  $('what').textContent = what;
  $('why').textContent = why;
  for (const b of all('#trouble > button')) {
    b.hidden = b.id !== first && b.id !== second;
    b.className = b.id === first ? 'main' : 'quiet';
  }
  all('#trouble .top')[0].hidden = first === 'other' || first === 'enter';
  show('trouble');
}

function expectSound(otherwise) {
  clearTimeout(waiting);
  const giveUp = () => !navigator.onLine || !cur.ready ? trouble('offline') : otherwise();
  waiting = setTimeout(() => {   // one more try before saying anything
    const slow = !cur.ready;
    if (!slow) cur.ctl.play(); else if (!whole) renew(cur);
    waiting = setTimeout(giveUp, slow ? 9000 : 3000);
  }, 5000);
}

// Shows the current song's card and starts it.
function play() {
  const s = song(), [a, b] = inks(game.at + 1);
  extend(game);
  save();
  if (!navigator.onLine) return trouble('offline');
  state = 'loading';
  silent = paused = true;
  placed = 0;
  rewinding = false;
  $('card').classList.add('still');   // no turning animation here: it would show the next answer
  flip(false);
  $('cardTile').innerHTML = tile(game.at + 1);
  $('corners').innerHTML = [0, 90, 180, 270].map(r => `<g class="corner" transform="rotate(${r} 50 50)"><path d="M0 0H13A13 13 0 0 1 0 13z" fill="${a === '#F3F5F2' ? '#173F3A' : a}"></path><path d="M0 0H8A8 8 0 0 1 0 8z" fill="${b}"></path></g>`).join('');
  $('year').textContent = s.year;
  $('title').textContent = s.title;
  $('title').classList.toggle('long', s.title.length > 24);
  $('artist').textContent = s.artist;
  $('cover').src = s.cover;
  $('seek').value = 0;
  $('now').textContent = '0:00';
  $('total').textContent = '–:––';
  show('play');
  draw();
  if (!calm) document.querySelector('.stage').animate([{ transform: 'rotate(-90deg) scale(.3)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 520, easing: 'cubic-bezier(.3, 1.4, .5, 1)' });
  whole?.touch();
  const holder = players.find(p => p.id === s.id) ?? cur;
  if (holder !== cur) cur.ctl?.pause();
  cur = holder;
  load(cur, s);
  if (cur.ready) cur.ctl.play();
  expectSound(() => { state = 'tap'; draw(); });
}

function heard({ position, duration, isPaused, isBuffering }) {
  if (!cur.ready || $('play').hidden) return;
  // Without signing in Spotify only sends its own short preview, which is then the whole stretch.
  const start = startOf(song()) * 1000, short = game.clip && duration >= start + CLIP;
  from = short ? start : 0;
  length = short ? CLIP : duration;
  if (silent) {
    if (isPaused) return;
    if (position < from - 1500 && placed++ < 3) return cur.ctl.seek(from / 1000);
    if (isBuffering || !position) return;
    clearTimeout(waiting);
    state = 'on';
    silent = false;
    localStorage.setItem(HEARD, JSON.stringify({ ...heardBefore(), [song().id]: today() }));
    preload();
  }
  const over = position >= from + length;
  if (rewinding && over) return;
  rewinding = false;
  if (short && over && !isPaused) cur.ctl.pause();
  paused = isPaused || position > from + length - 500;   // at the end the embedded player stops without saying so
  if (!dragging) {
    $('seek').max = length;
    $('seek').value = position - from;
    $('now').textContent = clock(Math.min(length, Math.max(0, position - from)));
  }
  $('total').textContent = clock(length);
  draw();
}

// ---- Choosing what to play
const form = $('choice'), decades = [...form.querySelectorAll('[name=decade]')], languages = [...form.querySelectorAll('[name=language]')];
const values = boxes => boxes.filter(b => b.checked).map(b => b.value);
const choice = () => ({ decades: values(decades).map(Number), languages: values(languages), clip: form.clip.checked });
decades.forEach((box, k) => { box.nextElementSibling.innerHTML = tile(k + 1); });
[...all('.picks > *, .tongues > *')].forEach((el, k) => el.style.setProperty('--k', k));

let counting;
function count(to) {
  const box = $('many'), first = Number(box.textContent), start = performance.now();
  cancelAnimationFrame(counting);
  const step = now => {
    const t = calm ? 1 : Math.min(1, Math.max(0, now - start) / 400);
    box.textContent = Math.round(first + (to - first) * (1 - (1 - t) ** 3));
    if (t < 1) counting = requestAnimationFrame(step);
  };
  step(start);
}

function describe() {
  const chosen = pool(songs, choice());
  $('begin').disabled = !chosen.length;
  const years = chosen.map(s => s.year);
  count(chosen.length);
  $('span').textContent = chosen.length ? `del ${Math.min(...years)} al ${Math.max(...years)}` : 'Trieu una dècada i un idioma';
  const said = `${chosen.length} cançons`;
  if ($('said').textContent !== said) $('said').textContent = said;
  $('every').textContent = decades.every(b => b.checked) ? 'Cap' : 'Totes';
  return chosen.length;
}

// Shuffles a new game with the current choice and gets its first song ready.
function deal() {
  if (!describe()) return;
  game = newGame(songs, choice(), heardBefore());
  load(cur, song());
}

let settling;
form.addEventListener('change', e => {
  const box = e.target;
  if (box !== form) {
    navigator.vibrate?.(12);
    form.classList.remove('wave');
    if (box.name !== 'clip') bump(box.parentElement);
    if (box.checked && box.name !== 'clip') burst(box.parentElement);
  }
  localStorage.setItem(CHOICE, JSON.stringify(choice()));
  describe();
  clearTimeout(settling);
  settling = setTimeout(deal, 400);   // several taps in a row load one song, not one each
});
form.addEventListener('submit', e => {
  e.preventDefault();
  clearTimeout(settling);
  deal();
  play();
});

let saved;
function home() {
  saved = restore(localStorage.getItem(SAVE), songs);
  $('goOn').hidden = !saved;
  $('juga').className = saved ? 'second' : 'main';
  if (saved) {
    game = saved;
    load(cur, song());
  } else deal();
  const wrong = marked(songs, errors()).length;
  $('marked').hidden = !wrong;
  $('marked').textContent = wrong === 1 ? '1 cançó per revisar' : `${wrong} cançons per revisar`;
  show('home');
}

const actions = {
  goOn: play,
  choose() {
    show('choose');
    deal();
  },
  home() {
    clearTimeout(settling);
    home();
  },
  every() {
    const on = !decades.every(b => b.checked);
    navigator.vibrate?.(12);
    form.classList.add('wave');   // the tiles turn one after the other
    bump($('every'));
    for (const b of decades) b.checked = on;
    form.dispatchEvent(new Event('change'));
  },
  flip() {
    $('card').classList.remove('still');
    const open = !$('card').classList.contains('open');
    flip(open);
    draw();
    if (open) {
      navigator.vibrate?.(20);
      setTimeout(burst, 250, $('card'), 26);   // once the answer has come round
    }
  },
  connect() {
    if (CLIENT_ID) signIn(); else $('note').textContent = 'Encara falta el Client ID de Spotify a spotify.js.';
  },
  account: () => $('sheet').showModal(),
  stay: () => document.querySelector('dialog[open]')?.close(),
  flag() {
    if (errors()[song().id]) mark(song().id); else $('wrong').showModal();
  },
  why(button) {
    mark(song().id, button.textContent);
    navigator.vibrate?.(12);
    actions.stay();
  },
  review() {
    $('share').textContent = 'Comparteix la llista';
    $('list').replaceChildren(...marked(songs, errors()).map(s => {
      const item = document.createElement('li'), title = document.createElement('b');
      title.textContent = s.title;
      item.append(title, `${s.artist}, ${s.year}. ${s.why}`);
      return item;
    }));
    $('review').showModal();
  },
  async share() {
    const text = asText(marked(songs, errors()));
    try {
      if (navigator.share) return await navigator.share({ text });
    } catch (e) { if (e.name === 'AbortError') return; }   // closed without choosing where to send it
    try {
      await navigator.clipboard.writeText(text);
      $('share').textContent = 'Llista copiada';
    } catch { $('share').textContent = "No s'ha pogut compartir"; }
  },
  forget() {
    localStorage.removeItem(ERRORS);
    actions.stay();
    home();
  },
  disconnect() {
    localStorage.removeItem(NAME);
    signOut();
    location.reload();
  },
  listen() {
    whole?.touch();
    state = 'loading';
    draw();
    cur.ctl?.play();
    expectSound(() => trouble('song'));
  },
  toggle() {
    if (!paused || Number($('seek').value) < length - 1600) return cur.ctl.togglePlay();
    rewinding = true;
    cur.ctl.seek(from / 1000);
    cur.ctl.resume();
  },
  next() {
    game.at++;
    play();
  },
  finish() {
    clearTimeout(waiting);
    cur.ctl?.pause();
    localStorage.removeItem(SAVE);
    show('end');
    $('heard').textContent = game.at ? `${game.at + 1} cançons` : '1 cançó';
  },
  retry() {
    if (!navigator.onLine) return;
    if (api || whole) play(); else location.reload();   // the game is saved
  }
};
document.addEventListener('click', e => {
  const button = e.target.closest('[data-do]');
  actions[button?.dataset.do]?.(button);
});
addEventListener('online', () => { if (!$('trouble').hidden && $('retry').className === 'main') actions.retry(); });
$('seek').addEventListener('input', () => { dragging = true; $('now').textContent = clock($('seek').value); });
$('seek').addEventListener('change', () => { dragging = false; cur.ctl.seek(Math.round((from + Number($('seek').value)) / 1000)); });

for (const d of all('dialog')) d.addEventListener('click', e => { if (e.target === d) d.close(); });   // a tap outside it

// ---- Start
// The first page waits a moment for its fonts, or it would change size when they arrive.
const fonts = Promise.race([Promise.all(['64px Federo', '500 18px "Alegreya Sans"', '700 18px "Alegreya Sans"'].map(f => document.fonts.load(f))).catch(() => {}),
  new Promise(done => setTimeout(done, 1200))]);
songs = await (await fetch('songs.json')).json();
try {
  const last = JSON.parse(localStorage.getItem(CHOICE));
  for (const box of decades) box.checked = last.decades.includes(Number(box.value));
  for (const box of languages) box.checked = last.languages.includes(box.value);
  form.clip.checked = last.clip;
} catch { form.reset(); }   // nothing chosen before
const entered = await finishSignIn();
if (entered === false) $('note').textContent = "No s'ha pogut connectar amb Spotify. Torneu-ho a provar.";
$('connect').hidden = signedIn();
$('connected').hidden = !signedIn();
const named = name => { for (const el of all('[data-account]')) el.textContent = name; };
if (signedIn()) {
  if (!entered && localStorage.getItem(NAME)) named(localStorage.getItem(NAME));
  account().then(name => {
    if (!name) return;
    named(name);
    localStorage.setItem(NAME, name);
  }, () => {});
}
if (signedIn()) useWhole(); else useEmbed();
await fonts;
home();
