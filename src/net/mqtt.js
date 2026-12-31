// Just enough MQTT 3.1.1 over a WebSocket to publish and subscribe (QoS 0).
const utf8 = new TextEncoder();
const text = (s) => {
  const bytes = utf8.encode(s);
  return [bytes.length >> 8, bytes.length & 255, ...bytes];
};

export function packet(head, body) {
  const size = [];
  let left = body.length;
  do {
    size.push((left % 128) | (left > 127 ? 128 : 0));
    left = Math.floor(left / 128);
  } while (left);
  return Uint8Array.from([head, ...size, ...body]);
}

// Splits what has arrived into whole packets. Returns them and whatever is left over.
export function split(bytes) {
  const packets = [];
  let from = 0;
  while (from + 2 <= bytes.length) {
    let size = 0;
    let i = from + 1;
    let shift = 0;
    for (; ; i++, shift += 7) {
      if (i >= bytes.length) return { packets, rest: bytes.slice(from) };
      size |= (bytes[i] & 127) << shift;
      if (bytes[i] < 128) break;
    }
    if (i + 1 + size > bytes.length) break;
    packets.push({ type: bytes[from] >> 4, body: bytes.subarray(i + 1, i + 1 + size) });
    from = i + 1 + size;
  }
  return { packets, rest: bytes.slice(from) };
}

// Connects and subscribes. Resolves once messages for `topic` will arrive.
export function connect(url, topic, { onMessage, onClose }, wait = 8000) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url, 'mqtt');
    ws.binaryType = 'arraybuffer';
    let ready = false;
    let rest = new Uint8Array(0);
    let beat;
    const timer = setTimeout(() => ws.close(), wait);

    const id = Array.from(crypto.getRandomValues(new Uint8Array(10)), (n) => (n % 36).toString(36)).join('');
    ws.onopen = () => ws.send(packet(0x10, [...text('MQTT'), 4, 2, 0, 60, ...text(`rr${id}`)]));
    ws.onmessage = ({ data }) => {
      const all = new Uint8Array(rest.length + data.byteLength);
      all.set(rest);
      all.set(new Uint8Array(data), rest.length);
      const got = split(all);
      rest = got.rest;
      for (const { type, body } of got.packets) {
        if (type === 2) {
          if (body[1] !== 0) ws.close();
          else ws.send(packet(0x82, [0, 1, ...text(topic), 0]));
        } else if (type === 9) {
          ready = true;
          clearTimeout(timer);
          beat = setInterval(() => ws.send(packet(0xc0, [])), 25000);
          resolve({
            publish(to, bytes) {
              if (ws.readyState === 1) ws.send(packet(0x30, [...text(to), ...bytes]));
            },
            close() {
              onClose = () => {};
              ws.close();
            },
          });
        } else if (type === 3) {
          onMessage(body.slice(2 + ((body[0] << 8) | body[1])));
        }
      }
    };
    ws.onclose = () => {
      clearTimeout(timer);
      clearInterval(beat);
      if (ready) onClose();
      else reject(new Error('unreachable'));
    };
  });
}
