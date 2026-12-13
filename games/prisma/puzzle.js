/** A tube is an array of colour indices, from the bottom up. */
const CAPACITY = 4;
const opening = [[3,3,1,0],[4,4,2,2],[5,5,0,3],[2,2,1,1],[0,0,4,4],[1,3,5,5],[],[]];

const pure = tube => tube.every(c => c === tube[0]);
export const complete = tube => tube.length === CAPACITY && pure(tube);
export const isWon = board => board.every(t => !t.length || complete(t));

export function amount(board, from, to) {
  const a = board[from], b = board[to];
  if (!a?.length || !b || a === b || b.length >= CAPACITY) return 0;
  const color = a[a.length - 1];
  if (b.length && color !== b[b.length - 1]) return 0;
  let n = 1;
  while (n < CAPACITY - b.length && n < a.length && a[a.length - n - 1] === color) n++;
  return n;
}

export function pour(board, from, to) {
  const n = amount(board, from, to);
  if (!n) return null;
  const next = board.slice();
  next[from] = board[from].slice(0, -n);
  next[to] = board[to].concat(board[from].slice(-n));
  return next;
}

// Empty tubes are interchangeable. Moving one pure colour into an empty
// tube is legal for the player, but doesn't change the underlying puzzle.
function moves(board) {
  const options = [];
  const empty = board.findIndex(t => !t.length);
  for (let from = 0; from < board.length; from++) {
    const a = board[from];
    if (!a.length || complete(a)) continue;
    const solid = pure(a);
    for (let to = 0; to < board.length; to++) {
      const b = board[to];
      if (!b.length && (solid || to !== empty)) continue;
      const n = amount(board, from, to);
      if (!n) continue;
      const clears = n === a.length;
      const exposes = clears || a[a.length - n - 1] !== a[a.length - 1];
      const score = (b.length ? 16 : 0) + (clears ? 8 : 0) +
        (exposes ? 6 : -16) + (b.length && pure(b) ? 4 : 0) + n;
      options.push([from, to, score]);
    }
  }
  return options.sort((a,b) => b[2] - a[2]);
}

export const hasMoves = board => moves(board).length > 0;

// Use a canonical key so permuting entire tubes cannot create search loops.
// Generation uses only a node budget, keeping a seed stable across devices.
function solve(board, budget, deadline = Infinity) {
  const visited = new Set();
  const path = [];
  function search(state) {
    if (isWon(state)) return true;
    if (path.length >= 96 || budget <= 0 || Date.now() >= deadline) return false;
    const key = state.map(t => t.join('')).sort().join('|');
    if (visited.has(key)) return false;
    visited.add(key);
    budget--;
    for (const [from,to] of moves(state)) {
      path.push([from,to]);
      if (search(pour(state,from,to))) return true;
      path.pop();
      if (budget <= 0 || Date.now() >= deadline) break;
    }
    return false;
  }
  return search(board) ? path : null;
}

export function hint(board) {
  return solve(board, 4500, Date.now() + 42)?.[0] ?? null;
}

function shuffler(level, variant) {
  let seed = Math.imul(level, 0x9e3779b1) ^ Math.imul(variant, 0x85ebca77);
  return function shuffle(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const j = Math.floor(seed / 4294967296 * (i + 1));
      [arr[i],arr[j]] = [arr[j],arr[i]];
    }
    return arr;
  };
}

export function generate(level, variant = 0) {
  if (level === 1 && variant === 0) {
    const board = opening.map(t => t.slice());
    return {board, solution: solve(board, 3000)};
  }
  const shuffle = shuffler(level, variant);
  const count = level < 9 ? 6 : level < 16 ? 7 : 8;
  const colors = Array.from({length: count}, (_, i) => i);
  // Start with several double bands, then gradually increase the number
  // of independent single units. Each colour always contributes four units.
  const pairs = Math.max(0, 10 - level, count === 7 ? 12 - level : 0, count === 8 ? 18 - level : 0);
  let trials = 0;
  for (let attempt = 0; attempt < 160 && trials < 5; attempt++) {
    const tokens = shuffle([...colors, ...colors]);
    const doubles = tokens.slice(0, pairs);
    const singles = shuffle(tokens.slice(pairs).flatMap(c => [c,c]));
    const board = [];
    let left = pairs;
    for (let i = 0; i < count; i++) {
      const num = Math.ceil(left / (count - i));
      left -= num;
      const bands = [];
      for (let j = 0; j < num; j++) {
        const c = doubles.pop();
        bands.push([c,c]);
      }
      while (bands.length < CAPACITY - num) bands.push([singles.pop()]);
      shuffle(bands);
      if (bands.some((b, j) => j && b[0] === bands[j-1][0])) break;
      board.push(bands.flat());
    }
    if (board.length !== count) continue;
    shuffle(board).push([], []);
    trials++;
    const solution = solve(board, 750);
    if (solution) return {board,solution};
  }

  // Bounded fallback. A cyclic shift of the top halves can always be
  // unwound through a single empty tube, even if all trials were rejected.
  shuffle(colors);
  const board = colors.map((c,i) => {
    const next = colors[(i+1) % count];
    return [c,c,next,next];
  });
  board.push([], []);
  const solution = [[0,count]];
  for (let i = count - 1; i > 0; i--) solution.push([i,(i+1) % count]);
  solution.push([count,1]);
  return {board,solution};
}
