// Signing in to Spotify and playing whole songs in this page. Needs a Premium account.
// Without it the app falls back to Spotify's embedded player, which only sends short previews.
export const CLIENT_ID = 'a9e1116ce400407ba65265102b3978ae';   // from developer.spotify.com/dashboard; it is public, unlike the client secret, which must never be here

const KEY = 'spotify', PENDING = 'spotify-login';
const SCOPES = 'streaming user-read-email user-read-private user-modify-playback-state';
const here = () => new URL('.', location.href).href;   // has to be one of the app's redirect URIs, to the letter
const read = key => { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } };
const base64 = bytes => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const challenge = async verifier => base64(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))));

export const signedIn = () => !!read(KEY)?.refresh;
export const signOut = () => localStorage.removeItem(KEY);

// Always stops at Spotify's own page, or it would quietly take the account this browser used last.
export async function signIn() {
  const random = () => base64(crypto.getRandomValues(new Uint8Array(48)));
  const verifier = random(), state = random();
  localStorage.setItem(PENDING, JSON.stringify({ verifier, state }));
  location.assign('https://accounts.spotify.com/authorize?' + new URLSearchParams({
    client_id: CLIENT_ID, response_type: 'code', redirect_uri: here(), scope: SCOPES, state,
    code_challenge_method: 'S256', code_challenge: await challenge(verifier), show_dialog: true
  }));
}

// Back from Spotify's login page: true when signed in, false when that failed, undefined when this is a normal visit.
export async function finishSignIn() {
  const back = new URLSearchParams(location.search), pending = read(PENDING);
  if (!back.has('code') && !back.has('error')) return;
  history.replaceState(null, '', here());
  localStorage.removeItem(PENDING);
  if (!back.has('code') || !pending || back.get('state') !== pending.state) return false;
  return ask({ grant_type: 'authorization_code', code: back.get('code'), redirect_uri: here(), code_verifier: pending.verifier }).then(() => true, () => false);
}

async function ask(body) {
  const answer = await fetch('https://accounts.spotify.com/api/token', { method: 'POST', body: new URLSearchParams({ client_id: CLIENT_ID, ...body }) });
  if (answer.status === 400 || answer.status === 401) signOut();   // refused, as opposed to a bad connection
  if (!answer.ok) throw new Error('Spotify login: ' + answer.status);
  const t = await answer.json();
  localStorage.setItem(KEY, JSON.stringify({ access: t.access_token, refresh: t.refresh_token ?? read(KEY)?.refresh, until: Date.now() + t.expires_in * 1000 }));
  return t.access_token;
}

let renewing;
function token() {
  const t = read(KEY);
  if (!t) return Promise.reject(new Error('signed out'));
  if (Date.now() < t.until - 60000) return Promise.resolve(t.access);
  return renewing ??= ask({ grant_type: 'refresh_token', refresh_token: t.refresh }).finally(() => { renewing = null; });
}

// The name of the connected account, or nothing when Spotify does not say. False when the account is not on the app's
// list in the dashboard: Spotify lets it sign in all the same, but then refuses everything.
export async function account() {
  const answer = await fetch('https://api.spotify.com/v1/me', { headers: { Authorization: 'Bearer ' + await token() } });
  if (answer.status === 403) return false;
  const me = answer.ok ? await answer.json() : {};
  return me.display_name || me.id;
}

// The player for whole songs. `heard` gets the same reports as from the embedded player.
export function wholeSongs({ ready, heard, fail }) {
  let sdk, device, last, wanted, stale;
  const quietly = promise => promise?.catch(() => {});
  const isTrack = (track, id) => !!track && (track.id === id || track.linked_from?.id === id);
  const put = async (path, body) => fetch(`https://api.spotify.com/v1/me/player/${path}device_id=${device}`, {
    method: 'PUT', headers: { Authorization: 'Bearer ' + await token() }, body: body && JSON.stringify(body)
  });

  function report(now) {
    if (!now) return;
    last = now;
    const track = now.track_window.current_track;
    if (!track || (track.id === stale && !isTrack(track, wanted))) return;   // still about the song before
    // The next song waits behind this one, so stop just before the end or it would start by itself.
    if (!now.paused && now.duration && now.duration - now.position < 1500) quietly(sdk.pause());
    heard({ position: now.position, duration: now.duration, isPaused: now.paused, isBuffering: now.loading });
  }

  window.onSpotifyWebPlaybackSDKReady = () => {
    sdk = new Spotify.Player({ name: "Endevina l'any", volume: 1, getOAuthToken: give => token().then(give, () => signedIn() || fail('expired')) });
    sdk.addListener('ready', async e => {
      device = e.device_id;
      await quietly(put('shuffle?state=false&'));   // or the next song would not be the one on the next card
      ready(true);
    });
    sdk.addListener('not_ready', () => ready(false));
    sdk.addListener('player_state_changed', report);
    sdk.addListener('initialization_error', () => fail('browser'));
    sdk.addListener('authentication_error', () => fail('expired'));
    sdk.addListener('account_error', () => fail('premium'));
    sdk.connect();
    setInterval(() => last && quietly(sdk.getCurrentState().then(report)), 500);
  };
  const script = document.createElement('script');
  script.src = 'https://sdk.scdn.co/spotify-player.js';
  document.body.append(script);

  return {
    // Browsers only allow sound that starts from a tap, so this has to be called from one.
    touch: () => quietly(sdk?.activateElement()),
    // Plays the first of `ids`; the rest wait behind it, already loading.
    async play(ids, seconds) {
      const track = last?.track_window.current_track, again = wanted === ids[0] && isTrack(track, wanted);
      wanted = ids[0];
      if (again) {
        if (last.duration - last.position < 2000) await quietly(sdk.seek(seconds * 1000));   // it had finished
        return quietly(sdk.resume());
      }
      stale = track?.id;
      if (isTrack(last?.track_window.next_tracks[0], wanted)) {
        await quietly(sdk.nextTrack());
        return quietly(sdk.resume());
      }
      const start = () => put('play?', { uris: ids.map(id => 'spotify:track:' + id), position_ms: seconds * 1000 });
      const answer = await quietly(start());
      if (answer?.status === 404) setTimeout(() => wanted === ids[0] && quietly(start()), 800);   // a new player can take a moment to be known
    },
    pause: () => quietly(sdk?.pause()),
    resume: () => quietly(sdk.resume()),
    togglePlay: () => quietly(sdk.togglePlay()),
    seek: seconds => quietly(sdk.seek(seconds * 1000))
  };
}
