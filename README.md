# Seatview

Ticketing for concerts and games. Turn a 3D model of the venue, click any seat on it, and you are taken to sit in it: look around with the mouse, by dragging, or by moving your phone.

**Demo:** https://sylvia-w-ang.github.io/seatview/ (GitHub Pages has no server, so there each visitor's bookings stay in their own browser)

## Run it

Needs Node 22.13 or newer. There is nothing to install.

    npm start        # http://localhost:3000
    npm test

Settings: `PORT`, `DB_PATH` (default `seatview.db`), `SECURE_COOKIES=1` when served over HTTPS.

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
| `public/catalog.js` | Sample events, hold length, seats per order |
| `public/venues.js` | Geometry of every venue. The 3D model, prices and server all use it |
| `public/scene.js` | The 3D view (three.js) |
| `public/app.js`, `store.js` | The interface, and its link to the API |

**No double selling.** Each held or sold seat is a row keyed on (event, seat), so the database refuses a second one.
Holds last 8 minutes from the first seat. Prices are always worked out on the server.

**Adding an event.** Add it to `EVENTS` in `catalog.js` using an existing `stage`; the server picks it up at the next start.
Events already in the database are not updated from that file. A new kind of room needs a layout in `venues.js` and a `BUILD` entry in `scene.js`.
Changing a venue's rows or sections changes its seat ids, so don't do that once real tickets are sold.

## Before selling real tickets

- **Payment.** `buy()` in `server.js` marks where to charge. No payment is taken today.
- **Accounts and email.** Orders belong to the browser that bought them (a cookie), and nothing is emailed.
- **Admin and door scanning.** There are no screens for adding events, refunds, or checking the QR codes at the gate.
- **Real venues.** The rooms are plausible inventions. A real one needs its measured seating plan.
