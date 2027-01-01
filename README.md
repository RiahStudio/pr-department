# PR Department

Your Hevy workout and your gym photo on sixty different posters: a tour shirt, a pulp paperback, a fight bill, a cereal box, a boarding pass, a tarot card, a banknote, an 8-bit game, a stained glass window. Twelve color sets each.

Made for Hevy Labs (First Edition, 2026).

- **Your real log.** Every weight, set, rep and minute on a poster comes from Hevy (sign-in asks for one permission, `modify-workout`, which includes reading), in kg or lb. Nothing is called a record unless the whole history was read.
- **You, cut out on your own phone.** The photo never leaves the browser, and it's still there after you sign in. "Whole photo" in Settings uses the picture as it is.
- **Your call what shows.** Name, link and weights each switch on or off in Settings. The name is the Hevy username unless the lifter types their own. With weights off, posters print sets and minutes instead. The link is the lifter's Hevy profile unless they type another in Settings.
- **Hearts stay.** Hearted posters and colors move to the front and are still there next time.
- **$0 per poster.** Everything is drawn in the browser, in a worker, with no AI calls.
- **Sharing.** Pick the site and every poster is laid out again for it, not padded or cropped: 4:5 for Instagram, Facebook, Twitter, Threads and LinkedIn, 9:16 for Instagram Story, TikTok and Snapchat, 2:3 for Pinterest. It goes through the phone's share sheet, copy, save, or straight onto the workout in Hevy.

Where things are: `public/js/posters/designs.js` and `set-*.js` (the posters), `palettes.js` (the color sets), `kit.js` (paper, ink, type, print effects), `words.js` (log to words), `public/js/cut/` (the cutout), `server/` (Hevy sign-in and upload). The server keeps a signed-in lifter's details in memory only: they're gone on sign-out, a day after the last visit, or on restart.

## Quick Start

```bash
cp .env.example .env
# Create an app at https://developers.hevy.com/apps with the redirect URI http://localhost:8742/auth/hevy/callback
# and the modify-workout scope, then put its ID and secret in .env
npm start
# Open http://localhost:8742
```

It also runs without a Hevy app, on a sample workout. Needs Node 18 or newer and nothing to install.

## Tests

```bash
npm test
```

## License

MIT, [Riah Studio](https://riahstudio.com). Fonts and the person finder are other people's: see [THIRD-PARTY.md](THIRD-PARTY.md).

PR Department is an independent companion for Hevy. It isn't run or endorsed by Hevy.
