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
- `src/globe.js` draws the globe; `src/sleigh.js` is the Santa artwork
- `functions/api/where.js` is a Pages Function returning the visitor's approximate location from Cloudflare. Nothing is stored.

Map data: Natural Earth through world-atlas. City data: city-timezones (MIT).
