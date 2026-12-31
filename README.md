# Rat Race

A maze race for up to four players in the browser. Share a game code, find the cheese in the dark and keep away from the cat. Play it at **[ash2aung.me/rat-race](https://ash2aung.me/rat-race/)**.

[![The game's title screen. Press it to watch the demo.](docs/demo.jpg)](https://ash2aung.me/media/rat-race-demo.mp4)

Press the picture for a 39-second demo of one race, or read [the project's page](https://ash2aung.me/projects/rat-race).

- Make a game and send your friends the four-letter code or the link. Up to four can play.
- Race just the people you have, or add bots to the empty seats. It also works alone.
- A cat hunts the rats. The player who made the game can turn it off.
- Runs in a browser, with a keyboard or on a phone.
- There are six places to race, with a new maze every time.

## Where it comes from

This is the web version of *Race to the Cheese*, a CMPT 371 group project at Simon Fraser University from summer 2025, written in Java and JavaFX by:

- Htet Wai Yan (Ash) Aung ([@ash2aung](https://github.com/ash2aung)), who designed the interface and drew the game's art
- Kyaw Htet Aung
- Khanh Doan
- Brandon Chattha

The course version was a Java program, so everyone needed a copy to play. The web version, made in December 2026, opens in a page.

| Summer 2025, in Java | December 2026, in the browser |
| --- | --- |
| ![Two laptops running the same purple maze](docs/then-course.webp) | ![The same kitchen maze on a computer and a phone](docs/now-web.webp) |

This repository starts from the group project's full history, so everyone's commits are here, and the Java game is still in [`MazeGame/`](MazeGame) with [its own README](MazeGame/README.md).

The rats, cheese and title are the original game's art, packed for the web by `tools/pack-art.py`. The cat, the maps, the bots and the server are new.

## The rules

- The maze is dark until a rat has been next to a square. What one rat uncovers, everyone sees.
- The cheese and the other rats are always visible.
- There is one cheese at a time. Take it and the next one appears somewhere about as far from every rat.
- You can't walk through walls or other rats.
- One key press is one square. Hold the key to keep walking.
- The cat naps, prowls, and chases any rat it gets close to. A caught rat drops a cheese where it was caught, for anyone to take, and sits out in its corner for 3 seconds. With no cheese to drop, it sits out for 5. Asleep, it's harmless, and you can step over it. The corners are safe, and a rat that keeps walking is faster than the cat.

## Key decisions

**A game code is the way in.** The game is for racing other people, so that comes first. Two people can race on their own, or add bots to the empty seats. The codes have no vowels, so none of them spells a word by accident.

**Getting caught costs a cheese.** In the cat's first version nothing happened when it caught you, so there was no reason to be careful. Giving each rat lives would leave anyone who ran out early only watching. So a caught rat drops a cheese for anyone to take, and sits out for a few seconds.

| The cat gives chase | Caught, and a cheese on the floor |
| --- | --- |
| ![An orange cat running after a rat past a kitchen table](docs/cat-chase.webp) | ![The word Caught across the maze, with the cat asleep beside the dropped cheese](docs/cat-caught.webp) |

**One press moves one square.** The rats moved too fast to steer. Now holding the key keeps a rat walking, and a turn pressed a little early is taken at the corner. The pad on a phone works the same way.

**Every race gets a new map.** The six places are a kitchen, a cellar, a sewer, a garden, a toy room and a back street. Each has its own walls, props and landmarks, and the same one never comes up twice in a row. `tools/draw-maps.py` draws the pieces, and [`src/ui/scene.js`](src/ui/scene.js) puts a map together from them. Each screen works the picture out from the maze itself, so the art adds nothing to what gets sent.

| The Garden | The Toy Room |
| --- | --- |
| ![A maze of green hedges with a stone fountain](docs/map-garden.webp) | ![A maze of toy blocks with a purple castle](docs/map-toys.webp) |

## What broke

- **Getting the players connected.** Connecting the browsers directly didn't always work. A free public relay dropped some of the messages, and a second one could have slowed down or stopped at any time. Now each game has its own small server, which decides what happened and tells everyone.
- **One tap, two moves.** A normal tap on a key could count twice. In the test after the fix, 20 taps moved the rat 20 squares.
- **Blocked mazes.** In about a quarter of the mazes, a rat sitting in its corner could block off part of the maze for everyone else. The maze builder now checks for that and opens another way through.

## How it works

Each game is a room on a small Cloudflare Worker, one [Durable Object](https://developers.cloudflare.com/durable-objects/) per game code ([`server/worker.js`](server/worker.js)). It referees the race ([`src/net/host.js`](src/net/host.js), [`src/game/match.js`](src/game/match.js)). Players send it their moves over a WebSocket and draw what it says happened. Your own steps show at once and are corrected if the referee disagrees ([`src/game/view.js`](src/game/view.js)).

The race uses the original's binary protocol ([`src/game/protocol.js`](src/game/protocol.js)). A move is still two bytes. The maze now takes one bit a square, so all of it fits in 56 bytes. It used to take 200.

If your connection drops, your seat is held for 15 seconds in a race or 90 in the lobby, and the page gets back in by itself ([`src/net/online.js`](src/net/online.js)). Playing alone runs the same referee in the page and needs no server.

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
