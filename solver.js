const SIZE = 9;
function n() { return null; }
const raw = [
  [n(), n(), n(), n(), n(), n(), n(), n(), n()],
  [n(), n(), n(), 1, 1, 1, n(), n(), n()],
  [n(), n(), 1, 1, 1, 1, 1, n(), n()],
  [n(), 1, 1, 1, 1, 1, 1, 1, n()],
  [n(), 1, 1, 1, 1, 0, 1, 1, n()],
  [n(), 1, 1, 1, 1, 1, 1, 1, n()],
  [n(), n(), 1, 1, 1, 1, 1, n(), n()],
  [n(), n(), n(), 1, 1, 1, n(), n(), n()],
  [n(), n(), n(), n(), n(), n(), n(), n(), n()],
];
const idxToPos = [], posToIdx = Array.from({ length: SIZE }, _ => Array(SIZE).fill(-1));
(function () {
  let id = 0;
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    if (raw[y][x] !== null) { idxToPos[id] = [x, y]; posToIdx[y][x] = id++; }
  }
})();
const PEGS = 37;
const DIR = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const MOVES = [];
for (let i = 0; i < PEGS; i++) {
  const [x, y] = idxToPos[i];
  for (const [dX, dY] of DIR) {
    const ox = x + dX, oy = y + dY, tx = x + 2 * dX, ty = y + 2 * dY;
    if (ox < 0 || ox >= SIZE || tx < 0 || tx >= SIZE || oy < 0 || oy >= SIZE || ty < 0 || ty >= SIZE) continue;
    const over = posToIdx[oy][ox], to = posToIdx[ty][tx];
    if (over < 0 || to < 0) continue;
    MOVES.push({ from: 1n << BigInt(i), over: 1n << BigInt(over), to: 1n << BigInt(to) });
  }
}
const transforms = [];
(function () {
  function map(f) {
    const t = [];
    for (let i = 0; i < PEGS; i++) {
      const [x, y] = idxToPos[i]; const [nx, ny] = f(x, y); t[i] = posToIdx[ny][nx];
    }
    transforms.push(t);
  }
  const rot90 = (x, y) => [SIZE - 1 - y, x];
  const rot180 = (x, y) => [SIZE - 1 - x, SIZE - 1 - y];
  const rot270 = (x, y) => [y, SIZE - 1 - x];
  const mir = (x, y) => [SIZE - 1 - x, y];
  map((x, y) => [x, y]); map(rot90); map(rot180); map(rot270);
  map(mir); map((x, y) => rot90(...mir(x, y))); map((x, y) => rot180(...mir(x, y)));
  map((x, y) => rot270(...mir(x, y)));
})();
function canon(b) {
  let best = b;
  for (const tbl of transforms) {
    let v = 0n;
    for (let i = 0; i < PEGS; i++) if (b & (1n << BigInt(i))) v |= 1n << BigInt(tbl[i]);
    if (v < best) best = v;
  }
  return best;
}
function popcnt(b) { let c = 0n; for (; b; b &= b - 1n) c++; return Number(c); }
let INIT = 0n; for (let i = 0; i < PEGS; i++) INIT |= 1n << BigInt(i);
INIT &= ~(1n << BigInt(posToIdx[4][5]));
self.onmessage = e => { if (e.data.cmd === 'start') solve(); };
function solve() {
  const stack = [{ bits: INIT, path: [] }], seen = new Set();
  let sols = 0, step = 0;
  while (stack.length) {
    const { bits, path } = stack.pop();
    const key = canon(bits).toString();

    // Workerからメインスレッドに進行状況を送信
    self.postMessage({ type: 'debug', data: { step, stackLength: stack.length } });

    if (seen.has(key)) continue;
    seen.add(key);
    if (popcnt(bits) === 1) {
      sols++;
      self.postMessage({
        type: 'solution',
        data: [...path, bits].map(b => b.toString())
      });
      if (sols >= 10) break;
      continue;
    }
    for (const m of MOVES) {
      if ((bits & m.from) && (bits & m.over) && !(bits & m.to)) {
        const nxt = bits ^ (m.from | m.over | m.to);
        stack.push({ bits: nxt, path: [...path, bits] });
        self.postMessage({ type: 'move', data: nxt.toString() }); // 途中経過を送信
      }
    }
    step++;
    if (!(step & 0x3fff)) {
      self.postMessage({ type: 'progress', data: step / 400000 });
    }
  }
  self.postMessage({ type: 'done', data: sols });
}
