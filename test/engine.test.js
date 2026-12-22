import test from 'node:test';
import assert from 'node:assert/strict';
import { STAGES, weekSessions } from '../plan.js';
import * as E from '../engine.js';

const at = (day, hour = 12) => new Date(2027, 0, day, hour);

function doSession(state, now, { check, puzzles } = {}) {
  const v = E.view(state, now);
  if (v.session.check) {
    E.submitCheck(state, v.key, check, now);
  } else {
    for (const t of v.session.core) {
      if (puzzles && t.input === 'puzzles') E.setResult(state, v.key, t.id, puzzles(t));
      E.tick(state, v.key, t.id, true, now);
    }
  }
  E.startNext(state, E.view(state, now).key, now);
}
const PASS1 = { solved: 8, confirmed: true };
const FAIL1 = { solved: 7, confirmed: true };
const run = (state, n, opts) => { for (let i = 0; i < n; i++) doSession(state, at(1), opts); };

test('every planned week has 5 sessions with sane times and Lichess links', () => {
  for (const stage of [1, 2, 3, 4]) {
    for (let week = 1; week <= 16; week++) {
      for (const extra of [null, ...(STAGES[stage - 1].ideas ?? []).map(i => i.key)]) {
        const s = weekSessions({ stage, week, extra, focus: null });
        assert.equal(s.length, 5);
        for (const x of s) {
          const minutes = x.core.reduce((a, t) => a + t.minutes, 0);
          assert.ok(minutes === 30 || (minutes === 45 && !x.optional), `${stage}.${week} ${x.title}: ${minutes}`);
          if (x.optional) assert.equal(x.optional.minutes, 15);
          for (const t of [...x.core, x.optional].filter(Boolean))
            for (const l of t.links) assert.match(l.url, /^https:\/\/lichess\.org\//);
        }
      }
    }
  }
});

test('all six ideas of a stage appear before its first check', () => {
  for (const stage of [1, 2, 3]) {
    const seen = new Set();
    for (let week = 1; week <= 3; week++)
      for (const s of weekSessions({ stage, week })) for (const t of s.core) if (t.idea) seen.add(t.idea);
    assert.equal(seen.size, 6);
  }
});

test('ticking both core tasks completes a session; the optional one does not matter', () => {
  const s = E.newState();
  const k = E.view(s, at(4)).key;
  E.tick(s, k, 'opt', true, at(4));
  E.tick(s, k, 'core1', true, at(4));
  assert.equal(E.view(s, at(4)).done, false);
  E.tick(s, k, 'core2', true, at(4));
  assert.equal(E.view(s, at(4)).done, true);
  assert.equal(E.view(s, at(4)).thisWeek, 1);
  E.tick(s, k, 'core2', false, at(4));
  assert.equal(E.view(s, at(4)).done, false);
});

test('a finished session stays until the next training day, which starts at 04:00', () => {
  const s = E.newState();
  const k = E.view(s, at(4, 23)).key;
  E.tick(s, k, 'core1', true, at(4, 23));
  E.tick(s, k, 'core2', true, at(4, 23));
  E.rollover(s, at(5, 1));
  assert.equal(E.view(s, at(5, 1)).key, k);
  E.rollover(s, at(5, 9));
  assert.notEqual(E.view(s, at(5, 9)).key, k);
  assert.equal(E.view(s, at(5, 9)).sessionNumber, 2);
});

test('missed days leave the same session waiting with its ticks', () => {
  const s = E.newState();
  const k = E.view(s, at(4)).key;
  E.tick(s, k, 'core1', true, at(4));
  E.rollover(s, at(25));
  const v = E.view(s, at(25));
  assert.equal(v.key, k);
  assert.equal(v.session.core[0].done, true);
});

test('weekly count uses Monday to Sunday', () => {
  const s = E.newState();
  doSession(s, at(3)); // Sunday
  doSession(s, at(4)); // Monday
  assert.equal(E.view(s, at(5)).thisWeek, 1);
});

test('an old screen cannot change a newer session', () => {
  const s = E.newState();
  const k = E.view(s, at(1)).key;
  doSession(s, at(1));
  assert.throws(() => E.tick(s, k, 'core1', true, at(1)), E.StaleError);
});

test('the next session cannot start before this one is done', () => {
  const s = E.newState();
  assert.throws(() => E.startNext(s, E.view(s, at(1)).key, at(1)), E.InputError);
});

test('impossible scores are refused, blanks and partial ones are fine', () => {
  const s = E.newState();
  doSession(s, at(1)); // session 2 has puzzles
  const v = E.view(s, at(1));
  const id = v.session.core.find(t => t.input === 'puzzles').id;
  for (const bad of [{ solved: 12, total: 10 }, { solved: -1, total: 5 }, { solved: 1.5, total: 5 }, { solved: 'x', total: 5 }])
    assert.throws(() => E.setResult(s, v.key, id, bad), E.InputError);
  E.setResult(s, v.key, id, { solved: 6, total: null });
  E.setResult(s, v.key, id, { solved: null, total: null });
  E.setResult(s, v.key, id, { solved: 6, total: 10 });
});

test('stage 1 check: 8 of 10 passes, 7 does not, and games must be confirmed', () => {
  assert.equal(E.checkPassed(1, { solved: 8, confirmed: true }), true);
  assert.equal(E.checkPassed(1, { solved: 7, confirmed: true }), false);
  assert.equal(E.checkPassed(1, { solved: 10, confirmed: false }), false);
  assert.equal(E.checkPassed(2, { solved: 2, confirmed: true }), true);
  assert.equal(E.checkPassed(2, { solved: 1, confirmed: true }), false);
  assert.equal(E.checkPassed(3, { solved: 14, confirmed: true }), true);
  assert.equal(E.checkPassed(3, { solved: 13, confirmed: true }), false);
});

test('passing the check in week 4 opens stage 2', () => {
  const s = E.newState();
  run(s, 19);
  assert.ok(E.view(s, at(1)).session.check);
  doSession(s, at(1), { check: PASS1 });
  assert.equal(s.stage, 2);
  assert.equal(s.week, 1);
});

test('failing gives an extra week on the weakest idea, then the check again', () => {
  const s = E.newState();
  run(s, 19, { puzzles: t => ({ solved: t.idea === 'protect' ? 2 : 9, total: 10 }) });
  doSession(s, at(1), { check: FAIL1 });
  assert.equal(s.stage, 1);
  assert.equal(s.extra, 'protect');
  run(s, 4);
  assert.ok(E.view(s, at(1)).session.check);
  doSession(s, at(1), { check: PASS1 });
  assert.equal(s.stage, 2);
  assert.equal(s.extra, null);
});

test('after a failed check you may move on anyway', () => {
  const s = E.newState();
  run(s, 19);
  const k = E.view(s, at(1)).key;
  assert.throws(() => E.moveOnAnyway(s, k), E.InputError);
  E.submitCheck(s, k, FAIL1, at(1));
  E.moveOnAnyway(s, k);
  E.startNext(s, k, at(1));
  assert.equal(s.stage, 2);
});

test('failing the stage 3 mid-point check carries on with the planned weeks', () => {
  const s = { ...E.newState(), stage: 3 };
  run(s, 19);
  doSession(s, at(1), { check: { solved: 5, confirmed: false } });
  assert.deepEqual([s.stage, s.week, s.extra], [3, 5, null]);
});

test('stage 4 gives an extra session to the most common trouble every four weeks', () => {
  const s = { ...E.newState(), stage: 4 };
  for (let i = 0; i < 20; i++) {
    const v = E.view(s, at(1));
    const review = v.session.core.find(t => t.input === 'review');
    if (review) E.setResult(s, v.key, review.id, { cause: i < 5 ? 'piece' : 'ending' });
    doSession(s, at(1));
  }
  assert.equal(s.focus, 'ending');
  assert.equal(s.week, 5);
  assert.match(weekSessions({ stage: 4, week: 5, focus: 'ending' })[1].title, /ending/i);
});

test('the last three games prefill the stage 1 question', () => {
  const s = E.newState();
  while (!E.view(s, at(1)).session.check) {
    const v = E.view(s, at(1));
    const g = v.session.core.find(t => t.input === 'game');
    if (g) E.setResult(s, v.key, g.id, { lost: 1 });
    doSession(s, at(1));
  }
  assert.equal(E.view(s, at(1)).session.check.suggested, true);
});

test('a game keeps its result and pieces lost, and stage 2 wins are counted for the check', () => {
  const s = { ...E.newState(), stage: 2 };
  while (!E.view(s, at(1)).session.check) {
    const v = E.view(s, at(1));
    const g = v.session.core.find(t => t.input === 'game');
    if (g) {
      assert.throws(() => E.setResult(s, v.key, g.id, { outcome: 'constructor' }), E.InputError);
      E.setResult(s, v.key, g.id, { outcome: v.week === 2 ? 'won' : 'lost', lost: 2 });
    }
    doSession(s, at(1));
  }
  const v = E.view(s, at(1));
  assert.equal(v.session.check.wins, 2);
  assert.deepEqual(v.games[0], { day: '2027-01-01', outcome: 'lost', lost: 2, game: null });
});

test('weak themes take turns in the optional task, and never change a started one', () => {
  const s = E.newState();
  E.chooseWeak(s, ['mate', 'hangingPiece']);
  const optional = () => E.view(s, at(1)).session.optional?.text;
  assert.equal(optional(), 'Extra practice: checkmates');
  E.tick(s, E.view(s, at(1)).key, 'opt', true, at(1));
  E.chooseWeak(s, []);
  assert.equal(optional(), 'Extra practice: checkmates');
  E.chooseWeak(s, ['mate', 'hangingPiece']);
  run(s, 3);
  assert.equal(optional(), 'Extra practice: hanging pieces');
  E.chooseWeak(s, []);
  assert.match(optional(), /^Easy puzzles/);
  assert.throws(() => E.chooseWeak(s, ['fork']), E.InputError); // a later stage
});

test('backups from here and from the computer come back; anything else is refused', () => {
  const s = E.newState();
  run(s, 7, { puzzles: () => ({ solved: 5, total: 10 }) });
  assert.deepEqual(E.readBackup(JSON.stringify(s), at(2)), s);
  const { weak, ...old } = s;
  assert.deepEqual(E.readBackup(JSON.stringify({ ...old, username: 'someone' }), at(2)), s);
  for (const bad of ['', 'null', '{}', '[1]', JSON.stringify({ ...s, stage: 9 }), JSON.stringify({ ...s, extra: 'nope' }), JSON.stringify({ ...s, history: [{}] })])
    assert.throws(() => E.readBackup(bad, at(2)), E.InputError);
});
