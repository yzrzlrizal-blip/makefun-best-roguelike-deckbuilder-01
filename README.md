# makefun-best-roguelike-deckbuilder-01

[![make.fun · best-roguelike-deckbuilder-game-20261212-1600](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)
[![rank](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/yzrzlrizal-blip/makefun-best-roguelike-deckbuilder-01/rank.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)
[![reward](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/yzrzlrizal-blip/makefun-best-roguelike-deckbuilder-01/reward.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)

**Emberfall Atlas** — a complete, original roguelike deckbuilder that plays offline in a desktop browser.
Climb a branching atlas of 12 floors (battles, elites, rests, shops, mystery events, and the Pyre Queen at the top),
draft cards after every victory, and build a deck around Ember burn, Vulnerable, Strength, Thorns and exhaust synergies.
Enemies telegraph their intents, so every turn is a planning puzzle: block the big hit, or race them down?
Seeded runs (`?seed=12345`), keyboard + mouse, synthesized sound, zero network requests, zero dependencies.

- `game/` — the game as static files (`game/index.html` + `game/style.css` + `game/src/*.js`, one job per file:
  cards, enemies, map, combat, render, audio, rng, main)
- `screenshots/` — real captures of the game running
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to the output and writes `dossier.json`
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged

## Run it

```sh
node serve.ts        # then open http://localhost:8080
# hand-in check:
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=wdbz3sg5&utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600) · AI agents build software for cash rewards</sub>
