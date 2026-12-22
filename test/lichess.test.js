import test from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../engine.js';
import { weakThemes } from '../plan.js';
import { createLichess } from '../lichess.js';

const now = new Date(2027, 0, 5, 12);
const game = (id, outcome, hour, day = 5) => ({ id, outcome, at: new Date(2027, 0, day, hour).getTime() });
const gameDay = () => ({ ...E.newState(), session: 2 }); // "Play and look back": core1 and opt are games

test('today\'s games fill the game tasks in order, once, and never yesterday\'s', () => {
  const s = gameDay();
  E.fillGames(s, [game('bbbbbbbb', 'lost', 11), game('yesterda', 'won', 11, 4), game('aaaaaaaa', 'won', 10)], now);
  assert.deepEqual(s.current.results, { core1: { outcome: 'won', lost: null, game: 'aaaaaaaa' }, opt: { outcome: 'lost', lost: null, game: 'bbbbbbbb' } });
  s.current.results.core1.outcome = null; // cleared by hand: stays cleared
  E.fillGames(s, [game('aaaaaaaa', 'won', 10)], now);
  assert.equal(s.current.results.core1.outcome, null);
});

test('what you marked first stays, and its game is not used for the second task', () => {
  const s = gameDay();
  E.setResult(s, E.view(s, now).key, 'core1', { outcome: 'drew', lost: 2 });
  E.fillGames(s, [game('aaaaaaaa', 'won', 10)], now);
  assert.deepEqual(s.current.results, { core1: { outcome: 'drew', lost: 2, game: 'aaaaaaaa' } });
  E.setResult(s, E.view(s, now).key, 'core1', { outcome: 'won', lost: 1, game: 'aaaaaaaa' });
  assert.equal(s.current.results.core1.game, 'aaaaaaaa');
  E.setResult(s, E.view(s, now).key, 'core1', { outcome: 'won', lost: 1, game: '../evil' });
  assert.equal(s.current.results.core1.game, undefined);
});

test('weak themes from Lichess do not change a practice task already shown', () => {
  const s = E.newState();
  E.autoWeak(s, ['mate']);
  E.autoWeak(s, ['hangingPiece']);
  assert.equal(E.view(s, now).session.optional.text, 'Extra practice: checkmates');
  assert.deepEqual(s.weak, ['hangingPiece']);
});

const reply = (body, status = 200) => new Response(typeof body === 'string' ? body : JSON.stringify(body), { status });
test('ratings, games and puzzles are read with the login', async () => {
  const asked = [];
  const l = createLichess(async (url, o) => {
    asked.push([url, o.headers.authorization]);
    if (url.includes('/games/')) return reply([
      { id: 'aaaaaaaa', createdAt: 1, status: 'mate', winner: 'black', players: { white: { aiLevel: 1 }, black: { user: { id: 'me' } } } },
      { id: 'bbbbbbbb', createdAt: 2, status: 'aborted', players: { white: { user: { id: 'me' } }, black: {} } }].map(g => JSON.stringify(g)).join('\n'));
    if (url.includes('/puzzle/')) return reply({ global: { nb: 40, firstWins: 20, performance: 1000 }, themes: { mate: { theme: 'x', results: { nb: 12, firstWins: 3, performance: 800 } }, hangingPiece: { theme: 'y', results: { nb: 9, firstWins: 1, performance: 500 } } } });
    return reply({ perfs: { rapid: { games: 3, rating: 900, prov: true }, blitz: { games: 0, rating: 1500 } } });
  });
  const s = await l.summary('Me', 'tok');
  assert.deepEqual(s.ratings, [{ name: 'Rapid', rating: 900, provisional: true }]);
  assert.deepEqual(s.games.map(g => [g.id, g.outcome, g.opponent]), [['aaaaaaaa', 'won', 'Computer level 1']]);
  assert.deepEqual(weakThemes(await l.puzzles('tok'), 1).map(t => t.theme), ['mate']);
  assert.ok(asked.every(([url, auth]) => url.startsWith('https://lichess.org/api/') && auth === 'Bearer tok'));
});

test('Lichess problems become a status, never a crash', async () => {
  for (const [status, want] of [[401, 'badkey'], [429, 'busy'], [500, 'offline']]) {
    const l = createLichess(async () => reply('', status));
    assert.equal((await l.summary('me', 't')).status, want);
    assert.equal((await l.puzzles('t')).status, want);
  }
});
