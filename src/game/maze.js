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

  const between = [];
  for (let r = 1; r < SIDE - 1; r++) {
    for (let c = 1; c < SIDE - 1; c++) if ((r + c) % 2 && !floor[at(r, c)]) between.push(at(r, c));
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

// Which wall to draw: the walls next to it as bits, up 1, right 2, down 4, left 8.
export function wallShape(floor, row, col) {
  const wall = (r, c) => r >= 0 && c >= 0 && r < SIDE && c < SIDE && !floor[at(r, c)];
  return STEPS.reduce((bits, [dr, dc], i) => bits | (wall(row + dr, col + dc) ? 1 << i : 0), 0);
}
