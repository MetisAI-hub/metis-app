# Metis website

Static marketing site for Metis. Plain HTML and CSS, no build step.

- `index.html` – landing page
- `privacy.html` – website privacy statement (the app gets its own policy before launch)
- `404.html` – not-found page
- `favicon.svg`, `apple-touch-icon.png`, `og.png` – icons and social share image
- `fonts/` – self-hosted Anton, Inter, JetBrains Mono (SIL Open Font Licence)

## Before going live
1. Point the domain at the host.
2. In `index.html`, change `og:image` to the full URL (e.g. `https://DOMAIN/og.png`) and add `<link rel="canonical" href="https://DOMAIN/">`.
3. Add a `sitemap.xml` with the domain and reference it from `robots.txt`.
4. Swap the "Coming soon" store buttons for real App Store and Google Play links at launch.
