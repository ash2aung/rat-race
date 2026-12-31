// The page's side of the connection to the server.
import { newCode } from './code.js';

const SERVER = import.meta.env.VITE_SERVER ?? 'ws://localhost:8787';
const CONNECT_MS = 10000;
const QUIET_MS = 15000; // the server pings every 4 seconds
const RETRY_FOR_MS = 60000;

export class NetError extends Error {}
const NO_SERVER = "Couldn't reach the game server. Check your connection and try again.";
const WHY = {
  full: () => 'That game already has four players.',
  nobody: (code) => `There's no game with the code ${code}. It closes when everyone has left.`,
};

// One connection. Resolves when the room lets us in; rejects with the room's reason, or 'unreachable'.
function dial(code, hello, { onData, onClose }) {
  return new Promise((resolve, reject) => {
    const socket = new WebSocket(`${SERVER}/room/${code}`);
    socket.binaryType = 'arraybuffer';
    let state = 'dialling';
    let heard = performance.now();
    let looked = heard;
    const end = (why) => {
      if (state === 'over') return;
      const was = state;
      state = 'over';
      clearTimeout(timer);
      clearInterval(watch);
      socket.close();
      if (was === 'in') onClose();
      else reject(new Error(why));
    };
    const timer = setTimeout(() => end('unreachable'), CONNECT_MS);
    const watch = setInterval(() => {
      const now = performance.now();
      if (now - looked > 6000) heard = now; // this page was asleep
      looked = now;
      if (now - heard > QUIET_MS) end('unreachable');
    }, 2500);
    socket.onopen = () => socket.send(JSON.stringify(hello));
    socket.onclose = socket.onerror = () => end('unreachable');
    socket.onmessage = ({ data }) => {
      if (state === 'over') return;
      heard = performance.now();
      if (data === '{"t":"ping"}') return socket.send('{"t":"pong"}');
      if (state === 'dialling') {
        const first = typeof data === 'string' ? JSON.parse(data) : {};
        if (first.t === 'no') return end(first.why);
        state = 'in';
        clearTimeout(timer);
        resolve({
          send: (message) => socket.readyState === 1 && socket.send(message),
          drop: () => end('dropped'),
          close() {
            state = 'over';
            clearInterval(watch);
            socket.close();
          },
        });
      }
      onData(typeof data === 'string' ? data : new Uint8Array(data));
    };
  });
}

// Makes a room (no code given) or joins one. If the connection drops it goes back for the same
// seat; `onGap` hears true while it's trying and false once it's back, `onLost` if it gives up.
export async function enter(code, name, look, { onData, onGap, onLost }) {
  const token = crypto.randomUUID();
  let line = null;
  let over = false;

  const again = async () => {
    line = null;
    onGap(true);
    const until = performance.now() + RETRY_FOR_MS;
    while (!over && performance.now() < until) {
      try {
        const next = await dial(code, { t: 'hi', name, look, token }, { onData, onClose: again });
        if (over) return next.close();
        line = next;
        return onGap(false);
      } catch (error) {
        if (error.message in WHY) break;
        await new Promise((next) => setTimeout(next, 1000));
      }
    }
    if (!over) onLost();
  };

  const make = !code;
  for (let tries = 4; !line; tries--) {
    if (make) code = newCode();
    try {
      line = await dial(code, { t: 'hi', name, look, token, make }, { onData, onClose: () => over || again() });
    } catch (error) {
      if (error.message === 'taken' && tries > 1) continue;
      throw new NetError(WHY[error.message]?.(code) ?? NO_SERVER);
    }
  }
  return {
    send: (data) => line?.send(data),
    drop: () => line?.drop(), // for the test
    close() {
      over = true;
      line?.send('{"t":"bye"}');
      line?.close();
    },
  };
}
