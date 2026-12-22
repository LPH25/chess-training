// The training content. Edit texts, links and ideas here without touching the program.

const L = 'https://lichess.org';
const learn = n => `${L}/learn#/${n}`;
const puzzles = theme => (theme ? `${L}/training/${theme}` : `${L}/training`);
const PRACTICE = {
  mates1: `${L}/practice/checkmates/practicestnampiececheckmatesi/BJy6fEDf`,
  patterns1: `${L}/practice/checkmates/practicestnamcheckmatepatternsi/fE4k21MW`,
  patterns2: `${L}/practice/checkmates/practicestnamcheckmatepatternsii/8yadFPpU`,
  pin: `${L}/practice/fundamental-tactics/practicestnamthepin/9ogFv8Ac`,
  skewer: `${L}/practice/fundamental-tactics/practicestnamtheskewer/tuoBxVE5`,
  fork: `${L}/practice/fundamental-tactics/practicestnamthefork/Qj281y1p`,
  discovered: `${L}/practice/fundamental-tactics/practicestnamdiscoveredattacks/MnsJEWnI`,
  keySquares: `${L}/practice/pawn-endgames/practicestnamkeysquares/xebrDvFe`,
  opposition: `${L}/practice/pawn-endgames/practicestnamopposition/A4ujYOer`,
  rookEndings: `${L}/practice/rook-endgames/practicestnambasicrookendgames/pqUSUw8Y`,
};
const COMPUTER = `${L}/#ai`;
const PEOPLE = `${L}/#hook`;
const link = (url, label = 'Open in Lichess') => ({ url, label });

export const STAGES = [
  {
    number: 1, name: 'See the board', weeks: 4,
    goal: 'Notice what every piece attacks, and stop giving pieces away.',
    check: {
      text: 'Solve 10 puzzles from the mate-in-one or hanging-piece sets. You need 8.',
      links: [link(puzzles('mateIn1'), 'Mate in one'), link(puzzles('hangingPiece'), 'Hanging pieces')],
      solvedLabel: 'Puzzles solved out of 10', max: 10, need: 8,
      confirmLabel: 'In each of my last 3 games, I lost no more than one piece for free',
    },
    ideas: [
      { key: 'value', name: 'What each piece is worth', lesson: [link(learn(17))], practice: puzzles('hangingPiece'),
        tip: 'Pawn 1, knight 3, bishop 3, rook 5, queen 9. Before you trade, compare what you give with what you get.',
        why: 'Knowing the values tells you which trades are good.' },
      { key: 'capture', name: 'Capturing', lesson: [link(learn(7))], practice: puzzles('hangingPiece'),
        tip: 'Each turn, look for every capture you could make before you choose a move.',
        why: 'Free pieces appear in almost every beginner game. You want to be the one who takes them.' },
      { key: 'protect', name: 'Protecting your pieces', lesson: [link(learn(8))], practice: puzzles('hangingPiece'),
        tip: 'Before you let go of a piece, ask: can anything take it here?',
        why: 'Many early games are lost by leaving pieces undefended.' },
      { key: 'combat', name: 'Attack and defence together', lesson: [link(learn(9))], practice: puzzles('oneMove'),
        tip: 'Count attackers and defenders on a square. More attackers than defenders usually means it can be taken.',
        why: 'Counting shows whether a capture is safe before you play it.' },
      { key: 'mate1', name: 'Checkmate in one move', lesson: [link(learn(12))], practice: puzzles('mateIn1'),
        tip: 'Find every check first. Then ask: can the king move, can the check be blocked, can the piece be taken?',
        why: 'Seeing the finishing move turns a good position into a win.' },
      { key: 'castle', name: 'Castling and stalemate', lesson: [link(learn(14), 'Castling'), link(learn(16), 'Stalemate')], practice: puzzles('mateIn1'),
        tip: 'Castle early to hide your king. When you are far ahead, make sure your opponent still has a legal move.',
        why: 'One keeps your king safe. The other stops you throwing away a win.' },
    ],
  },
  {
    number: 2, name: 'Finish games', weeks: 4,
    goal: 'Turn a winning position into checkmate, and start games sensibly.',
    check: {
      text: 'Complete the basic checkmates practice, then play the computer. You need 2 wins in this stage; earlier ones count.',
      links: [link(PRACTICE.mates1, 'Basic checkmates'), link(COMPUTER, 'Play the computer')],
      solvedLabel: 'Games won against the computer in this stage', max: 99, need: 2,
      confirmLabel: 'I completed the basic checkmates practice',
    },
    ideas: [
      { key: 'queenrook', name: 'Checkmate with queen or rook', lesson: [link(PRACTICE.mates1)], practice: puzzles('mateIn1'),
        tip: 'Use the queen or rook to shrink the king\'s space, then bring your own king to help.',
        why: 'This is how most won games actually end.' },
      { key: 'backrank', name: 'Back-rank checkmate', lesson: [link(PRACTICE.patterns1)], practice: puzzles('backRankMate'),
        tip: 'A king stuck behind its own pawns can be mated by a rook or queen on the last row. Give your own king an escape square.',
        why: 'It is one of the most common finishes, for you and against you.' },
      { key: 'patterns', name: 'Common checkmate patterns', lesson: [link(PRACTICE.patterns2)], practice: puzzles('mateIn2'),
        tip: 'Do not rush. Look at the final picture and remember which squares the king could not use.',
        why: 'Patterns you recognise are much faster than patterns you calculate.' },
      { key: 'develop', name: 'Opening habit: bring pieces out', lesson: [link(COMPUTER, 'Play the computer')], practice: puzzles('opening'),
        tip: 'Play only the first 10 moves, twice. Move a different knight or bishop each time instead of moving one piece again and again.',
        why: 'More pieces in play means more chances and more defenders.' },
      { key: 'kingsafe', name: 'Opening habit: castle early', lesson: [link(COMPUTER, 'Play the computer')], practice: puzzles('exposedKing'),
        tip: 'Play only the first 10 moves, twice. Try to castle by move 8 each time.',
        why: 'A king in the middle is the easiest target on the board.' },
      { key: 'centre', name: 'Opening habit: control the centre', lesson: [link(COMPUTER, 'Play the computer')], practice: puzzles('opening'),
        tip: 'Play only the first 10 moves, twice. Start with a centre pawn and aim your pieces at the four middle squares.',
        why: 'Pieces near the centre reach more squares.' },
    ],
  },
  {
    number: 3, name: 'Win material', weeks: 8,
    goal: 'Spot simple tactics, and notice what your opponent is planning.',
    check: {
      text: 'Solve 20 puzzles spread across forks, pins and skewers. You need 14.',
      links: [link(puzzles('fork'), 'Forks'), link(puzzles('pin'), 'Pins'), link(puzzles('skewer'), 'Skewers')],
      solvedLabel: 'Puzzles solved out of 20', max: 20, need: 14,
      confirmLabel: 'I found a fork, pin or skewer in one of my own games',
    },
    ideas: [
      { key: 'fork', name: 'Forks', lesson: [link(PRACTICE.fork)], practice: puzzles('fork'),
        tip: 'One piece attacks two things at once. Knights are especially good at it.',
        why: 'Your opponent can only save one of them.' },
      { key: 'pin', name: 'Pins', lesson: [link(PRACTICE.pin)], practice: puzzles('pin'),
        tip: 'A pinned piece cannot move without exposing something more valuable behind it. Attack it again.',
        why: 'A piece that cannot move is easy to win.' },
      { key: 'skewer', name: 'Skewers', lesson: [link(PRACTICE.skewer)], practice: puzzles('skewer'),
        tip: 'Like a pin in reverse: the valuable piece is in front, and when it moves you take what is behind.',
        why: 'Look for a king and another piece on the same line.' },
      { key: 'discovered', name: 'Discovered attacks', lesson: [link(PRACTICE.discovered)], practice: puzzles('discoveredAttack'),
        tip: 'Move one piece out of the way so the piece behind it attacks.',
        why: 'You make two threats with one move.' },
      { key: 'trapped', name: 'Trapped pieces', lesson: [link(puzzles('trappedPiece'))], practice: puzzles('trappedPiece'),
        tip: 'Do these first few very slowly. Look for an enemy piece with no safe square left, then attack it.',
        why: 'Greedy pieces far from home often cannot get back.' },
      { key: 'threats', name: 'What does my opponent threaten?', lesson: [link(puzzles('defensiveMove'))], practice: puzzles('defensiveMove'),
        tip: 'Do these first few very slowly. Before each move, say what your opponent would play if you did nothing.',
        why: 'This one question prevents more losses than any opening.' },
    ],
  },
  {
    number: 4, name: 'Play and review', weeks: null,
    goal: 'Play slow games, learn from your own mistakes, and add basic endings.',
    check: null, ideas: null,
  },
];

export const CAUSES = {
  piece: 'Lost a piece for free',
  tactic: 'Missed a tactic',
  opening: 'Weak opening',
  ending: 'Weak ending',
};

const task = (id, minutes, text, links, more = {}) => ({ id, minutes, text, links, input: null, idea: null, tip: null, ...more });
const mixed = (id, minutes) => task(id, minutes, 'Mixed puzzles', [link(puzzles(''))], { input: 'puzzles' });
/** `swap` marks the task that makes way for practice on a weak theme. */
const easy = () => task('opt', 15, 'Easy puzzles: set the difficulty to an easier level', [link(puzzles(''))], { input: 'puzzles', swap: true });

// Lichess puzzle themes that may be suggested as extra practice, and the first stage where they make sense.
const PRACTISABLE = [
  ['hangingPiece', 'hanging pieces', 1], ['mate', 'checkmates', 1],
  ['backRankMate', 'back-rank checkmates', 2], ['opening', 'openings', 2], ['exposedKing', 'exposed kings', 2],
  ['fork', 'forks', 3], ['pin', 'pins', 3], ['skewer', 'skewers', 3], ['discoveredAttack', 'discovered attacks', 3],
  ['trappedPiece', 'trapped pieces', 3], ['defensiveMove', 'defensive moves', 3],
  ['capturingDefender', 'capturing the defender', 4], ['deflection', 'deflection', 4],
  ['pawnEndgame', 'pawn endings', 4], ['rookEndgame', 'rook endings', 4],
];
const MIN_TRIES = 10;
const themeLink = (theme, stage) => puzzles(theme === 'mate' && stage === 1 ? 'mateIn1' : theme);

/** Themes you can mark as weak at this stage. */
export const themesFor = stage => PRACTISABLE.filter(([, , from]) => from <= stage).map(([key, name]) => ({ key, name }));
/** Up to 3 themes where you do worse than your own overall level, weakest first. `performance` allows for puzzle difficulty. */
export function weakThemes(history, stage) {
  if (history.status !== 'ok') return [];
  return PRACTISABLE.filter(([, , from]) => from <= stage)
    .map(([theme, name]) => ({ ...history.themes.find(t => t.theme === theme), name, url: themeLink(theme, stage) }))
    .filter(t => t.total >= MIN_TRIES && t.performance < history.performance)
    .sort((a, b) => a.performance - b.performance).slice(0, 3);
}
/** The optional task for one weak theme, or null if the theme is unknown. */
export function practiceTask(theme, stage) {
  const found = PRACTISABLE.find(([t]) => t === theme);
  return found ? task('opt', 15, `Extra practice: ${found[1]}`, [link(themeLink(theme, stage))],
    { input: 'puzzles', tip: 'This is one of your weak themes. Go slowly and aim to be right.' }) : null;
}

function opponent(stage) {
  if (stage === 1) return { text: 'Play the computer at level 1', links: [link(COMPUTER)] };
  if (stage === 2) return { text: 'Play the computer. Go up one level after a win', links: [link(COMPUTER)] };
  return { text: 'Play a game: a person if you feel ready, otherwise the computer', links: [link(PEOPLE, 'Play a person'), link(COMPUTER, 'Play the computer')] };
}
function gameTask(id, minutes, stage) {
  const o = opponent(stage);
  return task(id, minutes, o.text, o.links, { input: 'game' });
}
const lostQuestion = id => task(id, 10, 'Go back through the game: where did I lose a piece for free?', [link(`${L}/`, 'Open Lichess')], { tip: 'Count the pieces you lost without getting anything back, then mark the number under the game.' });

const lessonSession = idea => ({
  title: idea.name, why: idea.why,
  core: [
    task('core1', 10, `Lesson: ${idea.name.toLowerCase()}`, idea.lesson, { tip: idea.tip }),
    task('core2', 20, 'Practise it with puzzles', [link(idea.practice)], { input: 'puzzles', idea: idea.key }),
  ],
  optional: easy(),
});
const recapSession = idea => ({
  title: `More practice: ${idea.name.toLowerCase()}`,
  why: 'Coming back to an idea soon after learning it helps it stick.',
  core: [
    task('core1', 5, 'Recap: say the idea out loud, then redo one example', idea.lesson, { tip: idea.tip }),
    task('core2', 25, 'Puzzles on the same idea', [link(idea.practice)], { input: 'puzzles', idea: idea.key }),
  ],
  optional: task('opt', 15, 'Replay the puzzles you missed', [link(`${L}/training/dashboard/30`, 'Puzzle dashboard')]),
});
const gameSession = stage => ({
  title: 'Play and look back', why: 'Games show which ideas you really use.',
  core: [gameTask('core1', 20, stage), lostQuestion('core2')],
  optional: { ...gameTask('opt', 15, stage), text: 'Play a second game' },
});
const mixedAndGame = stage => ({
  title: 'Mixed puzzles and a game', why: 'Mixed puzzles do not tell you what to look for, just like a real game.',
  core: [mixed('core1', 10), gameTask('core2', 20, stage)],
  optional: { ...lostQuestion('opt'), minutes: 15 },
});
const mixedSession = () => ({
  title: 'Mixed puzzles', why: 'A lighter day. Go slowly and aim to be right, not fast.',
  core: [mixed('core1', 15), task('core2', 15, 'More mixed puzzles, or replay ones you missed', [link(puzzles(''), 'Puzzles'), link(`${L}/training/dashboard/30`, 'Puzzle dashboard')], { input: 'puzzles' })],
  optional: easy(),
});
const checkSession = stage => ({
  title: 'Stage check', why: 'This shows whether you are ready for the next stage. There is no penalty for needing longer.',
  core: [task('core1', 30, stage.check.text, stage.check.links)],
  optional: null, check: stage.check,
});

const THEMES = [['fork', 'forks'], ['pin', 'pins'], ['skewer', 'skewers'], ['discoveredAttack', 'discovered attacks'],
  ['trappedPiece', 'trapped pieces'], ['capturingDefender', 'capturing the defender'], ['deflection', 'deflection'], ['mateIn2', 'mate in two']];
const slowGame = () => ({
  title: 'Slow game', why: 'Time to think is what lets you use what you have learned.',
  core: [task('core1', 45, 'Play one 15+10 game. Before each move, ask what your opponent threatens', [link(PEOPLE, 'Play a person'), link(COMPUTER, 'Play the computer')], { input: 'game' })],
  optional: null,
});
const reviewSession = () => ({
  title: 'Review your game', why: 'Your own mistakes are the best lessons you will get.',
  core: [
    task('core1', 15, 'Go through your last game on your own and find 1 or 2 key mistakes', [link(`${L}/`, 'Open Lichess')]),
    task('core2', 15, 'Ask Lichess for a computer analysis, compare, and pick the main trouble', [link(`${L}/`, 'Open Lichess')], { input: 'review' }),
  ],
  optional: mixed('opt', 15),
});
const tacticsSession = ([theme, name]) => ({
  title: `Tactics: ${name}`, why: 'Short, regular tactics practice keeps your eyes sharp.',
  core: [
    task('core1', 20, `Puzzles: ${name}`, [link(puzzles(theme))], { input: 'puzzles' }), mixed('core2', 10),
  ],
  optional: easy(),
});
function endingTask(id, minutes, week) {
  const [name, url] = week > 8 ? ['basic rook endings', PRACTICE.rookEndings]
    : week % 2 ? ['pawn endings, key squares', PRACTICE.keySquares] : ['pawn endings, opposition', PRACTICE.opposition];
  return task(id, minutes, `Lesson: ${name}`, [link(url)]);
}
function focusSession(focus, week) {
  const extra = (title, core) => ({ title: `Extra: ${title}`, why: 'This was your most common trouble in the last four weeks.', core, optional: easy() });
  if (focus === 'ending') return extra('endings', [endingTask('core1', 15, week), task('core2', 15, 'Ending puzzles', [link(puzzles('endgame'))], { input: 'puzzles' })]);
  if (focus === 'piece') return extra('keeping pieces safe', [task('core1', 20, 'Puzzles: hanging pieces', [link(puzzles('hangingPiece'))], { input: 'puzzles' }), task('core2', 10, 'Puzzles: defensive moves', [link(puzzles('defensiveMove'))], { input: 'puzzles' })]);
  if (focus === 'opening') return extra('openings', [task('core1', 15, 'Play the first 10 moves twice: bring pieces out, castle, control the centre', [link(COMPUTER)]), task('core2', 15, 'Opening puzzles', [link(puzzles('opening'))], { input: 'puzzles' })]);
  return extra('tactics', [task('core1', 20, 'Puzzles: short tactics', [link(puzzles('short'))], { input: 'puzzles' }), mixed('core2', 10)]);
}

export const isLightWeek = week => week % 4 === 0;

/** The five sessions of a week. `extra` is an idea key for a repeat week; `focus` is a stage 4 cause. */
export function weekSessions({ stage, week, extra = null, focus = null }) {
  const s = STAGES[stage - 1];
  if (stage === 4) {
    if (isLightWeek(week)) return [mixedSession(), slowGame(), reviewSession(), mixedSession(), slowGame()];
    const theme = THEMES[(week - 1) % THEMES.length];
    const second = focus ? focusSession(focus, week) : {
      title: 'Tactics and endings', why: 'Endings are where small advantages become wins.',
      core: [mixed('core1', 15), endingTask('core2', 15, week)], optional: easy(),
    };
    return [tacticsSession(theme), second, slowGame(), reviewSession(), slowGame()];
  }
  if (extra) {
    const idea = s.ideas.find(i => i.key === extra);
    return [lessonSession(idea), recapSession(idea), gameSession(stage), recapSession(idea), checkSession(s)];
  }
  if (isLightWeek(week)) return [gameSession(stage), mixedSession(), gameSession(stage), mixedSession(), checkSession(s)];
  const teaching = (week - 1) - Math.floor((week - 1) / 4); // teaching weeks before this one
  const a = s.ideas[(teaching * 2) % s.ideas.length];
  const b = s.ideas[(teaching * 2 + 1) % s.ideas.length];
  return [lessonSession(a), recapSession(a), gameSession(stage), lessonSession(b), mixedAndGame(stage)];
}
