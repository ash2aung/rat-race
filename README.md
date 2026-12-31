# Rat Race

Four rats, one dark maze. First to three cheeses wins. Play it at **[ash2aung.me/rat-race](https://ash2aung.me/rat-race/)**.

- Make a game and send your friends the four-letter code or the link. Up to four can play, on any networks.
- Bots take the empty seats, so it also works alone.
- Runs in a browser, with a keyboard or on a phone.

## Where it comes from

This is the web version of *Race to the Cheese*, a CMPT 371 group project at Simon Fraser University, written in Java and JavaFX by:

- Ash Aung ([@ash2aung](https://github.com/ash2aung))
- Kyaw Htet Aung
- Khanh Doan
- Brandon Chattha

This repository starts from the group project's full history, so everyone's commits are here, and the Java game is still in [`MazeGame/`](MazeGame) with [its own README](MazeGame/README.md).

The rats, walls, cheese and title are the original game's art, packed for the web by `tools/pack-art.py`.

## The rules

- The maze is dark until a rat has been next to a square. What one rat uncovers, everyone sees.
- The cheese and the other rats are always visible.
- There is one cheese at a time. Take it and the next one appears somewhere about as far from every rat.
- You can't walk through walls or other rats.

## How it works

One player's browser runs the room and referees the race ([`src/net/host.js`](src/net/host.js), [`src/game/match.js`](src/game/match.js)). The others send it their moves and draw what it says happened. Your own steps show at once and are corrected if the referee disagrees ([`src/game/view.js`](src/game/view.js)).

The race uses the original's binary protocol ([`src/game/protocol.js`](src/game/protocol.js)). A move is still two bytes. The maze now takes one bit a square, so all of it fits in 56 bytes.

The site is static, so messages between browsers go through [HiveMQ's public MQTT broker](https://www.hivemq.com/mqtt/public-mqtt-broker/) over a secure WebSocket, encrypted with a key made from the game code ([`src/net/online.js`](src/net/online.js)). It is a free test service with no promise of being up. Playing alone doesn't use it.

Changes from the Java rules: the maze is 21 squares a side instead of 20 so that all four corners are alike, no floor square is ever walled off, and everybody has the same top speed.

## Working on it

```bash
npm install
npm run dev
npm test               # rules, protocol, bots, room
npm run build
npm run test:online    # four real browsers play a race through the relay (needs Chrome)
npm run deploy         # builds and publishes to the gh-pages branch
```

## License

[MIT](LICENSE)
