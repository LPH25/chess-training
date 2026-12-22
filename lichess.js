// Reads your Lichess data: ratings, games and puzzle history.
const BASE = 'https://lichess.org/api';
const FRESH = 20 * 1000; // so a game you just played shows when you come back
const RETRY = 60 * 1000;
export const PUZZLE_DAYS = 30;

const RATINGS = [['rapid', 'Rapid'], ['classical', 'Classical'], ['blitz', 'Blitz'], ['puzzle', 'Puzzles']];

function simplify(game, username) {
  const me = username.toLowerCase();
  const color = game.players.white.user?.id === me ? 'white' : 'black';
  const mine = game.players[color];
  const other = game.players[color === 'white' ? 'black' : 'white'];
  return {
    id: game.id,
    url: `https://lichess.org/${game.id}/${color}`,
    at: game.createdAt,
    outcome: !game.winner ? 'drew' : game.winner === color ? 'won' : 'lost',
    opponent: other.aiLevel ? `Computer level ${other.aiLevel}` : other.user?.name ?? 'Anonymous',
    blunders: mine.analysis?.blunder ?? null,
  };
}

const PROBLEMS = { 401: 'badkey', 403: 'badkey', 404: 'notfound', 429: 'busy' };
const statusOf = e => (Object.values(PROBLEMS).includes(e.message) ? e.message : 'offline');

export function createLichess(fetchFn = (...a) => fetch(...a), clock = Date.now) {
  let cache = null;
  let puzzleCache = null;
  let last = Promise.resolve();

  /** One request after the other: Lichess asks clients not to send them in parallel. */
  function ask(url, { headers, ...more } = {}) {
    const result = last.then(async () => {
      const r = await fetchFn(url, { ...more, headers: { accept: 'application/x-ndjson, application/json', ...headers }, signal: AbortSignal.timeout(12000) });
      if (!r.ok) throw new Error(PROBLEMS[r.status] ?? 'offline');
      return r.text();
    });
    last = result.catch(() => {});
    return result;
  }

  async function readPuzzles(key) {
    try {
      const d = JSON.parse(await ask(`${BASE}/puzzle/dashboard/${PUZZLE_DAYS}`, { headers: { authorization: `Bearer ${key}` } }));
      return {
        status: 'ok', total: d.global.nb, solved: d.global.firstWins, performance: d.global.performance,
        themes: Object.entries(d.themes).map(([theme, { results: r }]) => ({ theme, total: r.nb, solved: r.firstWins, performance: r.performance })),
      };
    } catch (e) {
      // No puzzles in this period.
      if (e.message === 'notfound') return { status: 'ok', total: 0, solved: 0, performance: 0, themes: [] };
      return { status: statusOf(e) };
    }
  }

  return {
    /** { status: 'ok', ratings, games } or { status: 'none' | 'notfound' | 'badkey' | 'busy' | 'offline' } */
    async summary(username, key) {
      if (!username) return { status: 'none' };
      if (cache?.username === username && clock() - cache.at < (cache.data.status === 'ok' ? FRESH : RETRY)) return cache.data;
      let data;
      try {
        const headers = { authorization: `Bearer ${key}` };
        const user = JSON.parse(await ask(`${BASE}/user/${username}`, { headers }));
        const lines = await ask(`${BASE}/games/user/${username}?max=10&moves=false&evals=true`, { headers });
        data = {
          status: 'ok',
          ratings: RATINGS.filter(([k]) => user.perfs?.[k]?.games > 0)
            .map(([k, name]) => ({ name, rating: user.perfs[k].rating, provisional: !!user.perfs[k].prov })),
          games: lines.split('\n').filter(l => l.trim()).map(l => JSON.parse(l))
            .filter(g => !['aborted', 'noStart'].includes(g.status)).map(g => simplify(g, username)),
        };
      } catch (e) {
        data = { status: statusOf(e) };
      }
      cache = { username, at: clock(), data };
      return data;
    },

    /** { status: 'ok', total, solved, performance, themes } or { status: 'none' | 'badkey' | 'busy' | 'offline' }. Solved means at the first try. */
    async puzzles(key) {
      if (!key) return { status: 'none' };
      if (puzzleCache?.key !== key || clock() >= puzzleCache.until) {
        const entry = { key, until: Infinity, data: readPuzzles(key) };
        puzzleCache = entry;
        entry.data.then(d => { entry.until = clock() + (d.status === 'ok' ? FRESH : RETRY); });
      }
      return puzzleCache.data;
    },
  };
}
