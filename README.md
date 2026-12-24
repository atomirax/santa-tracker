# Where is Santa right now?

A live Santa tracker: https://santa.mathiasclari.com

Santa follows midnight around the world. Every place gets its visit in the hour after its own clock reaches 00:00 on 25 December, so someone in Slovenia sees a different arrival from someone in New York. All visitors share the same route and times.

## Develop

```bash
npm install
npm run dev      # local site (location falls back to the device's time zone)
npm test         # route and time zone tests
npm run data     # rebuild the city data
npm run deploy   # build and publish to Cloudflare Pages
```

Add `?t=2026-12-25T06:00:00Z` to the address to preview another moment.

## How it fits together

- `src/route.js` builds the route and works out where Santa is at any instant
- `src/world/` is the 3D world (three.js)
  - `scene.js` runs the cameras, flight motion, route lines, labels and quality scaling
  - `earth.js` shades the ground, sea, clouds and air; `sky.js` has the stars, moon and aurora
  - `local.js` grows forests, mountains and towns around Santa as he travels
  - `santa3d.js` models Santa, the sleigh and nine reindeer; `fx.js` has the gold dust, snow and parachuting presents
- `src/sound.js` is a small synthesised music box playing Jingle Bells
- `functions/api/where.js` is a Pages Function returning the visitor's approximate location from Cloudflare. Nothing is stored.

Map data: Natural Earth through world-atlas. Earth imagery: NASA Visible Earth (Blue Marble, night lights, topography), copied from the three-globe examples. Towns, positions and populations: GeoNames (CC BY 4.0). Time zones: timezone boundary data through geo-tz.
