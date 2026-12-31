# Rat Race

Four rats, one dark maze. First to three cheeses wins. Play it at **[ash2aung.me/rat-race](https://ash2aung.me/rat-race/)**.

- Make a game and send your friends the four-letter code or the link. Up to four can play, on any networks.
- Race just the people you have, or add bots to the empty seats. It also works alone.
- A cat hunts the rats. The player who made the game can turn it off.
- Runs in a browser, with a keyboard or on a phone.

## Where it comes from

This is the web version of *Race to the Cheese*, a CMPT 371 group project at Simon Fraser University, written in Java and JavaFX by:

- Ash Aung ([@ash2aung](https://github.com/ash2aung))
- Kyaw Htet Aung
- Khanh Doan
- Brandon Chattha

This repository starts from the group project's full history, so everyone's commits are here, and the Java game is still in [`MazeGame/`](MazeGame) with [its own README](MazeGame/README.md).

The rats, cheese and title are the original game's art, packed for the web by `tools/pack-art.py`. The cat and the maps are new.

There are six places to race: a kitchen, a cellar, a sewer, a garden, a toy room and a back street. `tools/draw-maps.py` draws their pieces, and [`src/ui/scene.js`](src/ui/scene.js) puts a new map together from them for every race.

## The rules

- The maze is dark until a rat has been next to a square. What one rat uncovers, everyone sees.
- The cheese and the other rats are always visible.
- There is one cheese at a time. Take it and the next one appears somewhere about as far from every rat.
- You can't walk through walls or other rats.
- One key press is one square. Hold the key to keep walking.
- The cat naps, prowls, and chases any rat it gets close to. A caught rat drops a cheese where it was caught, for anyone to take, and sits out in its corner for 3 seconds. With no cheese to drop, it sits out for 5. Asleep, it's harmless, and you can step over it. The corners are safe, and a rat that keeps walking is faster than the cat.

## How it works

Each game is a room on a small Cloudflare Worker, one [Durable Object](https://developers.cloudflare.com/durable-objects/) per game code ([`server/worker.js`](server/worker.js)). It referees the race ([`src/net/host.js`](src/net/host.js), [`src/game/match.js`](src/game/match.js)). Players send it their moves over a WebSocket and draw what it says happened. Your own steps show at once and are corrected if the referee disagrees ([`src/game/view.js`](src/game/view.js)).

The race uses the original's binary protocol ([`src/game/protocol.js`](src/game/protocol.js)). A move is still two bytes. The maze now takes one bit a square, so all of it fits in 56 bytes.

If your connection drops, your seat is held for a while and the page gets back into the same race by itself ([`src/net/online.js`](src/net/online.js)). Playing alone runs the same referee in the page and needs no server.

Changes from the Java rules: the maze is 21 squares a side instead of 20 so that all four corners are alike, no floor square is ever walled off, and everybody has the same top speed.

## Working on it

```bash
npm install
npm run play           # the game and its server at http://localhost:4391/rat-race/
npm test               # rules, controls, protocol, bots, cat, room
npm run build
npm run test:online    # four real browsers play a race through a local server (needs Chrome)
npm run deploy         # builds and publishes to the gh-pages branch
```

## License

[MIT](LICENSE)
