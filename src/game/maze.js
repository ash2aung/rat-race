// The maze, after the original game's MazeBuilder: carve with a randomized depth-first walk, then
// knock some walls out so there are loops.
//
// Two changes from the Java version. The side is 21, not 20: the walk moves two squares at a time,
// so an odd side gives every rat the same kind of corner and no doubled walls at two of the edges.
// And only a wall between two paths can be knocked out, so no floor square is ever sealed off (in
// the original, a cheese could land in one nobody could reach).
export const SIDE = 21;
export const CORNERS = [[1, 1], [1, SIDE - 2], [SIDE - 2, 1], [SIDE - 2, SIDE - 2]];
export const DIRS = { up: [-1, 0], right: [0, 1], down: [1, 0], left: [0, -1] };
const STEPS = Object.values(DIRS);
const EXTRA_GAPS = 26;
const LANDMARK_SPOTS = [5, 7, 9, 11, 13, 15]; // clear of the corners, and of each other's way round


export const at = (row, col) => row * SIDE + col;

export function buildMaze(random = Math.random) {
  const floor = new Uint8Array(SIDE * SIDE);
  const pick = (list) => list[Math.floor(random() * list.length)];
  const inside = (r, c) => r > 0 && c > 0 && r < SIDE - 1 && c < SIDE - 1;

  const stack = [[1, 1]];
  floor[at(1, 1)] = 1;
  while (stack.length) {
    const [r, c] = stack[stack.length - 1];
    const next = STEPS.filter(([dr, dc]) => inside(r + 2 * dr, c + 2 * dc) && !floor[at(r + 2 * dr, c + 2 * dc)]);
    if (!next.length) {
      stack.pop();
      continue;
    }
    const [dr, dc] = pick(next);
    floor[at(r + dr, c + dc)] = 1;
    floor[at(r + 2 * dr, c + 2 * dc)] = 1;
    stack.push([r + 2 * dr, c + 2 * dc]);
  }

  // Both ways out of every corner are open, so nobody starts in a longer dead end than the others.
  for (const [r, c] of CORNERS) {
    floor[at(r === 1 ? 2 : r - 1, c)] = 1;
    floor[at(r, c === 1 ? 2 : c - 1)] = 1;
  }

  // One or two landmarks: a block three squares a side with a way all round it.
  const solid = new Set();
  const middles = [];
  for (let tries = 0, want = random() < 0.35 ? 1 : 2; tries < 30 && middles.length < want; tries++) {
    const [r, c] = [pick(LANDMARK_SPOTS), pick(LANDMARK_SPOTS)];
    if (middles.some(([a, b]) => Math.abs(a - r) < 6 && Math.abs(b - c) < 6)) continue;
    middles.push([r, c]);
    for (let i = -2; i <= 2; i++) {
      for (let j = -2; j <= 2; j++) {
        const block = Math.max(Math.abs(i), Math.abs(j)) < 2;
        floor[at(r + i, c + j)] = block ? 0 : 1;
        if (block) solid.add(at(r + i, c + j));
      }
    }
  }

  // And up to three clearings, where four paths open into one space.
  for (let n = Math.floor(random() * 4); n > 0; n--) {
    const [r, c] = [4 + 2 * Math.floor(random() * 7), 4 + 2 * Math.floor(random() * 7)];
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) if (!solid.has(at(r + i, c + j))) floor[at(r + i, c + j)] = 1;
  }

  const between = [];
  for (let r = 1; r < SIDE - 1; r++) {
    for (let c = 1; c < SIDE - 1; c++) if ((r + c) % 2 && !floor[at(r, c)] && !solid.has(at(r, c))) between.push(at(r, c));
  }
  for (let i = 0; i < EXTRA_GAPS && between.length; i++) {
    const n = Math.floor(random() * between.length);
    floor[between.splice(n, 1)[0]] = 1;
  }

  // A rat sitting in its corner mustn't shut anyone out of the squares beyond it, so with all four
  // corners taken there is still a way to everywhere.
  for (;;) {
    const open = floor.slice();
    for (const [r, c] of CORNERS) open[at(r, c)] = 0;
    const reached = distances(open, 1, 3);
    const joins = between.filter((i) => !floor[i] && [1, SIDE].some((d) => open[i - d] && open[i + d] && reached[i - d] < 0 !== reached[i + d] < 0));
    if (!joins.length) return floor;
    floor[pick(joins)] = 1;
  }
}

// Steps from a square to every square, -1 where there's no way.
export function distances(floor, row, col) {
  const dist = new Int16Array(SIDE * SIDE).fill(-1);
  const queue = [at(row, col)];
  dist[queue[0]] = 0;
  for (let i = 0; i < queue.length; i++) {
    for (const d of [-SIDE, 1, SIDE, -1]) {
      const to = queue[i] + d;
      if (!floor[to] || dist[to] !== -1) continue;
      dist[to] = dist[queue[i]] + 1;
      queue.push(to);
    }
  }
  return dist;
}

// Somewhere for the next cheese that's about as far from every rat, and close to none of them.
export function placeCheese(floor, rats, random = Math.random, drops = []) {
  const maps = rats.map(({ row, col }) => distances(floor, row, col));
  const spots = [];
  for (let i = 0; i < floor.length; i++) {
    if (!floor[i] || drops.some((d) => at(d.row, d.col) === i)) continue;
    const away = maps.map((m) => m[i]);
    const near = Math.min(...away);
    if (near < 1) continue;
    spots.push({ i, near, spread: Math.max(...away) - near });
  }
  const far = spots.filter((s) => s.near >= 11);
  const fair = (far.length ? far : spots).sort((a, b) => a.spread - b.spread).slice(0, 12);
  const { i } = fair[Math.floor(random() * fair.length)];
  return { row: Math.floor(i / SIDE), col: i % SIDE };
}
