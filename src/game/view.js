// One race, as a player sees it. Your own steps show at once; the host's answers settle them.
import { CORNERS, SIDE, at } from './maze.js';
import { OUT_EMPTY_MS, OUT_MS } from './match.js';
import { decode, encodeMove } from './protocol.js';

const LOST_MS = 2000; // a step unanswered this long never arrived

function face(thing, row, col) {
  if (row !== thing.row) thing.facing = row > thing.row ? 'down' : 'up';
  else if (col !== thing.col) thing.facing = col > thing.col ? 'right' : 'left';
}

// Moves something to a square, facing the way it went.
function turn(thing, row, col) {
  face(thing, row, col);
  thing.row = row;
  thing.col = col;
}

export class RaceView {
  constructor(you, racers, send) {
    this.you = you;
    this.racers = racers;
    this.send = send;
    this.ready = false;
  }

  // Takes one packet from the host. Returns it decoded, or null if it wasn't for this race.
  receive(bytes) {
    const p = decode(bytes);
    if (!p) return null;
    if (p.type === 'start') {
      this.race = p.race;
      this.floor = p.floor;
      this.setting = p.setting;
      this.cheese = p.cheese;
      this.drops = [];
      this.seen = new Uint8Array(SIDE * SIDE);
      this.pending = [];
      this.winner = null;
      this.cat = null;
      this.rats = this.racers.map((racer, id) => {
        if (!racer) return null;
        const [row, col] = CORNERS[id];
        return { id, row, col, score: 0, facing: row === 1 ? 'down' : 'up', shown: { row, col }, outUntil: -Infinity, outFor: 0 };
      });
      this.rats.forEach((rat) => rat && this.look(rat.row, rat.col));
      this.ready = true;
      return p;
    }
    if (!this.ready || p.race !== this.race) return null;
    if (p.type === 'cat') {
      this.cat ??= { row: p.row, col: p.col, facing: 'down', shown: { row: p.row, col: p.col } };
      turn(this.cat, p.row, p.col);
      this.cat.mode = p.mode;
      return p;
    }
    const rat = this.rats[p.id];
    if (!rat) return null;
    if (p.type === 'caught') {
      Object.assign(rat, { row: p.row, col: p.col, facing: 'down', shown: { row: p.row, col: p.col }, outFor: p.drop ? OUT_MS : OUT_EMPTY_MS });
      rat.outUntil = performance.now() + rat.outFor;
      if (p.drop) {
        this.drops.push(p.drop);
        rat.score -= 1;
      }
      this.look(p.row, p.col);
      return p;
    }
    this.put(rat, p.row, p.col);
    if (p.type === 'cheese' || p.type === 'win') rat.score += 1;
    if (p.type === 'cheese') {
      this.cheese = p.cheese; // the same one still, if this was a dropped one
      this.drops = this.drops.filter((d) => d.row !== p.row || d.col !== p.col);
    }
    if (p.type === 'win') this.winner = p.id;

    // The host answers every one of your steps, in order, with where that left you: a yes names the
    // step's own square, a no names another. Whatever is still unanswered goes back on top.
    if (p.id === this.you) {
      const yes = this.pending.findIndex((step) => step.row === p.row && step.col === p.col);
      this.pending.splice(0, Math.max(yes, 0) + 1);
      this.pending = this.pending.filter((step) => performance.now() - step.at < LOST_MS);
      for (const step of this.pending) if (this.canEnter(rat, step.row, step.col)) this.put(rat, step.row, step.col);
    }
    return p;
  }

  put(rat, row, col) {
    turn(rat, row, col);
    this.look(row, col);
  }

  look(row, col) {
    for (let r = row - 1; r <= row + 1; r++) for (let c = col - 1; c <= col + 1; c++) this.seen[at(r, c)] = 1;
  }

  // Catches up with a race already under way: coming back after the connection dropped.
  sync({ rats, seen, drops }) {
    this.drops = drops;
    this.seen = Uint8Array.from(seen, Number);
    rats.forEach((now, id) => {
      const rat = this.rats[id];
      if (!now || !rat) return this.leave(id);
      const [row, col, score, out] = now;
      Object.assign(rat, { row, col, score, shown: { row, col }, outUntil: performance.now() + out, outFor: out });
    });
  }

  leave(id) {
    if (this.rats) this.rats[id] = null;
  }

  canEnter(rat, row, col) {
    return (
      Math.abs(rat.row - row) + Math.abs(rat.col - col) === 1 &&
      !!this.floor[at(row, col)] &&
      !this.rats.some((r) => r && r !== rat && r.row === row && r.col === col)
    );
  }

  // True if you moved. If you couldn't, turn says whether to face that way anyway.
  step([dr, dc], turn = false) {
    const rat = this.rats[this.you];
    if (!rat || this.winner !== null || performance.now() < rat.outUntil) return false;
    const [row, col] = [rat.row + dr, rat.col + dc];
    if (!this.canEnter(rat, row, col)) {
      if (turn) face(rat, row, col);
      return false;
    }
    this.put(rat, row, col);
    this.pending.push({ row, col, at: performance.now() });
    this.send(encodeMove(this.you, row, col, this.race));
    return true;
  }
}
