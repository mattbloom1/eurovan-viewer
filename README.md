# EuroVan

A 2003 VW EuroVan pop-top and its camper build, in a small mountain valley. Built with three.js.

Live: <https://mattbloom1.github.io/eurovan-viewer/>

- **Explore:** walk around the van, open the doors and roof, look through the panels, change the paint and the time of day.
- **Build:** the van drawn in ink with the ten parts of the camper inside. Pull it apart, or show it empty.
- **Play:** Last Campsite. Seven nights in the van. After dark things come for the cooler, and camping gear, a frying pan and the battery are what keep them out of it. A lost trip starts over with new gear unlocked.

## Run it

No build step. Serve the folder and open it:

```sh
npx serve .
```

`?q=high`, `?q=mid` or `?q=phone` picks the level of detail. `?hour=20` sets the time of day.

## The model

`assets/van.glb` (desktop), `assets/van-lite.glb` (phones), `assets/canvas.bin` (the pop top cloth in ten positions) and `assets/tex` (timber, cloth and plastic surfaces) are made from the scripts in `Blender/_agents/v54_remodel/web/`. In the game the van is `assets/van-camp.bin`, the same van joined into a few pieces so a phone can draw it quickly. Run `node tools/campvan.mjs` to make it again after the van changes.

## Checks

Every branch push opens the page in Chromium and WebKit at 1440, 768, 390 and 375 wide, plays the start of the game, and saves the pictures with the run (`tests/look.mjs`). A second check plays whole nights and saves what they look like (`tests/camp.mjs`), and `node tests/balance.mjs` plays hundreds of trips without pictures to see how hard they are. Errors, missing files, sideways scroll and a night too heavy for a phone fail the run.
