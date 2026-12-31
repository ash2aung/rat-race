// Finding each other by a game code, and passing messages between the browsers.
//
// The website is only files, so the messages go through a public MQTT relay over a secure
// WebSocket. That works between any two networks, including ones that keep devices apart. The relay
// is open to everyone, so what goes through it is encrypted with a key made from the game code, and
// the room's address there is a hash of the code. Four letters is no real secret; this only keeps
// names and moves from lying in the open.
import { connect } from './mqtt.js';

// Four busy rats are about 90 messages a second from the host. HiveMQ's relay passed 120 a second
// without losing any; EMQX's drops everything past the first hundred, so it can't stand in.
const RELAYS = ['wss://broker.hivemq.com:8884/mqtt'];
const LETTERS = 'BCDFGHJKLMNPQRSTVWXZ'; // no vowels, so no code spells anything
export const CODE_LENGTH = 4;
const ID = 8; // bytes in a guest's id
const ANSWER_MS = 5000;
const QUIET_MS = 30000;
const BYE = '{"t":"bye"}';
const FULL = '{"t":"full"}';

export const cleanCode = (text) =>
  [...String(text ?? '').toUpperCase()].filter((c) => LETTERS.includes(c)).join('').slice(0, CODE_LENGTH);

const random = (n) => crypto.getRandomValues(new Uint8Array(n));
const hex = (bytes) => Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');

export class NetError extends Error {}
const NO_RELAY = "Couldn't reach the server that connects players. Check your connection and try again.";

// Runs async jobs one at a time, so messages keep their order through the encryption.
function inOrder() {
  let last = Promise.resolve();
  return (job) => (last = last.then(job).catch(() => {}));
}

async function room(code) {
  const digest = async (label) => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`rat-race:${label}:${code}`)));
  const key = await crypto.subtle.importKey('raw', await digest('key'), 'AES-GCM', false, ['encrypt', 'decrypt']);
  return {
    topic: `ash2aung/rat-race/${hex((await digest('room')).slice(0, 12))}`,
    // One byte says whether it's text or a packet; the rest is the message.
    async seal(data) {
      const words = typeof data === 'string';
      const plain = words ? new TextEncoder().encode(data) : data;
      const iv = random(12);
      const body = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, Uint8Array.from([words ? 1 : 0, ...plain])));
      return Uint8Array.from([...iv, ...body]);
    },
    async open(bytes) {
      const plain = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes.slice(0, 12) }, key, bytes.slice(12)));
      return plain[0] ? new TextDecoder().decode(plain.slice(1)) : plain.slice(1);
    },
  };
}

// Opens a room under a fresh code. `onGuest(link, name)` seats someone and returns
// { receive, leave }, or null if there was no room for them.
export async function openRoom(onGuest, relays = RELAYS) {
  const code = Array.from(random(CODE_LENGTH), (n) => LETTERS[n % LETTERS.length]).join('');
  const { topic, seal, open } = await room(code);
  const guests = new Map();
  const bye = await seal(BYE); // ready beforehand: a closing tab has no time to encrypt
  const incoming = inOrder();
  const outgoing = inOrder();
  let line = null;
  let closed = false;

  const sendTo = (id, data) => outgoing(async () => line?.publish(`${topic}/${id}`, await seal(data)));
  const hear = async (bytes) => {
    const id = hex(bytes.slice(0, ID));
    const data = await open(bytes.slice(ID));
    const guest = guests.get(id);
    if (guest) {
      if (data !== BYE) return guest.receive(data);
      guests.delete(id);
      return guest.leave();
    }
    if (typeof data !== 'string' || data === BYE) return;
    const hello = JSON.parse(data);
    if (hello.t !== 'hi') return;
    const link = {
      send: (message) => sendTo(id, message),
      close() {
        guests.delete(id);
        line?.publish(`${topic}/${id}`, bye);
      },
    };
    const seated = onGuest(link, hello.name);
    if (seated) guests.set(id, seated);
  };

  const dial = (relay) =>
    connect(relay, `${topic}/host`, { onMessage: (bytes) => incoming(() => hear(bytes)), onClose: () => redial(relay) });
  // The code only works while this page is listening, so keep going back to the same relay.
  async function redial(relay) {
    line = null;
    while (!closed && !line) {
      await new Promise((next) => setTimeout(next, 1000));
      if (!closed) line = await dial(relay).catch(() => null);
    }
    if (closed) line?.close();
  }

  for (const relay of relays) {
    line = await dial(relay).catch(() => null);
    if (line) break;
  }
  if (!line) throw new NetError(NO_RELAY);
  return {
    code,
    close() {
      closed = true;
      outgoing(() => line?.close());
    },
  };
}

// Joins the room with this code. `onData` gets every message; `onLost` runs if the room goes away.
export async function joinRoom(code, name, { onData, onLost }, relays = RELAYS) {
  const { topic, seal, open } = await room(code);
  const id = random(ID);
  const bye = Uint8Array.from([...id, ...(await seal(BYE))]);
  let reached = false;

  // The host settled on one relay when it made the room, so ask on each in turn.
  for (const relay of relays) {
    const incoming = inOrder();
    const outgoing = inOrder();
    let line = null;
    let state = 'asking';
    let heard = performance.now();
    let watch;
    let answered;
    const answer = new Promise((resolve) => (answered = resolve));

    const send = (data) =>
      outgoing(async () => line?.publish(`${topic}/host`, Uint8Array.from([...id, ...(await seal(data))])));
    const finish = () => {
      state = 'over';
      clearInterval(watch);
      outgoing(() => line?.close());
    };
    const lost = () => {
      if (state !== 'in') return;
      finish();
      onLost();
    };
    const hear = async (bytes) => {
      const data = await open(bytes);
      if (state === 'over') return;
      heard = performance.now();
      if (state === 'asking') {
        answered(data === FULL ? 'full' : 'in');
        if (data === FULL) return;
        state = 'in';
      }
      if (data === '{"t":"ping"}') send('{"t":"pong"}');
      else if (data === BYE) lost();
      else onData(data);
    };

    line = await connect(relay, `${topic}/${hex(id)}`, { onMessage: (bytes) => incoming(() => hear(bytes)), onClose: lost }).catch(() => null);
    if (!line) continue;
    reached = true;
    send(JSON.stringify({ t: 'hi', name }));
    const late = setTimeout(() => answered('nobody'), ANSWER_MS);
    const found = await answer;
    clearTimeout(late);
    if (found !== 'in') finish();
    if (found === 'full') throw new NetError('That game already has four players.');
    if (found === 'nobody') continue;
    let looked = performance.now();
    watch = setInterval(() => {
      const now = performance.now();
      if (now - looked > 6000) heard = now; // this page was asleep
      looked = now;
      if (now - heard > QUIET_MS) lost();
    }, 2500);
    return {
      send,
      close() {
        if (state === 'over') return;
        line.publish(`${topic}/host`, bye);
        finish();
      },
    };
  }
  throw new NetError(reached ? `There's no game with the code ${code}. It closes when the person who made it leaves.` : NO_RELAY);
}
