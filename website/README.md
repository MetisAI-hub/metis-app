# Metis website

Static marketing site for Metis. Plain HTML and CSS, no build step.

- `index.html` – home; `how-it-works`, `drills`, `playbook`, `ladder`, `faq` pages
- Pages are generated: edit `../website-build/` (sections, head, footer) and run `python3 website-build/build.py`. Shared `styles.css` and `site.js` are edited here directly.
- `privacy.html` – privacy policy for the app and the website (App Store privacy URL)
- `support.html` – support page (App Store support URL)
- `404.html` – not-found page
- `favicon.svg`, `apple-touch-icon.png`, `og.png` – icons and social share image
- `fonts/` – self-hosted Anton, Inter, JetBrains Mono (SIL Open Font Licence)

## Hosting
Cloudflare Pages project `metissales`, production branch `website`, output directory `website`, no build command. Every push to `website` redeploys. Live at https://metissales.com (also www and metissales.pages.dev).

## At launch
Swap the "Coming soon" store buttons for real App Store and Google Play links.
