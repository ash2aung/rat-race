// The game's server, on Cloudflare. Each game code is one Durable Object: a single small room,
// somewhere near whoever made it, that all four players hold a WebSocket to.
import { DurableObject } from 'cloudflare:workers';
import { Host } from '../src/net/host.js';
import { CODE } from '../src/net/code.js';

const MAX_BYTES = 512;
const MAX_PER_SECOND = 60; // a held key is 8

export default {
  async fetch(request, env) {
    const [, room, code] = new URL(request.url).pathname.split('/');
    if (room !== 'room' || !CODE.test(code ?? '')) return new Response('Rat Race', { status: 404 });
    if (request.headers.get('Upgrade') !== 'websocket') return new Response('Expected a WebSocket', { status: 426 });
    if (!env.ORIGINS.split(' ').includes(request.headers.get('Origin'))) return new Response('Not from here', { status: 403 });
    return env.ROOMS.get(env.ROOMS.idFromName(code)).fetch(request);
  },
};

export class Room extends DurableObject {
  host = null;

  fetch(request) {
    const code = new URL(request.url).pathname.split('/')[2];
    const [client, socket] = Object.values(new WebSocketPair());
    socket.accept();
    socket.binaryType = 'arraybuffer';

    const link = {
      send(data) {
        try {
          socket.send(data);
        } catch {
          // Closing; its close event follows.
        }
      },
      close() {
        try {
          socket.close(1000);
        } catch {
          // Already closed.
        }
      },
    };
    const refuse = (why) => {
      link.send(JSON.stringify({ t: 'no', why }));
      link.close();
    };

    let seat = -1;
    let host = null;
    let second = 0;
    let count = 0;
    socket.addEventListener('message', ({ data }) => {
      const now = Math.floor(Date.now() / 1000);
      count = now === second ? count + 1 : 1;
      second = now;
      if ((data.length ?? data.byteLength) > MAX_BYTES || count > MAX_PER_SECOND) return link.close();
      if (seat !== -1) return host.receive(seat, typeof data === 'string' ? data : new Uint8Array(data));

      let hello;
      try {
        hello = JSON.parse(data);
      } catch {
        return link.close();
      }
      const token = typeof hello?.token === 'string' && hello.token.length >= 16 ? hello.token : null;
      if (hello?.t !== 'hi' || !token) return link.close();
      if (hello.make && this.host) return refuse('taken');
      if (!hello.make && !this.host) return refuse('nobody');
      this.host ??= new Host({ code, onEmpty: () => (this.host = null) });
      host = this.host;
      seat = host.join(link, hello.name, token, hello.look);
      if (seat === -1) refuse('full');
    });
    const gone = () => {
      if (seat !== -1) host.dropped(seat, link);
      link.close();
    };
    socket.addEventListener('close', gone);
    socket.addEventListener('error', gone);
    return new Response(null, { status: 101, webSocket: client });
  }
}
