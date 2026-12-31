// The room, run in the browser of whoever made it. Everyone else is a link to send to; the host's
// own player is one too, so nobody is a special case and playing alone needs no network at all.
import { botPause, botStep } from '../game/bot.js';
import { Match } from '../game/match.js';
import { decode, encodeCheese, encodeMove, encodeStart, encodeWin } from '../game/protocol.js';

export const SEATS = 4;
export const COUNTDOWN_MS = 3000;
const QUIET_MS = 12000; // a guest this quiet has gone
const PING_MS = 2500;

export const cleanName = (name) =>
  (typeof name === 'string' ? name : '').replace(/[\p{C}\s]+/gu, ' ').trim().slice(0, 12) || 'Rat';

export class Host {
  constructor({ code = null, bots = true, now = () => performance.now(), random = Math.random, matchOptions = {} } = {}) {
    Object.assign(this, { code, bots, now, random, matchOptions });
    this.seats = Array(SEATS).fill(null);
    this.wins = Array(SEATS).fill(0);
    this.match = null;
    this.raceNumber = 0;
    this.botTimers = new Map();
    this.lastPing = now();
    this.pinger = setInterval(() => this.ping(), PING_MS);
  }

  // Seats a player and returns their number, or -1 if there's no room.
  join(link, name) {
    const id = this.seats.indexOf(null);
    if (id === -1) {
      link.send(JSON.stringify({ t: 'full' }));
      return -1;
    }
    this.seats[id] = { name: cleanName(name), link, heard: this.now(), racing: false };
    this.wins[id] = 0;
    this.tellRoom();
    return id;
  }

  leave(id) {
    const seat = this.seats[id];
    if (!seat) return;
    this.seats[id] = null;
    this.wins[id] = 0;
    if (this.match && seat.racing) {
      if (this.bots) this.driveBot(id);
      else this.match.leave(id);
      this.toRacers(JSON.stringify({ t: 'left', id, bot: this.bots }));
    }
    this.tellRoom();
  }

  setBots(on) {
    if (this.match) return;
    this.bots = !!on;
    this.tellRoom();
  }

  get canStart() {
    return !this.match && (this.bots || this.seats.filter(Boolean).length > 1);
  }

  start() {
    if (!this.canStart) return;
    this.raceNumber += 1;
    const racers = this.seats.map((seat) => (seat ? { name: seat.name } : this.bots ? { name: 'Bot', bot: true } : null));
    this.match = new Match(racers.map(Boolean), { random: this.random, ...this.matchOptions });
    this.startsAt = this.now() + COUNTDOWN_MS;
    const start = encodeStart(this.match.floor, this.match.cheese, this.raceNumber);
    this.seats.forEach((seat, you) => {
      if (!seat) return;
      seat.racing = true;
      seat.link.send(JSON.stringify({ t: 'race', you, racers }));
      seat.link.send(start);
    });
    racers.forEach((racer, id) => racer?.bot && this.driveBot(id, COUNTDOWN_MS));
    this.tellRoom();
  }

  driveBot(id, wait = 0) {
    this.botTimers.set(id, setTimeout(() => {
      if (!this.match) return;
      const step = botStep(this.match, id);
      if (step) this.play(id, step.row, step.col);
      if (this.match) this.driveBot(id);
    }, wait + botPause(this.random)));
  }

  // Anything a seated player's browser sends. None of it is trusted.
  receive(id, data) {
    const seat = this.seats[id];
    if (!seat) return;
    seat.heard = this.now();
    if (typeof data === 'string') return;
    const packet = decode(data);
    if (packet?.type !== 'move' || packet.id !== id || !seat.racing || !this.match) return;
    if (packet.race !== (this.raceNumber & 1)) return;
    this.play(id, packet.row, packet.col);
  }

  play(id, row, col) {
    const { match, raceNumber } = this;
    const result = this.now() < this.startsAt ? 'no' : match.move(id, row, col, this.now());
    if (result === 'no') {
      const rat = match.rats[id];
      if (rat) this.seats[id]?.link.send(encodeMove(id, rat.row, rat.col, raceNumber));
    } else if (result === 'move') {
      this.toRacers(encodeMove(id, row, col, raceNumber));
    } else if (result === 'cheese') {
      this.toRacers(encodeCheese(id, row, col, match.cheese, raceNumber));
    } else {
      this.toRacers(encodeWin(id, row, col, raceNumber));
      this.wins[id] += 1;
      this.finish();
    }
  }

  finish() {
    this.match = null;
    this.botTimers.forEach(clearTimeout);
    this.botTimers.clear();
    this.seats.forEach((seat) => seat && (seat.racing = false));
    this.tellRoom();
  }

  toRacers(data) {
    this.seats.forEach((seat) => seat?.racing && seat.link.send(data));
  }

  tellRoom() {
    const seats = this.seats.map((seat, id) => seat && { name: seat.name, wins: this.wins[id] });
    this.seats.forEach((seat, you) =>
      seat?.link.send(JSON.stringify({ t: 'room', code: this.code, you, seats, bots: this.bots, racing: !!this.match })),
    );
  }

  ping() {
    const now = this.now();
    // If this page was asleep, the silence was ours: start listening afresh.
    const slept = now - this.lastPing > PING_MS * 2;
    this.lastPing = now;
    this.seats.forEach((seat, id) => {
      if (!seat || seat.link.local) return;
      if (slept) seat.heard = now;
      if (now - seat.heard > QUIET_MS) {
        seat.link.close?.();
        this.leave(id);
      } else {
        seat.link.send('{"t":"ping"}');
      }
    });
  }

  close() {
    clearInterval(this.pinger);
    this.botTimers.forEach(clearTimeout);
    this.match = null;
    this.seats.forEach((seat) => seat?.link.close?.());
    this.seats.fill(null);
  }
}
