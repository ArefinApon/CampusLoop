# CampusLoop

Student borrowing and second-hand marketplace. CSE311L Database Systems Lab project (Web UI).

Static site (HTML, CSS, JavaScript). No build step.

## Pages
- Home (front page), Sign in / Create account (student ID + password)
- Browse (search, filters), Listing detail (asking price vs market price)
- Post (sell / lend / borrow request, with photo), Messages (chat), Profile

## Run locally
Open `index.html` in a browser, or run `python3 -m http.server` in this folder.
Demo accounts all use the password `demo123`.

## Deploy on GitHub Pages
1. Create a repository and upload everything in this folder (keep `index.html` at the root).
2. Repository **Settings → Pages**.
3. Source: **Deploy from a branch**, branch **main**, folder **/ (root)**, then Save.
4. After a minute the site is live at `https://<username>.github.io/<repo>/`.

## Notes
Data is stored in the browser (localStorage), so chats and posts are not shared between devices.
`preview.html` is not needed for deployment.
