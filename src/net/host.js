// A room: who's in it, and the race they're running. On Cloudflare each game code has one of these
// (server/worker.js). Playing alone, it runs in the page. Either way a player is a link to send to,
// and everything a player does arrives through receive().
import { botPause, botStep } from '../game/bot.js';
import { cleanLook } from '../game/look.js';
import { Match } from '../game/match.js';
import { decode, encodeCat, encodeCaught, encodeCheese, encodeMove, encodeStart, encodeWin } from '../game/protocol.js';

export const SEATS = 4;
export const SETTING_COUNT = 6; // as many as src/ui/scene.js draws
export const COUNTDOWN_MS = 3000;
const PING_MS = 4000;
const QUIET_MS = 15000; // a player this quiet has lost the connection
// A seat waits this long for its player to come back: a phone hangs up when you switch to another
// app to send someone the code.
const AWAY_MS = 90000;
const AWAY_RACING_MS = 15000;
const IDLE_MS = 30 * 60000; // a room nobody has touched

export const cleanName = (name) =>
  (typeof name === 'string' ? name : '').replace(/[\p{C}\s]+/gu, ' ').trim().slice(0, 12) || 'Rat';

export class Host {
  constructor({ code = null, now = () => performance.now(), random = Math.random, matchOptions = {}, onEmpty = () => {} } = {}) {
    Object.assign(this, { code, now, random, matchOptions, onEmpty });
    this.seats = Array(SEATS).fill(null); // { name, bot } or { name, look, token, link, heard, away, racing, since }
    this.wins = Array(SEATS).fill(0);
    this.leader = -1; // who can start races: whoever has been here longest
    this.cat = true;
    this.match = null;
    this.raceNumber = 0;
    this.settings = []; // still to come before any is played again
    this.joins = 0;
    this.timers = new Map();
    this.lastPing = this.touched = now();
    this.pinger = setInterval(() => this.ping(), PING_MS);
  }

  // Seats a player and returns their number, or -1 if there's no room. Someone new takes an empty
  // seat, or else a bot's. Someone who lost the connection gets their own seat back.
  join(link, name, token = null, look = null) {
    const mine = token ? this.seats.findIndex((seat) => seat && !seat.bot && seat.token === token) : -1;
    if (mine !== -1) {
      const seat = this.seats[mine];
      seat.link?.close?.();
      Object.assign(seat, { link, away: null, heard: this.now() });
      this.tellRoom();
      if (this.match && seat.racing) this.sendRace(mine);
      return mine;
    }
    let id = this.seats.indexOf(null);
    if (id === -1) id = this.seats.findIndex((seat) => seat.bot);
    if (id === -1) return -1;
    this.seats[id] = { name: cleanName(name), look: cleanLook(look), token, link, heard: this.now(), away: null, racing: false, since: this.joins++ };
    this.wins[id] = 0;
    this.touched = this.now();
    if (this.leader === -1) this.leader = id;
    this.tellRoom();
    return id;
  }

  // The connection dropped. The seat waits; see ping().
  dropped(id, link) {
    const seat = this.seats[id];
    if (!seat || seat.link !== link) return;
    seat.link = null;
    seat.away = this.now();
    this.tellRoom();
  }

  leave(id) {
    const seat = this.seats[id];
    if (!seat) return;
    this.seats[id] = null;
    this.wins[id] = 0;
    const people = this.seats.flatMap((s, i) => (s && !s.bot ? [i] : []));
    if (!people.length) {
      this.close();
      return this.onEmpty();
    }
    if (id === this.leader) this.leader = people.reduce((a, b) => (this.seats[a].since < this.seats[b].since ? a : b));
    if (this.match && seat.racing) {
      this.match.leave(id);
      this.toRacers(JSON.stringify({ t: 'left', id }));
      if (this.match.running.length < 2) {
        this.toRacers('{"t":"alone"}');
        this.finish();
        return;
      }
    }
    this.tellRoom();
  }

  get canStart() {
    return !this.match && this.seats.filter(Boolean).length > 1;
  }

  // Anything a player's browser sends. None of it is trusted.
  receive(id, data) {
    const seat = this.seats[id];
    if (!seat || seat.bot) return;
    seat.heard = this.now();
    if (typeof data === 'string') return this.order(id, data);
    const packet = decode(data);
    if (packet?.type !== 'move' || packet.id !== id || !seat.racing || !this.match) return;
    if (packet.race !== (this.raceNumber & 1)) return;
    this.play(id, packet.row, packet.col);
  }

  order(id, text) {
    let order;
    try {
      order = JSON.parse(text);
    } catch {
      return;
    }
    if (order?.t === 'pong') return;
    this.touched = this.now();
    if (order?.t === 'bye') return this.leave(id);
    if (order?.t === 'look') {
      // Any time: a race under way keeps the look it started with.
      this.seats[id].look = cleanLook(order.look) ?? this.seats[id].look;
      return this.tellRoom();
    }
    if (id !== this.leader || this.match) return;
    if (order?.t === 'start') return this.start();
    if (order?.t === 'cat') this.cat = !!order.on;
    if (order?.t === 'bot' && Number.isInteger(order.seat) && order.seat >= 0 && order.seat < SEATS) {
      const seat = this.seats[order.seat];
      if (seat && !seat.bot) return;
      this.seats[order.seat] = order.on ? { name: 'Bot', bot: true, racing: false } : null;
      this.wins[order.seat] = 0;
    }
    this.tellRoom();
  }

  start() {
    if (!this.canStart) return;
    this.raceNumber += 1;
    this.racers = this.seats.map((seat) => seat && { name: seat.name, look: seat.look, ...(seat.bot && { bot: true }) });
    this.match = new Match(this.racers.map(Boolean), { random: this.random, cat: this.cat, ...this.matchOptions });
    this.startsAt = this.now() + COUNTDOWN_MS;
    this.setting = this.nextSetting();
    this.seats.forEach((seat, id) => {
      if (!seat) return;
      seat.racing = true;
      if (seat.bot) this.driveBot(id, COUNTDOWN_MS);
      else this.sendRace(id);
    });
    if (this.match.cat) this.driveCat(COUNTDOWN_MS);
    this.tellRoom();
  }

  nextSetting() {
    if (!this.settings.length) {
      // Never the same one twice running, even as the pack is reshuffled.
      this.settings = [...Array(SETTING_COUNT).keys()].filter((n) => n !== this.setting);
    }
    return this.settings.splice(Math.floor(this.random() * this.settings.length), 1)[0];
  }

  // The race from the start, then what has changed since.
  sendRace(id) {
    const { match, raceNumber } = this;
    const link = this.seats[id].link;
    if (!link) return;
    const wait = Math.max(0, Math.round(this.startsAt - this.now()));
    link.send(JSON.stringify({ t: 'race', you: id, racers: this.racers.map((r, i) => match.rats[i] && r), wait }));
    link.send(encodeStart(match.floor, match.cheese, raceNumber, this.setting));
    if (match.cat) link.send(encodeCat(match.cat, raceNumber));
    if (!wait) {
      const rats = match.rats.map((r) => r && [r.row, r.col, r.score, Math.max(0, Math.round(r.outUntil - this.now()))]);
      link.send(JSON.stringify({ t: 'sync', rats, drops: match.drops, seen: match.seen.join('') }));
    }
  }

  driveBot(id, wait = 0) {
    this.timers.set(id, setTimeout(() => {
      if (!this.match) return;
      const step = this.now() < this.match.rats[id].outUntil ? null : botStep(this.match, id);
      if (step) this.play(id, step.row, step.col);
      if (this.match) this.driveBot(id);
    }, wait + botPause(this.random)));
  }

  driveCat(wait) {
    this.timers.set('cat', setTimeout(() => {
      if (!this.match) return;
      const { wait: next, caught } = this.match.catTurn(this.now());
      this.toRacers(encodeCat(this.match.cat, this.raceNumber));
      if (caught !== null) this.tellCaught(caught);
      this.driveCat(next);
    }, wait));
  }

  tellCaught(id) {
    const { row, col } = this.match.rats[id];
    this.toRacers(encodeCaught(id, row, col, this.match.dropped, this.raceNumber));
  }

  play(id, row, col) {
    const { match, raceNumber } = this;
    const result = this.now() < this.startsAt ? 'no' : match.move(id, row, col, this.now());
    if (result === 'caught') {
      this.toRacers(encodeCat(match.cat, raceNumber));
      this.tellCaught(id);
    }
    if (result === 'no' || result === 'caught') {
      // Every move is answered, with where the rat is now.
      const rat = match.rats[id];
      if (rat) this.seats[id]?.link?.send(encodeMove(id, rat.row, rat.col, raceNumber));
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
    this.touched = this.now();
    this.timers.forEach(clearTimeout);
    this.timers.clear();
    this.seats.forEach((seat) => seat && (seat.racing = false));
    this.tellRoom();
  }

  toRacers(data) {
    this.seats.forEach((seat) => seat?.racing && seat.link?.send(data));
  }

  tellRoom() {
    const seats = this.seats.map((seat, id) => seat && { name: seat.name, look: seat.look, wins: this.wins[id], bot: !!seat.bot, away: !!seat.away });
    const { code, leader, cat } = this;
    this.seats.forEach((seat, you) =>
      seat?.link?.send(JSON.stringify({ t: 'room', code, you, leader, seats, cat, racing: !!this.match })),
    );
  }

  ping() {
    const now = this.now();
    // If this was asleep, the silence was ours: start listening afresh.
    const slept = now - this.lastPing > PING_MS * 2;
    this.lastPing = now;
    if (this.code && now - this.touched > IDLE_MS && !this.match) {
      this.close();
      return this.onEmpty();
    }
    this.seats.forEach((seat, id) => {
      if (!seat || seat.bot || seat.link?.local) return;
      if (seat.away !== null) {
        if (now - seat.away > (this.match && seat.racing ? AWAY_RACING_MS : AWAY_MS)) this.leave(id);
        return;
      }
      if (slept) seat.heard = now;
      if (now - seat.heard > QUIET_MS) {
        const { link } = seat;
        this.dropped(id, link);
        link.close?.();
      } else {
        seat.link.send('{"t":"ping"}');
      }
    });
  }

  close() {
    clearInterval(this.pinger);
    this.timers.forEach(clearTimeout);
    this.match = null;
    const links = this.seats.flatMap((seat) => seat?.link ?? []);
    this.seats.fill(null);
    links.forEach((link) => link.close?.());
  }
}
