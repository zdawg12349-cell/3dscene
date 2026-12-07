# Christmas by the Fire

A cozy 3D Christmas cabin you can leave running in the background: a crackling
stone fireplace, a decorated tree, a window onto a snowy moonlit forest, a TV
over the mantel counting down to Christmas, and gentle carols playing on a felt
piano and music box.

Everything is made in code. There are no 3D models, image files or audio files:
the logs, stones, fabrics, pine branches and snowy trees are generated with
canvas and Three.js, and the music and fire sounds are synthesised live with
the Web Audio API.

## Open it

Double-click `index.html`. It is one self-contained file and works offline
(fonts load from Google Fonts when online, with fallbacks if not). Click
**Come inside** to start the sound.

## Controls

| Key            | Action                                           |
| -------------- | ------------------------------------------------ |
| Space          | Pause / play the music                           |
| N / P, → / ←   | Next / previous carol                            |
| V              | Change view (Fireside, Hearth, Tree, Window)     |
| L              | Switch the tree lights between warm and coloured |
| F              | Full screen                                      |

The bar at the bottom also has a volume slider, a button to turn the fire and
wind sounds on or off, and a snow button (heavy snow, light snow, flurries). It
fades away when you leave the mouse still.

## Music

All of it is public domain or original:

- Silent Night (Franz Gruber, 1818)
- Snowfall Lullaby (original, written for this scene)
- Jingle Bells (James Lord Pierpont, 1857)
- Greensleeves (traditional English)
- Deck the Halls (traditional Welsh)
- Good King Wenceslas (traditional, Piae Cantiones 1582)
- We Wish You a Merry Christmas (traditional English)

Each carol is arranged on the fly with an intro, a few passes on different
instruments (piano, music box, soft bells, sleigh bells) and a slow ending.

## The countdown

The TV counts down to the next 25 December in your local time, and shows
"Merry Christmas" on the day itself.

## Build from source

```bash
npm install
```

```bash
npm run build
```

This bundles `src/` and writes the single-file `index.html`.

| File               | What it makes                                          |
| ------------------ | ------------------------------------------------------ |
| `src/main.js`      | Renderer, post-processing, camera views, UI            |
| `src/room.js`      | Log cabin, window, curtains, rug, chair, lamp, table   |
| `src/fireplace.js` | Stone chimney, fire, logs, embers, mantel, stockings   |
| `src/tree.js`      | Christmas tree, lights, baubles, star, presents        |
| `src/outside.js`   | Night sky, moon, snowy forest, neighbour's cabin, snow |
| `src/tv.js`        | The countdown screen                                   |
| `src/textures.js`  | Every procedural texture                               |
| `src/audio.js`     | Synth instruments, arranger, player, fire ambience     |
| `src/songs.js`     | The carols, as melody and chord text                   |
