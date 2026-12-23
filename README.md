# EuroVan

A 2003 VW EuroVan pop-top and its camper build, in a small mountain valley. Built with three.js.

Live: <https://mattbloom1.github.io/eurovan-viewer/>

- **Explore:** walk around the van, open the doors and roof, look through the panels, change the paint and the time of day.
- **Build:** the van drawn in ink with the ten parts of the camper inside. Pull it apart, or show it empty.
- **Play:** Weekender, a short driving game. Collect the camper around the valley, camp two nights, and reach the pass for the sunrise on Sunday.

## Run it

No build step. Serve the folder and open it:

```sh
npx serve .
```

`?q=high`, `?q=mid` or `?q=phone` picks the level of detail. `?hour=20` sets the time of day.

## The model

`assets/van.glb` (desktop), `assets/van-lite.glb` (phones), `assets/canvas.bin` (the pop top cloth in ten positions) and `assets/tex` (timber, cloth and plastic surfaces) are made from the scripts in `Blender/_agents/v54_remodel/web/`.

## Checks

Every branch push opens the page in Chromium and WebKit at 1440, 768, 390 and 375 wide, plays the start of the game, and saves the pictures with the run (`tests/look.mjs`). Errors, missing files and sideways scroll fail the run.
