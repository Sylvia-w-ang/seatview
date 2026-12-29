# Seatview

Every NBA arena on a map, with the real 2026-27 regular-season schedule. Pick an arena and a game, turn a 3D model of the arena, click any seat on it, and you are taken to sit in it: look around with the mouse, by dragging, or by moving your phone.

**Demo:** https://sylvia-w-ang.github.io/seatview/ (GitHub Pages has no server, so there each visitor's bookings stay in their own browser)

## Run it

Needs Node 22.13 or newer. There is nothing to install.

    npm start        # http://localhost:3000
    npm test

Settings: `PORT`, `DB_PATH` (default `seatview.db`), `SECURE_COOKIES=1` when served over HTTPS.

## Keep the schedule current

GitHub does this every morning (`.github/workflows/schedule.yml`): it downloads the schedule, runs the tests, and publishes any change.
If something looks wrong it publishes nothing, and the failed run shows under **Actions**. To do it by hand:

    npm run schedule

This downloads the season from ESPN's public schedule into `public/games.js`, checks each game against both teams' lists, and reports games
played somewhere other than the home team's arena, which are left out. Commit the result. Behind a proxy, set `NODE_USE_ENV_PROXY=1`.
Games disappear from the site at tip-off by themselves.

**Prices.** ESPN's feed also carries the cheapest and dearest ticket listed on Vivid Seats for each game, and how many are listed. The cheapest
section costs exactly that cheapest ticket; the other sections are an estimate from their view (`priceVenue()` in `venues.js`). Real prices for
each section and row need a ticket seller's own feed.

## Put the full version online

`render.yaml` sets the site up on [Render](https://render.com), with the database on a permanent disk. This is a paid plan.

1. Sign in to the Render dashboard with GitHub, and give it access to this repository.
2. Choose **New**, then **Blueprint**, and pick this repository.
3. Check the price shown, then deploy. The site's address appears on the service's page.

Later pushes to `main` redeploy the site; bookings stay on the disk. Run one copy only, since the database is a single file.

## How it fits together

| File | What it does |
| --- | --- |
| `server.js` | API and SQLite database: holds, orders, tickets |
| `stamp.js` | Run `npm run stamp` after changing anything in `public/`, so browsers never mix old and new files |
| `index.html` | The page. It is at the top level so GitHub Pages serves it |
| `public/arenas.js` | The 30 arenas: place, time zone, capacity, team colours |
| `public/plans.js` | Every arena's levels, sections and rows |
| `public/buildings.js` | Building outlines, first written by `tools/buildings.mjs`, then turned, moved or widened by hand by a few metres so that the stands fit inside. Map data © OpenStreetMap contributors, ODbL |
| `public/seats.js` | Each section's real rows, doors, seat-1 side and, where published, seat numbers, written by `tools/seats.py` from facts on rateyourseats.com |
| `public/games.js` | The schedule, written by `tools/schedule.mjs` |
| `public/usmap.js` | The map, already projected (US Census Bureau and Natural Earth outlines, via us-atlas and world-atlas) |
| `public/catalog.js` | Turns the schedule into events; real price range, hold length, seats per order |
| `public/venues.js` | Geometry of every venue. The 3D model, prices and server all use it |
| `public/looks.js` | How each arena looks: wall materials, roof shape, scoreboard, court, championship years, special features |
| `public/arena.js` | Draws that: the building outside, and the court, lights, scoreboard and banners inside |
| `public/models/` | The outsides of all 30 arenas and the real streets, buildings, parks and car parks around them, written by `tools/arenas_outside.py` (one function per arena, using `tools/outsides.py` and `tools/neighbourhood.py`). Map data © OpenStreetMap contributors, ODbL. A simpler building shows if one cannot load |
| `public/real.js`, `public/real/` | Real materials: photographed brick, concrete, stone, metal, grass and wood, a photographed sky, and the light of a real city square, from Poly Haven (public domain, CC0), prepared by `tools/real-materials.py`. Also draws the ground around each arena. The town further away than about 340 metres, and the trees, are invented. Plain materials show if they cannot load |
| `public/scene.js` | The 3D view (three.js): stands, seats, cameras, picking |
| `public/app.js`, `store.js` | The interface, and its link to the API |

**No double selling.** Each held or sold seat is a row keyed on (event, seat), so the database refuses a second one.
Holds last 8 minutes from the first seat. Prices are always worked out on the server.

**Arenas.** `plans.js` holds each arena's sections: their names, order, gaps, floor seats and what faces centre court. They were checked by eye against
the arena maps on [Seat Seven](https://seatseven.io/) in December 2026, which are a guide and not official plans; none of its files or drawings are used here.
Row counts and labels come from published seating guides (mainly RateYourSeats, TickPick, TicketIQ and FromThisSeat).
**Rows are the published ones** (labels, order and which side seat 1 is on, for 1,977 sections, in `seats.js`). About 250 sections, nearly all at Madison Square Garden, Gainbridge Fieldhouse, Moda Center, Golden 1 Center and Capital One Arena, also have the exact seat numbers of each row. **Elsewhere the seats in a row are fitted** to the room and the arena's capacity, so the last number of a row may differ from the real one.
The `est` notes list what else had to be estimated. `venues.js` builds the bowl from that, and fits only seat width, aisle width and how far the bowl stands back to the arena's capacity.
Each bowl lands within about 8% of the real capacity, except Madison Square Garden (15% under , partly because its suites are not drawn). Outside, each arena stands on its real footprint from OpenStreetMap, with its recorded heights and building parts where there are any.
The facades and roofs on top are modelled by hand from public photographs and architects' descriptions, not from a survey, and carry no team logos.
`plans.js` also gives each arena its own shape: how round or cut its corners are, which sections stop short or stand closer in, tunnels, stands behind stands,
suites and Madison Square Garden's bridges.
Not modelled: exact rake and sightlines, doorways in the middle of a section, suites and party decks the maps leave unnumbered, and the steepness of the Intuit Dome's Wall.
Exact copies need each arena's own drawings.
Changing an arena's rows changes its seat ids, so don't do that once real tickets are sold.
The layouts for concerts, soccer, hockey and a theatre are still in `venues.js` and `scene.js`, unused for now.

## Before selling real tickets

- **Payment.** `buy()` in `server.js` marks where to charge. No payment is taken today.
- **Accounts and email.** Orders belong to the browser that bought them (a cookie), and nothing is emailed.
- **Admin and door scanning.** There are no screens for adding events, refunds, or checking the QR codes at the gate.
- **Exact seating plans.** Each arena's own seat list has to replace `plans.js`.
- **Rights.** This demo has no connection to the NBA, its teams or its arenas. Selling tickets to their games needs their agreement.
