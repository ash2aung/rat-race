import '@fontsource/jersey-15/latin.css';
import './style.css';
import { CHEESE_TO_WIN, STEP_MS } from './game/match.js';
import { RaceView } from './game/view.js';
import { CODE_LENGTH, cleanCode } from './net/code.js';
import { Host, cleanName } from './net/host.js';
import { enter } from './net/online.js';
import { Board, COLOURS, COLOUR_NAMES, loadArt, lookOf, portrait } from './ui/board.js';
import { SETTINGS } from './ui/scene.js';
import { Input } from './ui/input.js';
import { drawMini } from './ui/mini.js';
import { Poster } from './ui/poster.js';
import { isMuted, setMuted, sounds } from './ui/sound.js';
import { Wardrobe } from './ui/wardrobe.js';

const $ = (id) => document.getElementById(id);
const app = $('app');
const board = new Board($('board'));
const poster = new Poster($('poster'));
const wardrobe = new Wardrobe((look) => {
  showLook(look);
  tell({ t: 'look', look });
});
const input = new Input($('pad'), () => app.dataset.screen === 'race' && $('result').hidden);

let link = null; // where this player's moves and choices go
let room = null; // the last thing we heard about the room
let view = null;
let goAt = 0;
let nextStep = 0;
let counted = null;
let chasing = false;
let close = localStorage.getItem('rat-race:whole') !== '1'; // on a phone: near your rat, or the whole maze
let refocus = null; // the seat whose button was just pressed

function screen(name) {
  app.dataset.screen = name;
  for (const section of app.children) section.hidden = section.dataset.for !== name;
  if (name === 'race') resize();
  if (name === 'menu') poster.fit();
  else input.clear();
  wardrobe.open(name === 'wardrobe');
}

function say(id, text = '', error = false) {
  $(id).textContent = text;
  $(id).classList.toggle('is-error', error);
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

// ---- coming and going

const myName = () => {
  localStorage.setItem('rat-race:name', $('name').value.trim());
  return cleanName($('name').value);
};

function busy(on, message = '') {
  for (const control of document.querySelectorAll('.menu button, .menu input')) control.disabled = on;
  say('menu-status', message);
}

// A room in this page, with a bot in every other seat.
function alone() {
  const host = new Host();
  // Straight back into this page, but never in the middle of the room's own work.
  const mine = { local: true, send: (data) => queueMicrotask(() => link && hear(data)) };
  link = { send: (data) => host.receive(0, data), close: () => host.close() };
  host.join(mine, myName(), null, wardrobe.look);
  for (const seat of [1, 2, 3]) tell({ t: 'bot', seat, on: true });
  tell({ t: 'start' });
}

const tell = (order) => link?.send(JSON.stringify(order));

async function online(code) {
  busy(true, code ? 'Looking for the game…' : 'Setting up a game…');
  try {
    link = await enter(code, myName(), wardrobe.look, {
      onData: hear,
      onGap: (on) => ($('gap').hidden = !on),
      onLost: () => home('The connection to the game dropped.'),
    });
    busy(false);
  } catch (error) {
    busy(false);
    say('menu-status', error.message, true);
  }
}

function join(code) {
  if (code.length !== CODE_LENGTH) return say('menu-status', `A game code is ${CODE_LENGTH} letters.`, true);
  online(code);
}

function home(message = '') {
  link?.close();
  link = room = view = null;
  $('gap').hidden = true;
  history.replaceState(null, '', location.pathname);
  screen('menu');
  say('menu-status', message, !!message);
}

// ---- what the room says

function hear(data) {
  if (typeof data !== 'string') return hearPacket(data);
  let message;
  try {
    message = JSON.parse(data);
  } catch {
    return;
  }
  if (message.t === 'room') {
    room = message;
    if (app.dataset.screen === 'menu' && room.code) {
      say('menu-status');
      $('lobby-note').textContent = '';
      screen('lobby');
    }
    showRoom();
  }
  if (message.t === 'race') {
    view = new RaceView(message.you, message.racers, (bytes) => link?.send(bytes));
    goAt = performance.now() + (message.wait || -1000);
  }
  if (message.t === 'sync' && view?.ready) {
    view.sync(message);
    board.show(view);
    showScores();
  }
  if (message.t === 'left' && view) {
    view.racers[message.id] = null;
    view.leave(message.id);
    showScores();
  }
  if (message.t === 'alone') {
    $('lobby-note').textContent = 'Everyone else left, so that race is over.';
    screen('lobby');
  }
}

function hearPacket(bytes) {
  const packet = view?.receive(bytes);
  if (!packet) return;
  if (packet.type === 'start') {
    board.show(view);
    const { name, page } = SETTINGS[view.setting % SETTINGS.length];
    $('place').textContent = name;
    document.documentElement.style.setProperty('--page', page);
    counted = null;
    $('result').hidden = true;
    input.clear();
    showScores();
    screen('race');
  }
  if (packet.type === 'cheese') (packet.id === view.you ? sounds.cheese : sounds.theirs)();
  if (packet.type === 'cat' && packet.mode === 'chase' && !chasing) sounds.hiss();
  if (packet.type === 'cat') chasing = packet.mode === 'chase';
  if (packet.type === 'caught') {
    sounds.caught();
    if (packet.id === view.you) input.clear();
    showScores();
  }
  if (packet.type === 'cheese' || packet.type === 'win') showScores();
  if (packet.type === 'win') showResult(packet.id);
}

// ---- what's on the page

function showRoom() {
  if (!room) return;
  const leading = room.you === room.leader;
  const filled = room.seats.filter(Boolean).length;
  $('lobby-code').textContent = room.code ?? '';
  $('seats').replaceChildren(
    ...room.seats.map((seat, id) => {
      const item = el('li', seat ? 'seat' : 'seat is-empty');
      const rat = el('canvas');
      portrait(rat, lookOf(seat, id));
      const name = !seat ? 'Empty' : seat.bot ? `${COLOUR_NAMES[id]} bot` : seat.name + (id === room.you ? ' (you)' : '');
      item.append(rat, el('b', '', name));
      const note = seat?.away ? 'reconnecting…' : seat?.wins ? `${seat.wins} won` : '';
      if (note) item.append(el('span', '', note));
      if (leading && !room.racing && (!seat || seat.bot)) {
        const button = el('button', 'btn btn--small', seat ? 'Remove' : 'Add a bot');
        button.setAttribute('aria-label', seat ? `Remove the ${COLOUR_NAMES[id].toLowerCase()} bot` : `Add a bot as ${COLOUR_NAMES[id].toLowerCase()}`);
        button.dataset.seat = id;
        button.addEventListener('click', () => {
          tell({ t: 'bot', seat: id, on: !seat });
          refocus = id;
        });
        item.append(button);
      }
      return item;
    }),
  );
  if (refocus !== null) $('seats').querySelector(`[data-seat='${refocus}']`)?.focus();
  refocus = null;
  $('cat').checked = room.cat;
  $('cat').disabled = !leading || room.racing;
  $('start').hidden = $('again').hidden = !leading;
  $('start').disabled = $('again').disabled = room.racing || filled < 2;
  $('start').textContent = filled < 2 ? 'Start the race' : `Start with ${filled} rats`;
  const boss = room.seats[room.leader]?.name;
  say('lobby-status', room.racing ? 'A race is on. You run in the next one.' : !leading ? `Waiting for ${boss} to start.` : filled < 2 ? 'Wait for someone to join, or add a bot.' : '');
  say('result-status', leading ? '' : `Waiting for ${boss} to start another.`);
}

function showScores() {
  $('scores').replaceChildren(
    ...view.racers.flatMap((racer, id) => {
      if (!racer) return [];
      const item = el('li', id === view.you ? 'score is-you' : 'score');
      item.style.setProperty('--rat', COLOURS[id]);
      const rat = el('canvas');
      portrait(rat, lookOf(racer, id));
      const pips = el('span', 'pips');
      const score = view.rats?.[id]?.score ?? 0;
      pips.setAttribute('role', 'img');
      pips.setAttribute('aria-label', `${score} of ${CHEESE_TO_WIN} cheeses`);
      for (let i = 0; i < CHEESE_TO_WIN; i++) {
        const pip = el('img', i < score ? 'is-won' : '');
        pip.src = `${import.meta.env.BASE_URL}art/cheese.png`;
        pip.alt = '';
        pips.append(pip);
      }
      const name = el('b', '', id === view.you ? 'You' : racer.bot ? COLOUR_NAMES[id] : racer.name);
      if (racer.bot) name.append(el('span', 'long', ' bot'));
      item.append(rat, name, pips);
      return [item];
    }),
  );
}

function showResult(id) {
  const won = id === view.you;
  (won ? sounds.win : sounds.lose)();
  input.clear();
  const racer = view.racers[id];
  portrait($('result-rat'), lookOf(racer, id));
  $('result-title').textContent = won ? 'You win!' : `${racer.bot ? `The ${COLOUR_NAMES[id].toLowerCase()} bot` : racer.name} wins`;
  $('to-lobby').textContent = room?.code ? 'Back to the lobby' : 'Back to the menu';
  $('result').hidden = false;
  showRoom();
  // Not at once: a key held at the finish shouldn't press it.
  setTimeout(() => !$('result').hidden && !$('again').hidden && $('again').focus({ preventScroll: true }), 600);
}

function showLook(look) {
  poster.wear(look);
  for (const canvas of document.querySelectorAll('.my-rat')) portrait(canvas, look, 1, false, true);
}

const SQUARE = 30; // how big a square is on a phone, up close
const onPhone = () => getComputedStyle($('mini')).display !== 'none'; // style.css knows which screens are

function resize() {
  const stage = $('stage').getBoundingClientRect();
  if (onPhone()) {
    board.fit(stage.width - 8, stage.height - 8, close ? SQUARE : 0);
    $('stage').style.setProperty('--board', `${Math.min(stage.width, stage.height)}px`);
    $('mini').setAttribute('aria-label', close ? 'Show the whole maze' : 'Show the maze up close');
    return;
  }
  const upright = matchMedia('(max-width: 900px) and (orientation: portrait)').matches;
  const below = upright ? document.querySelector('.controls').offsetHeight + 28 : 16;
  const top = upright ? stage.top + scrollY : 12;
  const size = Math.max(168, Math.min(stage.width - 8, innerHeight - top - below));
  board.fit(size, size);
  $('stage').style.setProperty('--board', board.canvas.style.width);
}

// ---- the race

let last = performance.now();
function frame(now) {
  const dt = Math.min(now - last, 100);
  last = now;
  if (app.dataset.screen === 'race' && view?.ready) {
    const left = goAt - now;
    const me = view.rats[view.you];
    const caught = me && me.outUntil - now > me.outFor - 1200;
    const count = left > 0 ? String(Math.ceil(left / 1000)) : left > -600 ? 'Go!' : caught ? 'Caught!' : '';
    if (count !== counted) {
      counted = count;
      $('count').textContent = count;
      $('place').hidden = left <= 0;
      $('count').classList.toggle('is-word', !!caught);
      if (count && !caught) sounds[count === 'Go!' ? 'go' : 'count']();
    }
    if (left <= 0 && now >= nextStep && view.winner === null && input.step(now, (dir, turn) => view.step(dir, turn))) {
      // Kept to the beat while walking, whatever the screen's own rate.
      nextStep = (now - nextStep < STEP_MS / 4 ? nextStep : now) + STEP_MS;
    }
    board.draw(now, dt);
    if ($('mini').offsetParent) drawMini($('mini').firstChild, view, board, now);
  }
  if (app.dataset.screen === 'menu') poster.draw(now, dt);
  requestAnimationFrame(frame);
}

// ---- controls

$('make').addEventListener('click', () => online(null));
$('solo').addEventListener('click', alone);
let from = 'menu';
for (const button of document.querySelectorAll('.dress-open')) {
  button.addEventListener('click', () => {
    from = app.dataset.screen;
    screen('wardrobe');
    $('wardrobe-title').focus();
  });
}
$('dressed').addEventListener('click', () => {
  screen(link ? 'lobby' : 'menu');
  document.querySelector(`[data-for='${from}'] .dress-open`).focus();
});
$('shuffle').addEventListener('click', () => wardrobe.shuffle());
$('name-form').addEventListener('submit', (e) => e.preventDefault());
$('join-form').addEventListener('submit', (e) => {
  e.preventDefault();
  join(cleanCode($('code').value));
});
$('start').addEventListener('click', () => {
  $('lobby-note').textContent = '';
  tell({ t: 'start' });
});
$('again').addEventListener('click', () => tell({ t: 'start' }));
$('cat').addEventListener('change', (e) => tell({ t: 'cat', on: e.target.checked }));
$('to-lobby').addEventListener('click', () => (room?.code ? screen('lobby') : home()));
for (const button of document.querySelectorAll('.leave')) button.addEventListener('click', () => home());
$('share').addEventListener('click', async () => {
  const url = `${location.origin}${location.pathname}?game=${room.code}`;
  if (navigator.share && matchMedia('(pointer: coarse)').matches) {
    navigator.share({ title: 'Rat Race', url }).catch(() => {});
    return;
  }
  try {
    await navigator.clipboard.writeText(url);
    $('share').textContent = 'Link copied';
  } catch {
    $('share').textContent = url;
  }
  setTimeout(() => ($('share').textContent = 'Copy the link'), 2500);
});
$('mini').addEventListener('click', () => {
  close = !close;
  localStorage.setItem('rat-race:whole', close ? '0' : '1');
  resize();
});
const showMute = () => ($('mute').textContent = isMuted() ? 'Sound off' : 'Sound on');
$('mute').addEventListener('click', () => {
  setMuted(!isMuted());
  showMute();
});
// Closing the tab tells the others, so nobody waits for a rat that isn't coming.
addEventListener('pagehide', () => link?.close());
addEventListener('pageshow', (e) => e.persisted && location.reload());
addEventListener('resize', () => {
  if (app.dataset.screen === 'race') resize();
  if (app.dataset.screen === 'menu') poster.fit();
});

window.__ratRace = () => view; // for test/four-players.mjs
window.__ratRaceDrop = () => link?.drop?.();

showMute();
$('name').value = localStorage.getItem('rat-race:name') ?? '';
const showName = () => (poster.name = $('name').value.trim());
$('name').addEventListener('input', showName);
showName();
$('code').value = cleanCode(new URLSearchParams(location.search).get('game'));
await Promise.all([loadArt(), document.fonts.load("20px 'Jersey 15'")]);
wardrobe.start();
poster.fit();
requestAnimationFrame(frame);
