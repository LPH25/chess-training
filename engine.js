// Schedule rules. Works on a plain state object: no files, no network.
import { STAGES, CAUSES, weekSessions, isLightWeek, practiceTask, themesFor } from './plan.js';

/** The screen that sent this is showing an older session. */
export class StaleError extends Error {}
/** The values sent make no sense. */
export class InputError extends Error {}

const GAME_ID = /^[A-Za-z0-9]{8}$/;
export const OUTCOMES = { won: 'Won', drew: 'Drew', lost: 'Lost' };

const emptyCurrent = () => ({ ticks: {}, results: {}, check: null, doneOn: null });

export const newState = () => ({
  version: 1, stage: 1, week: 1, session: 0, extra: null, focus: null, weak: [],
  current: emptyCurrent(), history: [],
});

const pad = n => String(n).padStart(2, '0');
const isoDay = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
/** Training day as YYYY-MM-DD, local time. The day changes at 04:00. */
export function dayOf(now) {
  const d = new Date(now);
  d.setHours(d.getHours() - 4);
  return isoDay(d);
}
function mondayOf(day) {
  const [y, m, d] = day.split('-').map(Number);
  return isoDay(new Date(y, m - 1, d - ((new Date(y, m - 1, d).getDay() + 6) % 7)));
}

const keyOf = state => `s${state.history.length + 1}`;
function sessionOf(state) {
  const session = weekSessions(state)[state.session];
  const practice = session.optional?.swap && state.current.practice ? practiceTask(state.current.practice, state.stage) : null;
  return practice ? { ...session, optional: practice } : session;
}
const tasksOf = session => [...session.core, session.optional].filter(Boolean);
function requireKey(state, key) {
  if (key !== keyOf(state)) throw new StaleError('This page had moved on to another session.');
}
function requireTask(state, id) {
  const t = tasksOf(sessionOf(state)).find(x => x.id === id);
  if (!t) throw new InputError('Unknown task.');
  return t;
}
function whole(value, max, label) {
  if (value === null || value === undefined || value === '') return null;
  if (!Number.isInteger(value) || value < 0 || value > max) throw new InputError(`${label} must be a whole number from 0 to ${max}.`);
  return value;
}

export function tick(state, key, id, done, now) {
  requireKey(state, key);
  requireTask(state, id);
  state.current.ticks[id] = done === true;
  const session = sessionOf(state);
  if (session.check) return; // completed by submitting the check
  const complete = session.core.every(t => state.current.ticks[t.id]);
  state.current.doneOn = complete ? (state.current.doneOn ?? dayOf(now)) : null;
}

export function setResult(state, key, id, r) {
  requireKey(state, key);
  const t = requireTask(state, id);
  if (!r || typeof r !== 'object') throw new InputError('Missing result.');
  let result;
  if (t.input === 'puzzles') {
    result = { solved: whole(r.solved, 500, 'Solved'), total: whole(r.total, 500, 'The total') };
    if (result.solved !== null && result.total !== null && result.solved > result.total)
      throw new InputError('Solved cannot be more than the total.');
  } else if (t.input === 'game') {
    if (r.outcome && !Object.hasOwn(OUTCOMES, r.outcome)) throw new InputError('Unknown result.');
    result = { outcome: r.outcome || null, lost: whole(r.lost, 15, 'Pieces lost') };
    if (GAME_ID.test(r.game)) result.game = r.game;
  } else if (t.input === 'review') {
    if (r.cause && !Object.hasOwn(CAUSES, r.cause)) throw new InputError('Unknown cause.');
    result = { cause: r.cause || null };
  } else throw new InputError('This task has no score.');
  state.current.results[id] = result;
}

export function checkPassed(stage, { solved, confirmed }) {
  return solved >= STAGES[stage - 1].check.need && confirmed === true;
}

export function submitCheck(state, key, answers, now) {
  requireKey(state, key);
  const { check } = sessionOf(state);
  if (!check) throw new InputError('There is no stage check in this session.');
  const solved = whole(answers?.solved, check.max, check.solvedLabel);
  if (solved === null) throw new InputError('Enter a number first.');
  const a = { solved, confirmed: answers.confirmed === true };
  state.current.check = { ...a, passed: checkPassed(state.stage, a), moveOn: false };
  state.current.doneOn ??= dayOf(now);
}

export function moveOnAnyway(state, key) {
  requireKey(state, key);
  if (!state.current.check || state.current.check.passed) throw new InputError('This is only for a check you did not pass.');
  state.current.check.moveOn = true;
}

/** True while the optional task can still become practice on a weak theme. */
const wantsPractice = state => !!sessionOf(state).optional?.swap && !state.current.ticks.opt && !state.current.results.opt;
/** Set once per session, so the task does not change while you work on it. Takes turns between the weak themes. */
function setPractice(state) {
  const weak = state.weak ?? [];
  if (weak.length && wantsPractice(state)) state.current.practice = weak[state.history.length % weak.length];
}
/** Marks up to 3 weak themes. Today's optional task follows, unless you already started it. */
export function chooseWeak(state, themes) {
  const known = themesFor(state.stage).map(t => t.key);
  if (!Array.isArray(themes) || themes.some(t => !known.includes(t))) throw new InputError('Unknown theme.');
  if (themes.length > 3) throw new InputError('Choose up to 3 themes, so each one gets enough practice.');
  state.weak = [...new Set(themes)];
  if (state.current.ticks.opt || state.current.results.opt) return;
  delete state.current.practice;
  setPractice(state);
}

/** Weak themes found by Lichess. A practice task that is already on the screen stays as it is. */
export function autoWeak(state, themes) {
  state.weak = themes;
  setPractice(state);
}

/** Links today's Lichess games to the game tasks, in the order you played them. What you marked yourself stays. */
export function fillGames(state, games, now) {
  const used = new Set([...state.history.flatMap(h => h.results), ...Object.values(state.current.results)].map(r => r.game).filter(Boolean));
  const fresh = games.filter(g => !used.has(g.id) && dayOf(g.at) === dayOf(now)).sort((a, b) => a.at - b.at);
  for (const t of tasksOf(sessionOf(state)).filter(x => x.input === 'game')) {
    const r = state.current.results[t.id];
    if (r?.game) continue;
    const g = fresh.shift();
    if (!g) return;
    state.current.results[t.id] = { outcome: r?.outcome ?? g.outcome, lost: r?.lost ?? null, game: g.id };
  }
}

function weakestIdea(state) {
  const score = Object.fromEntries(STAGES[state.stage - 1].ideas.map(i => [i.key, [0, 0]]));
  for (const h of state.history) {
    if (h.stage !== state.stage) continue;
    for (const r of h.results) {
      if (score[r.idea] && r.solved != null && r.total > 0) {
        score[r.idea][0] += r.solved;
        score[r.idea][1] += r.total;
      }
    }
  }
  const known = Object.entries(score).filter(([, s]) => s[1] > 0).sort((a, b) => a[1][0] / a[1][1] - b[1][0] / b[1][1]);
  return known[0]?.[0] ?? STAGES[state.stage - 1].ideas[0].key;
}

function commonCause(state) {
  const counts = {};
  for (const h of state.history.filter(x => x.stage === 4 && x.week > state.week - 4))
    for (const r of h.results) if (r.cause) counts[r.cause] = (counts[r.cause] ?? 0) + 1;
  return Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
}

function advance(state) {
  moveForward(state);
  setPractice(state);
}
function moveForward(state) {
  const session = sessionOf(state);
  const { check, results, doneOn } = state.current;
  state.history.push({
    day: doneOn, stage: state.stage, week: state.week, session: state.session + 1, title: session.title, check,
    results: tasksOf(session).filter(t => results[t.id]).map(t => ({ task: t.id, type: t.input, idea: t.idea, ...results[t.id] })),
  });
  state.current = emptyCurrent();

  if (check && (check.passed || check.moveOn)) {
    Object.assign(state, { stage: state.stage + 1, week: 1, session: 0, extra: null });
    return;
  }
  if (state.session < 4) { state.session++; return; }
  if (check && state.week >= STAGES[state.stage - 1].weeks) state.extra = weakestIdea(state);
  if (state.stage === 4 && isLightWeek(state.week)) state.focus = commonCause(state);
  state.week++;
  state.session = 0;
}

/** A finished session makes way for the next one on a new training day. Returns true if it moved. */
export function rollover(state, now) {
  if (!state.current.doneOn || state.current.doneOn >= dayOf(now)) return false;
  advance(state);
  return true;
}

export function startNext(state, key) {
  requireKey(state, key);
  if (!state.current.doneOn) throw new InputError('Finish the core tasks first.');
  advance(state);
}

/** true or false once 3 games have an answer, otherwise null. */
function lastGamesClean(state) {
  const lost = state.history.flatMap(h => h.results).filter(r => r.type === 'game' && r.lost != null).slice(-3);
  return lost.length === 3 ? lost.every(r => r.lost <= 1) : null;
}

/** Reads a backup, from here or from the program on the computer. Throws InputError if it is not one. */
export function readBackup(text, now) {
  const bad = () => { throw new InputError('That is not a chess training backup. Copy all of it and try again.'); };
  let s;
  try { s = JSON.parse(text); } catch { bad(); }
  const int = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;
  if (s?.version !== 1 || !int(s.stage, 1, 4) || !int(s.week, 1, 9999) || !int(s.session, 0, 4) || !Array.isArray(s.history)) bad();
  const known = themesFor(4).map(t => t.key);
  const clean = { ...newState(), stage: s.stage, week: s.week, session: s.session, extra: s.extra ?? null, focus: s.focus ?? null,
    weak: Array.isArray(s.weak) ? s.weak.filter(t => known.includes(t)).slice(0, 3) : [], current: { ...emptyCurrent(), ...s.current }, history: s.history };
  try {
    if (clean.history.some(h => !/^\d{4}-\d\d-\d\d$/.test(h.day))) bad();
    view(clean, now);
    const trial = structuredClone(clean); // the next step must work too
    trial.current.doneOn ??= dayOf(now);
    advance(trial);
    view(trial, now);
  } catch { bad(); }
  return clean;
}

/** Everything the screen needs. */
export function view(state, now) {
  const today = dayOf(now);
  const session = sessionOf(state);
  const cur = state.current;
  const show = t => t && { ...t, done: !!cur.ticks[t.id], result: cur.results[t.id] ?? null };
  const doneDays = [...state.history.map(h => h.day), ...(cur.doneOn ? [cur.doneOn] : [])];
  const perWeek = {};
  for (const d of doneDays) perWeek[mondayOf(d)] = (perWeek[mondayOf(d)] ?? 0) + 1;

  const weeks = [];
  const [y, m, d] = mondayOf(today).split('-').map(Number);
  for (let i = 7; i >= 0; i--) {
    const start = isoDay(new Date(y, m - 1, d - 7 * i));
    weeks.push({ start, count: perWeek[start] ?? 0 });
  }
  const currentResults = tasksOf(session).filter(t => cur.results[t.id]).map(t => ({ type: t.input, ...cur.results[t.id] }));
  const puzzleDays = [...state.history, { day: cur.doneOn ?? today, results: currentResults }]
    .map(h => {
      const p = h.results.filter(r => r.type === 'puzzles' && r.solved != null && r.total > 0);
      return { day: h.day, solved: p.reduce((a, r) => a + r.solved, 0), total: p.reduce((a, r) => a + r.total, 0) };
    }).filter(p => p.total > 0).slice(-12);

  const games = [...state.history, { day: cur.doneOn ?? today, results: currentResults }]
    .flatMap(h => h.results.filter(r => r.type === 'game' && (r.outcome || r.lost != null)).map(r => ({ day: h.day, outcome: r.outcome ?? null, lost: r.lost ?? null, game: r.game ?? null })));
  const winsHere = state.history.filter(h => h.stage === state.stage).flatMap(h => h.results).filter(r => r.outcome === 'won').length;

  return {
    key: keyOf(state), today, games, weak: state.weak ?? [], themes: themesFor(state.stage),
    stage: state.stage, week: state.week, sessionNumber: state.session + 1,
    light: isLightWeek(state.week) && !state.extra,
    extra: state.extra && STAGES[state.stage - 1].ideas.find(i => i.key === state.extra).name,
    focus: state.focus && CAUSES[state.focus],
    done: !!cur.doneOn,
    session: {
      title: session.title, why: session.why, core: session.core.map(show), optional: show(session.optional) ?? null,
      check: session.check ? { ...session.check, links: undefined, answer: cur.check, suggested: state.stage === 1 ? lastGamesClean(state) : null, wins: state.stage === 2 ? winsHere : null } : null,
    },
    upcoming: weekSessions(state).map(s => s.title),
    thisWeek: perWeek[mondayOf(today)] ?? 0,
    total: doneDays.length, weeks, puzzleDays,
    stages: STAGES.map(s => ({
      number: s.number, name: s.name, goal: s.goal, weeks: s.weeks, ideas: s.ideas?.map(i => i.name) ?? [],
      check: s.check && [`${s.check.solvedLabel}: at least ${s.check.need}`, s.check.confirmLabel],
    })),
    causes: CAUSES,
  };
}
