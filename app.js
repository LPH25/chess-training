import { weakThemes } from './plan.js';
import { newState, tick, setResult, submitCheck, moveOnAnyway, startNext, rollover, chooseWeak, autoWeak, fillGames, readBackup, view, dayOf, OUTCOMES, StaleError, InputError } from './engine.js';
import { createLichess } from './lichess.js';
import { startLogin, finishLogin, readAccount, forgetAccount, cancelToken } from './login.js';
import { loadProgress, saveProgress } from './store.js';

const main = document.getElementById('main');
const hero = document.getElementById('hero');
const toast = document.getElementById('toast');
const PAGES = { today: todayPage, plan: planPage, progress: progressPage, settings: settingsPage };

/* ---------- saving ---------- */
const now = () => new Date();
const lichess = createLichess();
let state = null; // what the screen shows; always the same as what is saved
let account = readAccount(); // null, or { username, token }
let data = { summary: { status: account ? 'loading' : 'none' }, puzzles: { status: account ? 'loading' : 'none' } };

const screen = () => view(state, now());
const plain = value => JSON.parse(JSON.stringify(value));

/** Changes the progress, saves it and shows it. `quiet` leaves the screen alone while you are typing. */
function change(fn, { quiet = false } = {}) {
  const next = plain(state);
  try {
    rollover(next, now());
    fn(next);
    useLichess(next);
  } catch (e) {
    if (e instanceof StaleError) { rollover(state, now()); render(); say('This session was already finished, so here is the current one.'); return false; }
    if (e instanceof InputError) { say(e.message); if (!quiet) render(); return false; }
    throw e;
  }
  state = next;
  say();
  if (!quiet) render();
  keep();
  return true;
}
function keep() {
  if (!saveProgress(state)) say('Not saved: this browser is blocking storage or is full. Copy a backup in Settings.');
}

/* ---------- Lichess ---------- */
/** Puts what Lichess knows into the progress: results of today's games, and your weak themes. */
function useLichess(s) {
  if (data.summary.status === 'ok') fillGames(s, data.summary.games, now());
  if (data.puzzles.status === 'ok') autoWeak(s, weakThemes(data.puzzles, s.stage).map(t => t.theme));
}
async function refresh() {
  if (!account) return;
  const { username, token } = account;
  const [summary, puzzles] = await Promise.all([lichess.summary(username, token), lichess.puzzles(token)]);
  if (account?.token !== token) return; // logged out meanwhile
  data = { summary, puzzles };
  const next = plain(state);
  rollover(next, now());
  useLichess(next);
  if (JSON.stringify(next) !== JSON.stringify(state)) { state = next; keep(); }
  if (typing()) redrawLater = true; else render();
}
const typing = () => /^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName) && document.activeElement.type !== 'checkbox';
let redrawLater = false;
addEventListener('focusout', () => setTimeout(() => { if (redrawLater && !typing()) { redrawLater = false; render(); } }, 300));

async function login() {
  try { await startLogin(); } catch { say('This browser could not start the login. Check that it allows storage for this site.'); }
}
async function leave() {
  const { token } = account;
  forgetAccount();
  account = null;
  data = { summary: { status: 'none' }, puzzles: { status: 'none' } };
  render();
  say(await cancelToken(token) ? 'Logged out.' : 'Logged out here. Lichess could not be reached, so also remove "Chess training" under your Lichess account security settings.');
}

/* ---------- building the screen ---------- */
/** Builds an element. Text always goes in as text, never as HTML. */
function h(tag, props, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props ?? {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k in el && k !== 'list') el[k] = v;
    else el.setAttribute(k, v);
  }
  el.append(...children.flat(3).filter(c => c != null && c !== false));
  return el;
}
function say(text, action) {
  toast.replaceChildren(...(text ? [h('span', null, text), h('button', { type: 'button', onclick: () => { say(); action?.run(); } }, action?.label ?? 'OK')] : []));
  toast.hidden = !text;
}
const dayDate = d => { const [y, m, n] = d.split('-').map(Number); return new Date(y, m - 1, n).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }); };
const plural = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`;
const out = l => h('a', { className: 'button plain', href: l.url, target: '_blank', rel: 'noopener' }, l.label);

function render() {
  const name = Object.hasOwn(PAGES, location.hash.slice(1)) ? location.hash.slice(1) : 'today';
  for (const a of document.querySelectorAll('nav a')) {
    if (a.hash === `#${name}`) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  }
  const focused = document.activeElement?.id;
  const page = PAGES[name](screen());
  hero.replaceChildren(...page.hero.flat(3).filter(Boolean));
  main.replaceChildren(...page.main.flat(3).filter(Boolean));
  if (focused) document.getElementById(focused)?.focus({ preventScroll: true });
}

const PIECES = {
  pawn: 'M50 14a15 15 0 0 0-9 27c-7 3-11 8-11 13h12c0 13-6 20-14 26h44c-8-6-14-13-14-26h12c0-5-4-10-11-13a15 15 0 0 0-9-27zM22 84h56v8H22z',
  queen: 'M50 10a6 6 0 0 0-3 11L38 46 25 26a6 6 0 1 0-6 1l10 41h42l10-41a6 6 0 1 0-6-1L62 46 53 21a6 6 0 0 0-3-11zM28 73h44l3 7H25zM22 84h56v8H22z',
};
function piece(name) {
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 100 100');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(NS, 'path');
  path.setAttribute('d', PIECES[name]);
  svg.append(path);
  return svg;
}
/** The five sessions of the week as one row of a chessboard. Your pawn stands on the current one. */
function rank(v) {
  return h('ol', { className: 'rank', 'aria-label': 'Sessions this week of the plan' }, v.upcoming.map((title, i) => {
    const n = i + 1;
    const here = n === v.sessionNumber;
    const done = n < v.sessionNumber || (here && v.done);
    return h('li', { className: here ? 'here' : '', title, 'aria-current': here ? 'step' : null },
      here ? piece(v.done && n === 5 ? 'queen' : 'pawn') : null,
      h('span', null, done ? '✓' : String(n)), h('span', { className: 'sr' }, `${title}${done ? ', done' : here ? ', current' : ''}`));
  }));
}

const loginButton = (text = 'Log in with Lichess') => h('div', { className: 'buttons' }, h('button', { type: 'button', onclick: login }, text));

/* ---------- Today ---------- */
const number = v => (v.trim() === '' ? null : Number(v));

/** A row of buttons where one can be chosen; tapping it again clears it. */
function choices(id, label, options, value, choose) {
  return h('div', { className: 'choice', role: 'group', 'aria-label': label }, h('span', { className: 'choice-label' }, label),
    h('div', { className: 'chips' }, options.map(([k, text]) => h('button', { type: 'button', id: `${id}-${k}`, className: 'chip', 'aria-pressed': String(value === k), onclick: () => choose(value === k ? null : k) }, text))));
}

function scoreInputs(v, t) {
  const put = (result, how) => change(s => setResult(s, v.key, t.id, result), how);
  if (t.input === 'puzzles') {
    const box = (id, value, label) => h('input', { id: `${t.id}-${id}`, type: 'number', min: 0, step: 1, inputMode: 'numeric', value: value ?? '', 'aria-label': label });
    const solved = box('solved', t.result?.solved, 'Puzzles solved');
    const total = box('total', t.result?.total, 'Puzzles tried');
    // Quiet: redrawing here would swallow the tap that ended the typing.
    const typed = () => put({ solved: number(solved.value), total: number(total.value) }, { quiet: true });
    solved.addEventListener('change', typed);
    total.addEventListener('change', typed);
    return h('div', { className: 'score' }, 'Solved', solved, 'of', total, h('span', { className: 'soft small' }, 'if you kept count'));
  }
  if (t.input === 'game') {
    const r = { outcome: t.result?.outcome ?? null, lost: t.result?.lost ?? null, game: t.result?.game };
    return [
      r.game && h('p', { className: 'linked' }, 'Found on Lichess. ', h('a', { href: `https://lichess.org/${r.game}`, target: '_blank', rel: 'noopener' }, 'Open this game')),
      choices(`${t.id}-outcome`, 'How did it end?', Object.entries(OUTCOMES), r.outcome, outcome => put({ ...r, outcome })),
      choices(`${t.id}-lost`, 'Pieces lost for free', [[0, '0'], [1, '1'], [2, '2'], [3, '3'], [4, '4'], [5, '5 or more']], r.lost, lost => put({ ...r, lost })),
    ];
  }
  if (t.input === 'review') return choices(`${t.id}-cause`, 'Main trouble in this game', Object.entries(v.causes), t.result?.cause ?? null, cause => put({ cause }));
  return null;
}

function taskCard(v, t, tickable = true) {
  const id = `tick-${t.id}`;
  return h('section', { className: `card task${t.done ? ' done' : ''}` },
    tickable ? h('input', { type: 'checkbox', id, checked: t.done, onchange: e => change(s => tick(s, v.key, t.id, e.target.checked, now())) }) : h('span'),
    h('label', { htmlFor: tickable ? id : null }, t.text),
    h('span', { className: 'minutes' }, `${t.minutes} min`),
    h('div', { className: 'body' }, t.tip && h('p', { className: 'soft' }, t.tip), h('div', { className: 'buttons' }, t.links.map(out)), scoreInputs(v, t)));
}

function checkForm(v) {
  const { check } = v.session;
  const a = check.answer;
  const solved = h('input', { type: 'number', id: 'check-solved', min: 0, max: check.max, required: true, inputMode: 'numeric', value: a?.solved ?? check.wins ?? '' });
  const confirmed = h('input', { type: 'checkbox', id: 'check-confirmed', checked: a ? a.confirmed : check.suggested === true });
  return h('form', { className: 'card', onsubmit: e => { e.preventDefault(); change(s => submitCheck(s, v.key, { solved: number(solved.value), confirmed: confirmed.checked }, now())); } },
    h('h3', null, 'Your result'),
    h('div', { className: 'score' }, h('label', { htmlFor: 'check-solved' }, check.solvedLabel), solved),
    check.wins != null && h('p', { className: 'soft small' }, `You marked ${plural(check.wins, 'win')} in this stage. Add any you win today.`),
    h('div', { className: 'confirm' }, confirmed, h('label', { htmlFor: 'check-confirmed' }, check.confirmLabel)),
    check.suggested === false && h('p', { className: 'soft small' }, 'Your notes say you lost more than one piece in at least one of your last 3 games.'),
    h('button', null, a ? 'Update result' : 'Save result'));
}

function finishedCard(v) {
  const answer = v.session.check?.answer;
  let title = 'Session done';
  let text = 'The next one will be here on your next training day.';
  let more = null;
  if (answer?.passed || answer?.moveOn) {
    const to = v.stages[v.stage];
    title = answer.passed ? 'You passed' : 'Moving on';
    text = `Next is stage ${to.number}: ${to.name.toLowerCase()}.`;
  } else if (answer) {
    title = 'Not quite yet';
    text = v.week < v.stages[v.stage - 1].weeks
      ? 'The planned weeks continue, and the check comes back later.'
      : 'Next is one more week on your weakest idea, then the check again.';
    more = h('button', { type: 'button', className: 'plain', onclick: () => change(s => moveOnAnyway(s, v.key)) }, 'Move to the next stage anyway');
  }
  return h('section', { className: 'card finished' }, h('h3', null, title), h('p', null, text),
    h('div', { className: 'buttons' }, h('button', { type: 'button', className: 'plain', onclick: () => { if (change(s => startNext(s, v.key))) scrollTo(0, 0); } }, 'Start the next session now'), more));
}

function todayPage(v) {
  const s = v.session;
  const stage = v.stages[v.stage - 1];
  const tags = [v.light && 'lighter week', v.extra && `extra week: ${v.extra.toLowerCase()}`].filter(Boolean);
  return {
    hero: [
      h('p', null, [`Stage ${stage.number}: ${stage.name}`, `week ${v.week}`, ...tags].join(' · ')),
      h('h2', null, s.title), h('p', null, s.why), rank(v),
      h('p', { className: 'small' }, `${v.thisWeek} of 5 sessions done since Monday`),
    ],
    main: [
      !account && v.total === 0 && h('section', { className: 'notice' }, h('p', null, 'Log in with Lichess and this page fills in your game results and finds your weak themes. You can also train without it.'), loginButton()),
      data.summary.status === 'badkey' && h('section', { className: 'notice' }, h('p', null, 'Your Lichess login has ended.'), loginButton('Log in again')),
      v.done && finishedCard(v),
      s.core.map(t => taskCard(v, t, !s.check)),
      s.check && checkForm(v),
      s.optional && h('div', { className: 'divider' }, 'That is a full day. The rest is optional'),
      s.optional && taskCard(v, s.optional),
    ],
  };
}

/* ---------- Plan ---------- */
function planPage(v) {
  return {
    hero: [h('h2', null, 'Your plan'), h('p', null, 'You move on when you pass the stage check. The weeks are an estimate.')],
    main: v.stages.map(s => {
      const here = s.number === v.stage;
      return h('section', { className: `card${here ? ' now' : ''}` },
        h('h3', null, `${s.number}. ${s.name}`, h('span', { className: 'soft' }, here ? ` · you are here, week ${v.week}` : s.number < v.stage ? ' · finished' : s.weeks ? ` · about ${s.weeks} weeks` : ' · no end')),
        h('p', null, s.goal),
        here && [h('p', null, h('strong', null, 'This week')), h('ol', null, v.upcoming.map((t, i) => h('li', { className: i + 1 < v.sessionNumber ? 'soft' : '' }, t, i + 1 === v.sessionNumber && h('strong', null, ' (current)'))))],
        here && v.focus && h('p', null, `Extra session for: ${v.focus.toLowerCase()}`),
        s.ideas.length > 0 && h('p', { className: 'soft' }, `Ideas: ${s.ideas.join(' · ')}`),
        s.check && [h('p', null, h('strong', null, 'To move on')), h('ul', null, s.check.map(c => h('li', null, c)))]);
    }),
  };
}

/* ---------- Progress ---------- */
const bars = (items, max) => h('div', { className: 'bars' }, items.map(i => {
  const bar = h('i');
  bar.style.height = `${Math.round((i.value / max) * 100)}px`;
  return h('div', { title: i.title }, h('b', null, i.top), bar, i.label);
}));

const STATUS = {
  loading: 'Asking Lichess…',
  badkey: 'Your Lichess login has ended. Log in again to see this.',
  notfound: 'Lichess could not find your account.',
  busy: 'Lichess is busy. Try again in a minute.',
  offline: 'Lichess could not be reached. Your plan still works.',
};
const table = (heads, rows) => h('div', { className: 'scroll' }, h('table', null,
  h('thead', null, h('tr', null, heads.map(t => h('th', null, t)))), h('tbody', null, rows.map(r => h('tr', null, r.map(c => h('td', null, c)))))));
const lostText = n => (n == null ? '–' : n >= 5 ? '5 or more' : String(n));
const capital = t => t[0].toUpperCase() + t.slice(1);

function gamesCard(v) {
  const title = h('h3', null, 'Last games');
  if (!account) {
    const games = v.games.slice(-10).reverse();
    return h('section', { className: 'card' }, title, games.length
      ? table(['Date', 'Result', 'Pieces lost'], games.map(g => [dayDate(g.day), OUTCOMES[g.outcome] ?? '–', lostText(g.lost)]))
      : h('p', { className: 'soft' }, 'After each game, mark how it ended on the Today page.'));
  }
  const d = data.summary;
  if (d.status !== 'ok') return h('section', { className: 'card' }, title, h('p', null, STATUS[d.status]), d.status === 'badkey' && loginButton('Log in again'));
  const noted = new Map(v.games.filter(g => g.game).map(g => [g.game, g.lost]));
  return h('section', { className: 'card' }, title, d.games.length
    ? [table(['Date', 'Opponent', 'Result', 'Pieces lost', 'Blunders', ''], d.games.map(g => [dayDate(dayOf(g.at)), g.opponent, OUTCOMES[g.outcome], lostText(noted.get(g.id)), g.blunders == null ? '–' : String(g.blunders),
      h('a', { href: g.url, target: '_blank', rel: 'noopener' }, 'Open')])),
    h('p', { className: 'soft small' }, 'Pieces lost is what you marked yourself. Blunders appear once you ask Lichess to analyse a game.')]
    : h('p', { className: 'soft' }, 'No games yet.'));
}
function ratingsCard() {
  const d = data.summary;
  if (d.status !== 'ok') return null; // the games card says why
  return h('section', { className: 'card' }, h('h3', null, 'Ratings'), d.ratings.length
    ? [h('ul', { className: 'ratings' }, d.ratings.map(r => h('li', null, h('b', null, `${r.rating}${r.provisional ? '?' : ''}`), r.name))),
      d.ratings.some(r => r.provisional) && h('p', { className: 'soft small' }, 'A ? means Lichess is still working out your level.')]
    : h('p', { className: 'soft' }, 'Ratings appear after your first rated games. Games against the computer are not rated.'));
}
function weakCard(v) {
  const dashboard = h('div', { className: 'buttons' }, out({ url: 'https://lichess.org/training/dashboard/30', label: 'Lichess puzzle dashboard' }));
  const title = h('h3', null, 'Your weak themes');
  const d = data.puzzles;
  if (account && d.status !== 'ok') return h('section', { className: 'card' }, title, h('p', null, STATUS[d.status]), dashboard);
  if (account) {
    const weak = weakThemes(d, v.stage);
    return h('section', { className: 'card' }, title,
      h('p', null, d.total ? `${d.solved} of ${plural(d.total, 'puzzle')} solved at the first try in the last 30 days.` : 'No puzzles in the last 30 days.'),
      weak.length
        ? [table(['Theme', 'Solved', ''], weak.map(t => [capital(t.name), `${t.solved} of ${t.total}`, h('a', { href: t.url, target: '_blank', rel: 'noopener' }, 'Practise')])),
          h('p', { className: 'soft small' }, 'These are below your own overall level, allowing for how hard the puzzles were. They take turns as your optional practice.')]
        : h('p', { className: 'soft' }, 'No weak theme stands out yet. A theme needs at least 10 puzzles before it counts.'),
      dashboard);
  }
  const toggle = k => change(s => chooseWeak(s, v.weak.includes(k) ? v.weak.filter(x => x !== k) : [...v.weak, k]));
  return h('section', { className: 'card' }, title,
    h('p', { className: 'soft' }, 'Mark up to 3, or log in with Lichess to have them found for you. They take turns as your optional practice.'),
    h('div', { className: 'chips' }, v.themes.map(t => h('button', { type: 'button', id: `weak-${t.key}`, className: 'chip', 'aria-pressed': String(v.weak.includes(t.key)), onclick: () => toggle(t.key) }, capital(t.name)))),
    dashboard);
}

function progressPage(v) {
  const count = k => v.games.filter(g => g.outcome === k).length;
  return {
    hero: [h('h2', null, v.total ? `${plural(v.total, 'session')} finished` : 'No sessions finished yet'),
      h('p', null, v.games.some(g => g.outcome) ? `Training games: ${count('won')} won, ${count('drew')} drawn, ${count('lost')} lost.` : 'Your training days, puzzle scores and games collect here.')],
    main: [
      ratingsCard(),
      h('section', { className: 'card' }, h('h3', null, 'Sessions per week'),
        bars(v.weeks.map(w => ({ value: w.count, top: String(w.count), label: dayDate(w.start), title: `Week of ${dayDate(w.start)}: ${w.count}` })), Math.max(5, ...v.weeks.map(w => w.count)))),
      h('section', { className: 'card' }, h('h3', null, 'Puzzle scores you entered'),
        v.puzzleDays.length
          ? bars(v.puzzleDays.map(p => ({ value: p.solved / p.total, top: `${Math.round((100 * p.solved) / p.total)}%`, label: dayDate(p.day), title: `${p.solved} of ${p.total}` })), 1)
          : h('p', { className: 'soft' }, 'Scores you enter on the Today page will show here.')),
      weakCard(v),
      gamesCard(v),
    ],
  };
}

/* ---------- Settings ---------- */
function accountCard() {
  if (!account) {
    return h('section', { className: 'card' }, h('h3', null, 'Lichess'),
      h('p', null, 'Log in to see your ratings and games here, fill in game results, and find your weak themes.'),
      h('p', { className: 'soft' }, 'You log in on lichess.org, so this page never sees your password. It asks for one permission, "Read puzzle activity". It cannot play, send messages or change your account.'),
      loginButton());
  }
  return h('section', { className: 'card' }, h('h3', null, `Lichess: ${account.username}`),
    h('p', null, 'You are logged in on this device. Your games, ratings and puzzle history update when you open this page.'),
    h('div', { className: 'buttons' }, h('button', { type: 'button', className: 'plain', onclick: leave }, 'Log out')));
}
function settingsPage(v) {
  const download = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(state)], { type: 'application/json' }));
    h('a', { href: url, download: `chess-progress-${v.today}.json` }).click();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  };
  const copy = async () => {
    try { await navigator.clipboard.writeText(JSON.stringify(state)); say('Backup copied. Paste it somewhere safe, such as a note.'); } catch { box.value = JSON.stringify(state); box.select(); say('Copying was blocked. Copy the text in the box yourself.'); }
  };
  const box = h('textarea', { id: 'restore', rows: 5, spellcheck: false, autocomplete: 'off', 'aria-label': 'Backup text' });
  const file = h('input', { type: 'file', id: 'restore-file', accept: '.json,application/json,text/plain', onchange: async () => { if (file.files[0]) { box.value = await file.files[0].text(); check(); } } });
  const confirmBox = h('div');
  const check = () => {
    let found;
    try { found = readBackup(box.value, now()); } catch (e) { confirmBox.replaceChildren(); return say(e.message); }
    say();
    const f = view(found, now());
    confirmBox.replaceChildren(h('p', { className: 'notice' }, `This backup is at stage ${f.stage}, week ${f.week}, with ${plural(f.total, 'session')} finished. It replaces what you have here now (${plural(v.total, 'session')}).`),
      h('div', { className: 'buttons' },
        h('button', { type: 'button', onclick: () => { if (change(s => { for (const k of Object.keys(s)) delete s[k]; Object.assign(s, found); })) say('Progress replaced.'); } }, 'Replace my progress'),
        h('button', { type: 'button', className: 'plain', onclick: () => confirmBox.replaceChildren() }, 'Keep what I have')));
  };
  return {
    hero: [h('h2', null, 'Settings'), h('p', null, 'Your progress is saved in this browser, on this device only.')],
    main: [
      accountCard(),
      h('section', { className: 'card' }, h('h3', null, 'Save a backup'), h('p', { className: 'soft' }, 'Clearing the browser\'s data also clears your progress, so save a copy now and then. The backup does not contain your Lichess login.'),
        h('div', { className: 'buttons' }, h('button', { type: 'button', onclick: download }, 'Download a backup'), h('button', { type: 'button', className: 'plain', onclick: copy }, 'Copy as text'))),
      h('section', { className: 'card' }, h('h3', null, 'Bring progress in'),
        h('p', { className: 'soft' }, 'Choose a backup file, or paste backup text, from here, your Claude page or the program on your computer.'),
        h('div', { className: 'score' }, h('label', { htmlFor: 'restore-file' }, 'Backup file'), file),
        box, h('div', { className: 'buttons' }, h('button', { type: 'button', className: 'plain', onclick: check }, 'Check this backup')), confirmBox),
    ],
  };
}

/* ---------- start ---------- */
addEventListener('hashchange', () => { say(); render(); scrollTo(0, 0); });
// Coming back, for example from a game on Lichess: check for a new day and new results.
document.addEventListener('visibilitychange', () => {
  if (document.hidden) return;
  if (!typing() && rollover(state, now())) { keep(); render(); }
  refresh();
});
// The page is open in another tab too: show what was changed there.
addEventListener('storage', () => { state = loadProgress().state; account = readAccount(); render(); refresh(); });

const loaded = loadProgress();
state = loaded.state;
if (rollover(state, now())) keep();
render();
if (loaded.damaged) say('Your saved progress could not be read, so this is a fresh start. If you have a backup, bring it in under Settings.');
const result = await finishLogin();
if (result.error) say(result.error);
if (result.account) {
  account = result.account;
  data = { summary: { status: 'loading' }, puzzles: { status: 'loading' } };
  navigator.storage?.persist?.().catch(() => {}); // asks the browser not to clear the progress by itself
  render();
}
refresh();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('./offline.js').catch(() => {});
