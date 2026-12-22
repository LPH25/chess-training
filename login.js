// "Log in with Lichess": OAuth with PKCE, as described at https://lichess.org/api#tag/OAuth
// The password is typed on lichess.org only. The token can read puzzle activity and stays in this browser.
const LICHESS = 'https://lichess.org';
const CLIENT = 'chess-training-page';
const SCOPE = 'puzzle:read';
const ACCOUNT = 'chess-training-lichess';
const PENDING = 'chess-training-login'; // localStorage, because Lichess may send you back in a new tab
const MAX_WAIT = 15 * 60 * 1000;

const base64url = bytes => btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
const random = () => base64url(crypto.getRandomValues(new Uint8Array(32)));
const here = () => location.origin + location.pathname;
const read = key => { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } };

export function readAccount() {
  const a = read(ACCOUNT);
  return typeof a?.token === 'string' && typeof a.username === 'string' ? a : null;
}
export function forgetAccount() {
  try { localStorage.removeItem(ACCOUNT); } catch { /* nothing stored */ }
}

export async function startLogin() {
  const verifier = random();
  const state = random();
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
  localStorage.setItem(PENDING, JSON.stringify({ verifier, state, at: Date.now() }));
  location.assign(`${LICHESS}/oauth?${new URLSearchParams({
    response_type: 'code', client_id: CLIENT, redirect_uri: here(), scope: SCOPE, state,
    code_challenge_method: 'S256', code_challenge: base64url(new Uint8Array(hash)),
  })}`);
}

/** Call once when the page opens. Returns { account }, { error }, or {} if this was not a login. */
export async function finishLogin() {
  const query = new URLSearchParams(location.search);
  if (!query.has('state') || !(query.has('code') || query.has('error'))) return {};
  history.replaceState(null, '', here()); // the code must not stay in the address
  const pending = read(PENDING);
  try { localStorage.removeItem(PENDING); } catch { /* nothing stored */ }
  if (!pending || pending.state !== query.get('state') || Date.now() - pending.at > MAX_WAIT) return { error: 'That login was not finished in time, or started somewhere else. Please log in again.' };
  if (query.has('error')) return { error: 'The Lichess login was cancelled. You can train without it.' };
  try {
    const answer = await fetch(`${LICHESS}/api/token`, {
      method: 'POST',
      body: new URLSearchParams({ grant_type: 'authorization_code', code: query.get('code'), code_verifier: pending.verifier, redirect_uri: here(), client_id: CLIENT }),
    });
    if (!answer.ok) throw new Error();
    const { access_token: token } = await answer.json();
    const me = await fetch(`${LICHESS}/api/account`, { headers: { authorization: `Bearer ${token}` } });
    if (!me.ok) throw new Error();
    const account = { username: (await me.json()).username, token };
    localStorage.setItem(ACCOUNT, JSON.stringify(account));
    return { account };
  } catch {
    return { error: 'Lichess could not finish the login. Please try again.' };
  }
}

/** Ends the permission at Lichess. True if it worked. */
export async function cancelToken(token) {
  try {
    const r = await fetch(`${LICHESS}/api/token`, { method: 'DELETE', headers: { authorization: `Bearer ${token}` } });
    return r.ok || r.status === 401;
  } catch { return false; }
}
