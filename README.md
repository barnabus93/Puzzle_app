# Brain Arcade

Free browser games for phones, tablets and computers. No ads, no accounts, no
downloads. Open the page and play.

Everything is plain HTML, CSS and JavaScript: no framework, no build step and no
requests to other sites. Castle Chess and Block Works use Three.js, and Block Works also uses the
cannon-es physics library. Both are kept in this repo.

## The games

The menu groups the games into four categories. Tap a tab or swipe left and
right to move between them. Every game has its own link, so you
can send someone straight to it: add the link below to the site's address.

**Puzzles**

| Game | What you do | Link |
| --- | --- | --- |
| Sliding Blocks | Slide blocks out of the way to free the red one | `#sliding-blocks` |
| Arrow Escape | Tap arrow pieces off the board so the red one can leave | `#arrow-escape` |
| One Fill Line | Draw one line through every empty square | `#one-fill-line` |
| Pipe Flow | Turn pipes to connect the tap to the barrel | `#pipe-flow` |
| Castle Chess | Play chess with stone statues that battle, against the computer or a friend | `castle-chess.html` |
| Bridge Buddies | Draw a bridge across a river and drive over it; new rivers every time | `bridge-buddies.html` |

**Adventures**

| Game | What you do | Link |
| --- | --- | --- |
| Pip's Coin Hop | Run, jump and collect coins through 5 levels | `pips-coin-hop.html` |
| Pip's Quest | Explore 6 areas with a sword and beat the Beetle King | `pips-quest.html` |
| Sir Blob & The Medieval Monsters | Win battles by solving math problems (grades 1-3) | `sir-blob.html` |

**Quick Action**

| Game | What you do | Link |
| --- | --- | --- |
| Hen Crossing | Get the hen across the road and the river | `#hen-crossing` |
| Bubble Blast | Aim, shoot and match 3 or more bubbles | `#bubble-blast` |
| Space Ranger | Steer an auto-firing ship through the solar system | `#space-ranger` |
| Turbo Dash | Race 3 vehicles on 4 tracks, dodging obstacles | `#turbo-dash` |
| Block Works | Build with 3D bricks, wheels, arches and block people, then switch on physics to drive, test bridges and fire a cannon | `block-works.html` |

**Battles**

| Game | What you do | Link |
| --- | --- | --- |
| Robot Arena | Fight the computer as a robot or a spaceship | `#robot-arena` |
| Tank Duel | Trade shots with the computer or a friend on the same device | `#tank-duel` |

Soccer Challenge is also in the code but hidden from the menu. To bring it
back, uncomment its tile in `index.html`.

## Run it locally

```sh
# From the repo root
python3 -m http.server 8000
# Then open http://localhost:8000
```

You can also open `index.html` straight from the filesystem.

## Host it for free

The repo works as-is on any static host. For **GitHub Pages**:

1. In the repo settings, open **Pages**.
2. Set the source to the branch containing these files, folder `/ (root)`.
3. GitHub publishes it at `https://<your-user>.github.io/<repo>/`.

## What's in the repo

| File | What it holds |
| --- | --- |
| `index.html` | The menu, plus a screen for each built-in game |
| `app.js` | Menu, navigation, saving, and the built-in games |
| `racer.js` | Turbo Dash rules and tracks, with no drawing code |
| `styles.css` | Shared styles for the menu, the built-in games and Sir Blob |
| `sir-blob.html`, `pips-coin-hop.html`, `pips-quest.html`, `bridge-buddies.html`, `castle-chess.html`, `block-works.html` | Games that are their own page |
| `block-works/` | Three.js, cannon-es and the Fredoka font used by Block Works, with their licenses |
| `castle-chess/` | Castle Chess: rules and computer player, statues, game code, fonts, and Three.js |
| `puzzles.js`, `arrow-puzzles.js`, `onefill-puzzles.js` | Generated puzzles (don't edit by hand) |
| `fonts/` | The Press Start 2P pixel font, served from here |
| `tools/` | Puzzle generators and test bots (Node.js, not needed to play) |

### Adding a game

Prefer a separate page, like `pips-quest.html`, so a change to one game can't
break the others. Give it a link back to `index.html`, then add a tile to the
right section of the menu in `index.html`:

```html
<a class="game-tile" href="my-game.html">
  <svg class="tile-icon" viewBox="0 0 64 64" aria-hidden="true">...</svg>
  <span class="tile-text">
    <span class="tile-label">MY GAME</span>
    <span class="tile-desc">What you do, in a few words</span>
  </span>
</a>
```

For a game built into `app.js`, use `<button type="button" data-game="name">`
instead and add its link to `GAME_LINKS` in `app.js`.

## Puzzles and difficulty

Sliding Blocks, Arrow Escape and One Fill Line each ship with 90 pre-made
puzzles, 30 per difficulty. Pipe Flow builds a new board each time.

New players start on Easy. In the code the levels are named `simple`, `moderate`
and `difficult`.

Sliding Blocks difficulty is the true minimum number of slides needed, found by
an exhaustive search:

| Setting | Fewest slides to solve |
| --- | --- |
| Easy | 5-8 |
| Medium | 9-12 |
| Hard | 14-24 |

To make a new set (each command overwrites its puzzle file):

```sh
node tools/generate-puzzles.js --budget 60000        # puzzles.js
node tools/generate-arrow-puzzles.js --budget 60000  # arrow-puzzles.js
node tools/generate-onefill-puzzles.js               # onefill-puzzles.js
```

## Tests

These check the games using their own code:

```sh
node tools/turbo-dash-bot.js          # every track with every vehicle
node tools/pips-coin-hop-bot.js 1     # one level (1-5)
node tools/pips-coin-hop-bot.js all   # every level; can take over 9 minutes
node tools/castle-chess-test.js        # chess rules against published move counts
```

The other games have no automated tests.

## What's stored on the device

Progress and settings (difficulty, completed counts, unlocked levels, best
results) are kept in the browser's `localStorage`. Nothing is sent anywhere.
Clearing the browser's site data erases them, and they don't follow you to
another device.
