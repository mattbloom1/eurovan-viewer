# EuroVan

A 2003 VW EuroVan pop-top and its camper build, in a small mountain valley. Built with three.js.

Live: <https://mattbloom1.github.io/eurovan-viewer/>

- **Outside:** walk around the van and press what you want to move: doors, roof, lights, wheels. Press the license plate and type on it. Change the paint and the time of day, or look through the panels.
- **Inside:** step in through the side door and open everything in the camper, from the front, the middle or the back.
- **Pieces:** the van drawn in ink with the ten parts of the camper around it. Pick one up, pull it all apart, or show it empty.

## Run it

No build step. Serve the folder and open it:

```sh
npx serve .
```

`?q=high`, `?q=mid` or `?q=phone` picks the level of detail. `?hour=20` sets the time of day.

## The model

`assets/van.glb` (desktop), `assets/van-lite.glb` (phones), `assets/canvas.bin` (the pop top cloth in ten positions) and `assets/tex` (timber, cloth and plastic surfaces) are made from the scripts in `Blender/_agents/v54_remodel/web/`.

## In another page

It works inside an `<iframe>`: the page around it keeps its own scrolling, and nothing is drawn while the frame is out of sight. Where the frame is the whole page and nothing scrolls, add `?full`, and a drag or a wheel does everything it does on the site itself. `#inside` and `#pieces` open those views directly.

## Checks

Every branch push opens the page in Chromium and WebKit at 1440, 768, 390 and 375 wide, on its own and inside another page, and puts the pictures on the `shots` branch (`tests/look.mjs`, `tests/keep.sh`). Errors, missing files, sideways scroll and a picture that flashes while the van turns fail the run.
