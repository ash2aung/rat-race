import '@fontsource/jersey-15/latin.css';
import './style.css';
import { CHEESE_TO_WIN, STEP_MS } from './game/match.js';
import { RaceView } from './game/view.js';
import { COUNTDOWN_MS, Host, cleanName } from './net/host.js';
import { CODE_LENGTH, cleanCode, joinRoom, openRoom } from './net/online.js';
import { Board, COLOURS, COLOUR_NAMES, loadArt, portrait } from './ui/board.js';
import { Input } from './ui/input.js';
import { isMuted, setMuted, sounds } from './ui/sound.js';

const $ = (id) => document.getElementById(id);
const app = $('app');
const board = new Board($('board'));
const input = new Input($('pad'), () => app.dataset.screen === 'race' && $('result').hidden);

let host = null; // the room, if it's running in this browser
let link = null; // where this player's moves go
let network = null; // whatever has to be closed on the way out
let room = null; // the last thing the host said about the room
let view = null;
let goAt = 0;
let nextStep = 0;
let counted = null;

function screen(name) {
  app.dataset.screen = name;
  for (const section of app.children) section.hidden = section.dataset.for !== name;
  if (name === 'race') resize();
  else input.clear();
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

function hostGame(options) {
  host = new Host(options);
  // Straight back into this page, but never in the middle of the host's own work.
  const mine = { local: true, send: (data) => queueMicrotask(() => hear(data)) };
  const id = host.join(mine, myName());
  link = { send: (data) => host?.receive(id, data) };
}

async function make() {
  busy(true, 'Setting up a game…');
  try {
    const opened = await openRoom((guestLink, name) => {
      const id = host ? host.join(guestLink, name) : -1;
      if (id === -1) return null;
      return { receive: (data) => host?.receive(id, data), leave: () => host?.leave(id) };
    });
    network = opened;
    hostGame({ code: opened.code });
    busy(false);
  } catch (error) {
    busy(false);
    say('menu-status', error.message, true);
  }
}

async function join(code) {
  if (code.length !== CODE_LENGTH) return say('menu-status', `A game code is ${CODE_LENGTH} letters.`, true);
  busy(true, 'Looking for the game…');
  try {
    link = network = await joinRoom(code, myName(), {
      onData: hear,
      onLost: () => home('The game closed, or the connection to it dropped.'),
    });
    busy(false, 'Joining…');
  } catch (error) {
    busy(false);
    say('menu-status', error.message, true);
  }
}

function home(message = '') {
  host?.close();
  network?.close();
  host = link = network = room = view = null;
  history.replaceState(null, '', location.pathname);
  screen('menu');
  say('menu-status', message, !!message);
}

// ---- what the host says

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
    if (app.dataset.screen === 'menu') {
      say('menu-status');
      if (host && !room.code) return host.start();
      screen('lobby');
    }
    showRoom();
  }
  if (message.t === 'race') {
    view = new RaceView(message.you, message.racers, (bytes) => link?.send(bytes));
  }
  if (message.t === 'left' && view) {
    if (message.bot) view.racers[message.id] = { name: 'Bot', bot: true };
    else {
      view.racers[message.id] = null;
      view.leave(message.id);
    }
    showScores();
  }
}

function hearPacket(bytes) {
  const packet = view?.receive(bytes);
  if (!packet) return;
  if (packet.type === 'start') {
    board.show(view);
    goAt = performance.now() + COUNTDOWN_MS;
    counted = null;
    $('result').hidden = true;
    input.clear();
    showScores();
    screen('race');
  }
  if (packet.type === 'cheese') (packet.id === view.you ? sounds.cheese : sounds.theirs)();
  if (packet.type === 'cheese' || packet.type === 'win') showScores();
  if (packet.type === 'win') showResult(packet.id);
}

// ---- what's on the page

function showRoom() {
  if (!room) return;
  $('lobby-code').textContent = room.code ?? '';
  $('seats').replaceChildren(
    ...room.seats.map((seat, id) => {
      const item = el('li', seat ? 'seat' : 'seat is-empty');
      const rat = el('canvas');
      portrait(rat, id);
      const name = seat ? seat.name + (id === room.you ? ' (you)' : '') : room.bots ? 'Bot' : 'Empty';
      item.append(rat, el('b', '', name), el('span', '', seat?.wins ? `${seat.wins} won` : ''));
      return item;
    }),
  );
  $('bots').checked = room.bots;
  $('bots-row').hidden = $('start').hidden = !host;
  $('start').disabled = $('again').disabled = !host?.canStart;
  const waiting = room.racing ? 'A race is on. You run in the next one.' : 'Waiting for the host to start.';
  say('lobby-status', host ? (host.canStart || room.racing ? '' : 'You need one more player, or bots.') : waiting);
  $('again').hidden = !host;
  say('result-status', host ? '' : 'Waiting for the host to start another.');
}

function showScores() {
  $('scores').replaceChildren(
    ...view.racers.flatMap((racer, id) => {
      if (!racer) return [];
      const item = el('li', id === view.you ? 'score is-you' : 'score');
      item.style.setProperty('--rat', COLOURS[id]);
      const rat = el('canvas');
      portrait(rat, id);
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
  portrait($('result-rat'), id);
  $('result-title').textContent = won ? 'You win!' : `${racer.bot ? `The ${COLOUR_NAMES[id].toLowerCase()} bot` : racer.name} wins`;
  $('to-lobby').textContent = room?.code ? 'Back to the lobby' : 'Back to the menu';
  $('result').hidden = false;
  showRoom();
  // Not at once: a key held at the finish shouldn't press it.
  setTimeout(() => !$('result').hidden && host && $('again').focus({ preventScroll: true }), 600);
}

function resize() {
  const stage = $('stage').getBoundingClientRect();
  const upright = matchMedia('(max-width: 900px) and (orientation: portrait)').matches;
  const below = upright ? document.querySelector('.controls').offsetHeight + 28 : 16;
  const top = upright ? stage.top + scrollY : 12;
  board.fit(Math.max(168, Math.min(stage.width - 8, innerHeight - top - below)));
}

// ---- the race

let last = performance.now();
function frame(now) {
  const dt = Math.min(now - last, 100);
  last = now;
  if (app.dataset.screen === 'race' && view?.ready) {
    const left = goAt - now;
    const count = left > 0 ? String(Math.ceil(left / 1000)) : left > -600 ? 'Go!' : '';
    if (count !== counted) {
      counted = count;
      $('count').textContent = count;
      if (count) sounds[count === 'Go!' ? 'go' : 'count']();
    }
    if (left <= 0 && now >= nextStep && view.winner === null && input.step((dir) => view.step(dir))) {
      nextStep = Math.max(nextStep + STEP_MS, now + STEP_MS / 2);
    }
    board.draw(now, dt);
  }
  requestAnimationFrame(frame);
}

// ---- controls

$('make').addEventListener('click', make);
$('solo').addEventListener('click', () => hostGame({}));
$('name-form').addEventListener('submit', (e) => e.preventDefault());
$('join-form').addEventListener('submit', (e) => {
  e.preventDefault();
  join(cleanCode($('code').value));
});
$('start').addEventListener('click', () => host?.start());
$('again').addEventListener('click', () => host?.start());
$('bots').addEventListener('change', (e) => host?.setBots(e.target.checked));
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
const showMute = () => ($('mute').textContent = isMuted() ? 'Sound off' : 'Sound on');
$('mute').addEventListener('click', () => {
  setMuted(!isMuted());
  showMute();
});
// Closing the tab tells the others, so nobody waits for a rat that isn't coming.
addEventListener('pagehide', () => {
  host?.close();
  network?.close();
});
addEventListener('pageshow', (e) => e.persisted && location.reload());
addEventListener('resize', () => app.dataset.screen === 'race' && resize());

window.__ratRace = () => view; // for test/four-players.mjs

showMute();
$('name').value = localStorage.getItem('rat-race:name') ?? '';
$('code').value = cleanCode(new URLSearchParams(location.search).get('game'));
await loadArt();
requestAnimationFrame(frame);
