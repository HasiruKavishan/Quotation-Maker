# Quotation Maker (React + Node/Express)

Create quotations with item code, description, quantity and unit price. Items are editable inline,
totals (discount, tax) are calculated, quotations are saved on the server, and the quotation can be
printed or saved as PDF from the browser.

## Run

Terminal 1 (API, port 4000):

    cd server
    npm install
    npm start

Terminal 2 (UI, port 5173):

    cd client
    npm install
    npm run dev

Open http://localhost:5173

## Deploy to Firebase Hosting

The client can be deployed as a static site:

    cd client
    npm run build
    cd ..
    firebase deploy --only hosting

This deploys to the Firebase project selected in `.firebaserc`. Firebase Hosting
serves the UI only; saving quotations still requires the Express API to be running
on a server.

## API

| Method | Path                  | Purpose                |
|--------|-----------------------|------------------------|
| GET    | /api/quotations       | List saved quotations  |
| GET    | /api/quotations/:id   | Get one                |
| POST   | /api/quotations       | Create (auto Q-0001..) |
| PUT    | /api/quotations/:id   | Update                 |
| DELETE | /api/quotations/:id   | Delete                 |

Data is stored in `server/data.json`. Totals are recomputed on the server.
Swap the `load`/`save` functions in `server/index.js` for a database when you need one.

## PDF

Click "Print / save as PDF" and choose "Save as PDF" as the destination. Only the quotation is printed.
