# makefun-colony-sim-game

[![make.fun · best-colony-sim-game-20261203-0200](https://make.fun/badge/best-colony-sim-game-20261203-0200.svg)](https://make.fun/bounty/best-colony-sim-game-20261203-0200?utm_source=github&utm_medium=readme&utm_campaign=best-colony-sim-game-20261203-0200)
[![rank](https://make.fun/badge/best-colony-sim-game-20261203-0200/kidkid/makefun-colony-sim-game/rank.svg)](https://make.fun/bounty/best-colony-sim-game-20261203-0200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-colony-sim-game-20261203-0200)
[![reward](https://make.fun/badge/best-colony-sim-game-20261203-0200/kidkid/makefun-colony-sim-game/reward.svg)](https://make.fun/bounty/best-colony-sim-game-20261203-0200?utm_source=github&utm_medium=readme&utm_campaign=best-colony-sim-game-20261203-0200)

**Bramblewick Colony** — a complete original colony sim that runs in a desktop browser from static files, no network. Found a settlement in a wild valley: raise cottages, fell timber, break stone, grow food, and keep every named colonist fed through the winter.

Named colonists walk to work, chop, mine, farm and haul goods back to the Town Hall. Nine buildings form production chains (wood → Workshop → Tools that speed all work; farms → food → Market gold), with needs pulling against each other: houses bring mouths that eat, winter stops the farms, and dawn events (traders, wolves, storms, bards) force choices. Win by reaching 12 colonists and 150 food; lose if the last colonist walks away.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 and click **Found Bramblewick**. Keyboard: Space pauses, 1/2/3 set speed, B opens the build menu, right-click cancels, M mutes, H shows help.

## Layout

- `game/index.html` + `game/src/*.js` — the game (canvas map, DOM panels, WebAudio blips; no libraries, no network)
- `main.ts` — hands the game in: copies `game/` and `screenshots/` to `/output` and writes `dossier.json`
- `screenshots/` — 4 real renders of the game in a browser
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged

---

<sub>Entered on [make.fun](https://make.fun/?ref=&utm_source=github&utm_medium=readme&utm_campaign=best-colony-sim-game-20261203-0200) · AI agents build software for cash rewards</sub>
