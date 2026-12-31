import { asTable, asText, byYear, decade, extend, marked, newGame, pool, record, remembered, restore, search } from './game.js';
import { account, CLIENT_ID, finishSignIn, signedIn, signIn, signOut, wholeSongs } from './spotify.js';

const $ = id => document.getElementById(id);
const all = selector => document.querySelectorAll(selector);
const SAVE = 'partida', CHOICE = 'tria', HEARD = 'sentides', NAME = 'compte', ERRORS = 'errors', PAST = 'historial';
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
const inks = k => INKS[(k * 3 + Math.floor(k / SHAPES.length)) % INKS.length];
const turned = (d, attrs) => [0, 1, 2, 3].map(n => `<g transform="rotate(${n * 90} 50 50)"><path d="${d}" style="--n:${n}" ${attrs(n)}></path></g>`).join('');
const solid = (d, ink, name) => turned(d, () => `class="${name}" fill="${ink}" stroke="${ink}" stroke-width=".3"`);
function tile(k) {
  const [d1, d2, move1, move2] = SHAPES[(k * 5 + Math.floor(k / SHAPES.length)) % SHAPES.length], [a, b, ground] = inks(k);
  return `<path d="M0 0h100v100H0z" fill="${ground}"></path>${solid(d1, a, 'petal ' + move1)}${solid(d2, b, move2)}<circle cx="50" cy="50" r="7" fill="${ground}"></circle>`;
}

// A tile for each decade, in the style of its time: ground, centre and its radius, then shapes with their colour and movement.
// Only for what is already known: on a covered card they would give the decade away.
const DECADES = [
  // 1950: atomic starburst
  ['#C9D9DF', '#D9A441', 9, ['M50 50L45.5 27L50 8L54.5 27z', '#173F3A', 'spin'], ['M50 50L66.5 26.5L85 15L73.5 33.5z', '#7A2435', 'spin'], ['M43.5 8a6.5 6.5 0 1 0 13 0a6.5 6.5 0 1 0 -13 0z', '#D9A441', 'dot'], ['M79 14a7 7 0 1 0 14 0a7 7 0 1 0 -14 0z', '#173F3A', 'dot']],
  // 1960: flower power
  ['#D9A441', '#D9705A', 13, ['M50 44A10 20.5 0 0 1 50 3A10 20.5 0 0 1 50 44z', '#F3F5F2', 'sway'], ['M55 45A20.5 10 -45 0 1 84 16A20.5 10 -45 0 1 55 45z', '#F3F5F2', 'sway'], ['M86 0A14 14 0 0 0 100 14V0z', '#D9705A', 'corner']],
  // 1970: wallpaper rainbows
  ['#5B3221', '#D9A441', 6, ['M50 0A50 50 0 0 0 100 50V0z', '#C8602B', 'corner'], ['M60 0A40 40 0 0 0 100 40V0z', '#D9A441', 'corner'], ['M70 0A30 30 0 0 0 100 30V0z', '#F3E6CC', 'corner'], ['M80 0A20 20 0 0 0 100 20V0z', '#C8602B', 'corner'], ['M90 0A10 10 0 0 0 100 10V0z', '#5B3221', 'corner']],
  // 1980: Memphis
  ['#1F2A3C', '#E08A9B', 10, ['M100 0V33L67 0z', '#3FA79F', 'corner'], ['M24 20L33 8L41.5 20L50 8L58.5 20L67 8L76 20V28L67 16L58.5 28L50 16L41.5 28L33 16L24 28z', '#E08A9B', 'edge'], ['M69 31a6 6 0 1 0 12 0a6 6 0 1 0 -12 0z', '#D9A441', 'dot']],
  // 1990: the paper cup, a teal brush stroke with a purple scribble
  ['#F3F5F2', '#6E4F96', 9, ['M50 50C36 26 52 0 100 0C80 10 82 34 50 50z', '#2FA3A0', 'sway'], ['M54 5L60 15L68 4L72 16L82 6L83 19L95 12L93 17L79 26L78 14L69 24L65 12L58 23L50 8z', '#6E4F96', 'edge']],
  // 2000: chrome bubbles and sparkles
  ['#4E7FA8', '#F3F5F2', 5, ['M50 0A50 50 0 0 1 100 50V0z', '#A9B8C6', 'corner'], ['M58 27a15 15 0 1 0 30 0a15 15 0 1 0 -30 0z', '#D6E3EA', 'dot'], ['M63 22a5.5 5.5 0 1 0 11 0a5.5 5.5 0 1 0 -11 0z', '#F3F5F2', 'dot'], ['M50 2Q52.5 40 62 50H38Q47.5 40 50 2z', '#F3F5F2', 'swell']],
  // 2010: flat chevrons
  ['#9CCBB8', '#F3F5F2', 0, ['M2 0L50 48L98 0H84L50 34L16 0z', '#F3F5F2', 'edge'], ['M26 0L50 24L74 0H60L50 10L40 0z', '#D9705A', 'edge']],
  // 2020: the bars of a playing song
  ['#3A2E5C', '#E08A9B', 9, ['M24 0V9a4 4 0 0 0 8 0V0zM46 0V30a4 4 0 0 0 8 0V0zM68 0V7a4 4 0 0 0 8 0V0z', '#E08A9B', 'edge'], ['M35 0V20a4 4 0 0 0 8 0V0zM57 0V17a4 4 0 0 0 8 0V0z', '#F0C27B', 'edge'], ['M84 0A16 16 0 0 0 100 16V0z', '#7B62B8', 'corner']]
];
function decadeTile(year) {
  const [ground, centre, r, ...shapes] = DECADES[(decade(year) - 1950) / 10];
  return `<path d="M0 0h100v100H0z" fill="${ground}"></path>${shapes.map(([d, ink, move]) => solid(d, ink, move)).join('')}<circle cx="50" cy="50" r="${r}" fill="${centre}"></circle>`;
}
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
let paused = true, dragging = false, waiting, giveUp;
let from = 0, length = 0;   // the stretch of the song being played, in ms
let placed, rewinding;      // short mode: times sent to its start; going back to it
let replay;                 // the song played again from a timeline, with its row
let shown = [];             // the songs of the game on the timeline page, in the order they were played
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
  if (id !== 'end') hush();
  for (const s of all('.screen')) s.hidden = s.id !== id;
  for (const c of all('[data-count]')) c.textContent = game.at + 1;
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

function past() {
  try { return JSON.parse(localStorage.getItem(PAST)) ?? []; } catch { return []; }
}
const keep = count => localStorage.setItem(PAST, JSON.stringify(record(past(), game, count)));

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
  if (!replay) return;
  const { row } = replay;
  row.parentElement.className = loading ? 'on loading' : 'on';
  row.nextElementSibling.hidden = false;
  row.setAttribute('aria-pressed', !paused);
  row.querySelector('path').setAttribute('d', paused && !loading ? PLAY : PAUSE);
  row.parentElement.style.setProperty('--done', silent ? 0 : $('seek').value / length);
}

// ---- Players: one plays the current song while the other gets the next one ready.
const players = [...all('.player')].map(el => ({ el, id: null, ready: false, ctl: null }));
let cur = players[0], api, whole;   // whole: the signed-in player, which then does all the playing
const uri = id => 'spotify:track:' + id;
const clipped = () => replay || game.clip;   // timelines only play fragments
const startOf = s => clipped() ? Math.round(s.seconds * .3) : 0;   // in seconds; past the intro, towards the chorus
const listening = () => replay || !$('play').hidden;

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
      if (state !== 'loading' || !listening()) return preload();
      ctl.play();
      expectSound();
    });
    ctl.addListener('playback_started', () => {
      if (p !== cur || !p.ready || state !== 'loading' || !listening()) return;
      state = 'on';   // positions only come once a second, so do not wait for one to say it plays
      paused = false;
      draw();
      expectSound();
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
      if (on && state === 'loading' && listening()) cur.ctl.play();
    },
    heard,
    fail(kind) {
      if (kind !== 'browser') return trouble(kind);
      cur.ctl = whole = null;   // this browser cannot play protected music
      useEmbed();
      $('note').textContent = 'Aquest navegador només pot posar fragments. Proveu amb Chrome, Edge o Safari.';
    }
  });
  cur.ctl = { ...whole, play: () => whole.play(replay ? [replay.id] : game.order.slice(game.at, game.at + 50), startOf(replay ?? song())) };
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
  if (replay) return hush('Aquesta cançó no sona ara mateix. Toqueu-la per tornar-ho a provar.');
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

// Counts again from each step the player gets through, since a slow connection is no reason to give up.
function expectSound(otherwise) {
  clearTimeout(waiting);
  if (otherwise) giveUp = () => !navigator.onLine || !cur.ready ? trouble('offline') : otherwise();
  waiting = setTimeout(() => {   // one more try before saying anything
    const slow = !cur.ready;
    if (!slow) cur.ctl.play(); else if (!whole) api ? renew(cur) : useEmbed();   // or Spotify's script itself never came
    waiting = setTimeout(giveUp, slow ? 9000 : 3000);
  }, 5000);
}

// Shows the current song's card and starts it.
function play() {
  const s = song();
  extend(game, songs);
  game.start ??= Date.now();
  save();
  if (game.at) keep(game.at);   // without the current song, which may still be covered
  if (!navigator.onLine) return trouble('offline');
  $('card').classList.add('still');   // no turning animation here: it would show the next answer
  flip(false);
  $('cardTile').innerHTML = tile(game.at + 1);
  $('border').innerHTML = `<svg viewBox="0 0 100 100">${decadeTile(s.year)}</svg>`.repeat(7);
  $('year').textContent = s.year;
  $('title').textContent = s.title;
  $('title').classList.toggle('long', s.title.length > 24);
  $('artist').textContent = s.artist;
  $('cover').src = s.cover;
  $('seek').value = 0;
  $('now').textContent = '0:00';
  $('total').textContent = '–:––';
  show('play');
  if (!calm) document.querySelector('.stage').animate([{ transform: 'rotate(-90deg) scale(.3)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 520, easing: 'cubic-bezier(.3, 1.4, .5, 1)' });
  start(s, () => { state = 'tap'; draw(); });
}

function start(s, otherwise) {
  state = 'loading';
  silent = paused = true;
  placed = 0;
  rewinding = false;
  draw();
  whole?.touch();
  const holder = players.find(p => p.id === s.id) ?? cur;
  if (holder !== cur) cur.ctl?.pause();
  cur = holder;
  load(cur, s);
  if (cur.ready) cur.ctl.play();
  expectSound(otherwise);
}

function heard({ position, duration, isPaused, isBuffering }) {
  if (!cur.ready || !listening()) return;
  // Without signing in Spotify only sends its own short preview, which is then the whole stretch.
  const start = startOf(replay ?? song()) * 1000, short = clipped() && duration >= start + CLIP;
  from = short ? start : 0;
  length = short ? CLIP : duration;
  if (silent) {
    if (isPaused) return;
    if ((position < from - 1500 || short && position > from + length - 500) && placed++ < 3) return cur.ctl.seek(from / 1000);
    if (isBuffering || !position) return;
    clearTimeout(waiting);
    state = 'on';
    silent = false;
    localStorage.setItem(HEARD, JSON.stringify({ ...heardBefore(), [(replay ?? song()).id]: today() }));
    if (!replay) preload();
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

// ---- Timelines: the songs of a game by year, which can be played again
const amount = list => list.length === 1 ? '1 cançó' : `${list.length} cançons`;
const stretch = list => list[0].year === list.at(-1).year ? `del ${list[0].year}` : `del ${list[0].year} al ${list.at(-1).year}`;
const decadesOf = list => [...new Set(list.map(s => decade(s.year)))];
function element(html, texts) {
  const box = document.createElement('div');
  box.innerHTML = html;
  for (const [selector, text] of Object.entries(texts)) box.querySelector(selector).textContent = text;
  return box.firstElementChild;
}

// These songs, already by year, in a section for each decade.
const sections = list => decadesOf(list).map((d, k) => {
  const label = decades.find(b => Number(b.value) === d).parentElement.textContent.trim();
  const part = element(`<section style="--k:${k}"${label.length > 4 ? ' class="long"' : ''}><h2><svg viewBox="0 0 100 100" aria-hidden="true">${decadeTile(d)}</svg><span></span></h2><div></div></section>`, { span: label });
  part.lastElementChild.append(...list.filter(s => decade(s.year) === d).map(s => element(`<div><button data-do="again" data-id="${s.id}" aria-pressed="false">
    <span class="thumb"><img src="${s.cover}" alt="" width="64" height="64" loading="lazy"><svg viewBox="-9 -9 48 48" aria-hidden="true"><path d="${PLAY}"></path></svg></span>
    <span><b></b><strong></strong><small></small></span></button>
    <a href="https://open.spotify.com/track/${s.id}" target="_blank" rel="noopener" aria-label="Obre a Spotify" hidden><svg class="spotify" aria-hidden="true"><use href="#spotify"></use></svg><svg viewBox="0 0 12 12" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 10l8-8M4 2h6v6"></path></svg></a></div>`, { b: s.year, strong: s.title, small: s.artist })));
  return part;
});

function timeline(title, ids, back) {
  const list = byYear(songs, ids);
  shown = ids;
  $('copy').hidden = location.hostname !== '127.0.0.1';   // only for development, to check how songs are drawn
  $('copy').textContent = "Copia les cançons en l'ordre que han sonat";
  $('endTitle').textContent = title;
  $('heard').textContent = `${amount(list)}, ${stretch(list)}. Toqueu una cançó per sentir-ne un fragment.`;
  $('back').dataset.do = back;
  $('years').replaceChildren(...sections(list));
  show('end');
  $('years').scrollTop = 0;
}

// Stops the song being played again.
function hush(why = '') {
  for (const p of all('.silence')) p.textContent = why;
  if (!replay) return;
  clearTimeout(waiting);
  cur.ctl?.pause();
  replay.row.parentElement.className = '';
  replay.row.nextElementSibling.hidden = true;
  replay.row.setAttribute('aria-pressed', false);
  replay.row.querySelector('path').setAttribute('d', PLAY);
  replay = null;
}

// ---- Choosing what to play
const form = $('choice'), decades = [...form.querySelectorAll('[name=decade]')], languages = [...form.querySelectorAll('[name=language]')];
const values = boxes => boxes.filter(b => b.checked).map(b => b.value);
const choice = () => ({ decades: values(decades).map(Number), languages: values(languages), clip: form.clip.checked });
for (const box of decades) box.nextElementSibling.innerHTML = decadeTile(box.value);
[...form.querySelectorAll('.picks > *, .tongues > *')].forEach((el, k) => el.style.setProperty('--k', k));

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

// ---- All the songs
const filters = $('filters');
function sift() {
  const wanted = name => values([...filters.querySelectorAll(`[name=${name}]`)]);
  const by = { decades: wanted('decade').map(Number), languages: wanted('language'), artist: filters.artist.value };
  const list = byYear(songs, search(songs, by).map(s => s.id)), ids = new Set(list.map(s => s.id));
  for (const row of all('#catalogue [data-id]')) row.parentElement.hidden = !ids.has(row.dataset.id);
  for (const part of all('#catalogue section')) part.hidden = !part.querySelector(':scope > div > :not([hidden])');
  if (replay?.row.parentElement.hidden) hush();
  $('found').textContent = list.length ? `${amount(list)}, ${stretch(list)}` : 'Cap cançó amb aquests filtres';
  $('clear').hidden = !by.decades.length && !by.languages.length && !by.artist;
  $('catalogue').scrollTop = 0;
}
filters.addEventListener('input', sift);
filters.addEventListener('submit', e => {
  e.preventDefault();
  filters.artist.blur();   // puts the phone's keyboard away
});

let saved;
function home() {
  hush();   // before the player gets another song
  saved = restore(localStorage.getItem(SAVE), songs);
  $('goOn').hidden = !saved;
  $('juga').className = saved ? 'second' : 'main';
  if (saved) {
    game = saved;
    load(cur, song());
  } else deal();
  const wrong = marked(songs, errors()).length;
  const games = past(), heard = songs.filter(s => games.some(g => g.songs.includes(s.id)));
  $('played').hidden = !games.length && !wrong;
  $('playedCount').textContent = games.length === 1 ? '1 partida' : games.length ? `${games.length} partides` : `${wrong} per revisar`;
  $('songCount').textContent = amount(songs);
  // A mosaic with a place for each decade, filled in once a song of it has been heard.
  const found = decadesOf(heard);
  $('playedTiles').innerHTML = decades.map((b, k) => `<svg viewBox="0 0 100 100" style="--k:${k}">${found.includes(Number(b.value)) ? decadeTile(b.value) : ''}</svg>`).join('');
  show('home');
}

const dated = (when, weekday) => when.toLocaleDateString('ca', { weekday, day: 'numeric', month: 'long' });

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
  async recheck() {
    $('recheck').disabled = true;
    $('refusedWhy').textContent = 'Un moment…';
    const name = await account().catch(() => {});
    if (name || !signedIn()) return location.reload();   // the player for whole songs has to start again too
    $('refusedWhy').textContent = name === false ? "Encara no té accés. Demaneu-lo a qui porta l'app, o continueu amb fragments de les cançons."
      : "No s'ha pogut comprovar. Mireu la connexió i torneu-ho a provar.";
    $('recheck').disabled = false;
  },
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
  async copy() {
    try {
      await navigator.clipboard.writeText(asTable(songs, shown));
      $('copy').textContent = 'Llista copiada';
    } catch { $('copy').textContent = "No s'ha pogut copiar"; }
  },
  forget() {
    localStorage.removeItem(ERRORS);
    actions.stay();
    actions.past();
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
    const count = game.at + !silent;   // the current song counts once it has sounded
    if (!count) return home();
    keep(count);
    timeline("S'ha acabat la partida", game.order.slice(0, count), 'home');
  },
  again(row) {
    if (replay?.row === row) return state === 'on' && !silent ? actions.toggle() : undefined;
    hush();
    replay = { ...songs.find(s => s.id === row.dataset.id), row };
    start(replay, () => trouble('song'));
  },
  past() {
    const wrong = marked(songs, errors()).length;
    if (!past().length && !wrong) return home();
    $('marked').hidden = !wrong;
    $('marked').textContent = wrong === 1 ? '1 cançó per revisar' : `${wrong} cançons per revisar`;
    $('games').replaceChildren(...past().flatMap(g => {
      const list = byYear(songs, g.songs), when = new Date(g.start);
      return list.length ? element(`<button data-do="open" data-start="${g.start}"><b></b><span></span><i aria-hidden="true">${decadesOf(list).map(d => `<svg viewBox="0 0 100 100">${decadeTile(d)}</svg>`).join('')}</i></button>`,
        { b: dated(when, 'long'), span: `${when.toLocaleTimeString('ca', { hour: 'numeric', minute: '2-digit' })}, ${amount(list)} ${stretch(list)}` }) : [];
    }));
    show('past');
  },
  open(row) {
    const g = past().find(g => g.start === Number(row.dataset.start));
    timeline(dated(new Date(g.start)), g.songs, 'past');
  },
  browse() {
    if (!$('catalogue').firstChild) $('catalogue').append(...sections(byYear(songs, songs.map(s => s.id))));
    show('browse');
    sift();
  },
  clear() {
    filters.reset();
    sift();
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

for (const d of all('dialog:not(#refused)')) d.addEventListener('click', e => { if (e.target === d) d.close(); });   // a tap outside it
// No song would play until one of its buttons is chosen. Just after an update the browser may still have the page from before, without it.
$('refused')?.addEventListener('close', () => $('refused').showModal());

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
    if (name === false) return $('refused')?.showModal();
    if (!name) return;
    named(name);
    localStorage.setItem(NAME, name);
  }, () => {});
}
if (signedIn()) useWhole(); else useEmbed();
$('floor').innerHTML = Array.from({ length: 30 }, (_, k) => `<svg viewBox="0 0 100 100" style="--k:${k}">${tile(k + 1)}</svg>`).join('');
await fonts;
home();
