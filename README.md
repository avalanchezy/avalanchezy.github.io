# avalanchezy.github.io

## Profile details

Home includes a three-part research overview linked to Publications. Education uses a wider timeline, a city trail and official institution logos; internships also show their host organization. Official logo assets and their source URLs are recorded in `assets/institutions/sources.json`. La Spiruline de Julie links to its official website and uses the original color and white-lettered logo variants in light and dark mode, respectively. Institution logos adapt to the page theme through CSS; source artwork is unchanged apart from normalized SVG whitespace. Earlier school entries remain text-only because a downloadable official emblem could not be verified.

About links to the author's ORCID and CV. Contact offers a copy-email button; if clipboard access is unavailable or denied, it selects the address for manual copying. The mailto link works without JavaScript. Run `node tests/contact-copy.cjs` with the same Playwright environment described below to check copying, fallback and pending state.

The site is in English only. `translations.js` holds the English copy that `script.js` applies to `data-i18n` elements and uses for dynamic text (moods, notes, photo captions, publication counts and status messages); keep it in step with `index.html`, which carries the same copy for visitors without JavaScript.

## Illustrated publications

The Publications view includes a short summary and a schematic figure for each of the five papers. The English HTML remains readable without JavaScript.

`assets/publications/` contains the five 1920 × 1280 WebP figures (about 580 KB total). Images load lazily with reserved dimensions and open at full size in a new tab. The figures are drawn in code (three.js and SVG) in the site palette; their source is in `figures/`, one HTML page per figure. To change a figure, edit its page, then run `npm install` and `node render.cjs` in `figures/` with Google Chrome installed; the script writes the WebP files into `assets/publications/`. Then change the `?v=` value on the image URLs in `index.html` so browsers fetch the new version. `manifest.json` lists what each figure shows and the paper it was drawn from. Figures explain methods; they are not paper figures or experimental results, and the MRI slice and teeth are procedural, not patient data. NativeRefine was read from the author's ICLR 2027 manuscript for OpenReview `K13vPKlzLo`, MapPano3D was read from the author's local final manuscript while its HAL record was pending, and the other three full papers were read from HAL.

## Page navigation

The six navigation items open separate views rather than scrolling through a long page. Views use shareable URLs such as `?page=publications`, which work on GitHub Pages without a server-side router. Reloading, opening a link in another tab, and browser back/forward navigation preserve the selected view. Existing links such as `#publications` still work.

About includes only personal-life photos and the cat. Publications hosts the conference photos and poster PDFs (`assets/posters/`): ACCV 2026 (MapPano3D poster and Osaka poster-session photo), MICCAI 2026 (RTR poster and ceremony/talk photos), ISBI 2026 (tooth reconstruction poster and poster-side photo), and the Centrale Lyon invited talk beside its event details. Photo shuffle stays within the current page and allows repeats. Home includes the research overview and visitor postcard. Theme and publication filters remain available when switching views. Printing includes the current view. Without JavaScript, the complete page and its original anchor links remain accessible.

To check navigation, serve this directory with `python -m http.server 8765 --bind 127.0.0.1`, then run `node tests/navigation.cjs` with Playwright installed. `SITE_URL` overrides the preview address; `PLAYWRIGHT_MODULE` can point to an existing Playwright installation. The browser checks cover desktop/mobile navigation, direct links, history, publication filters, photos, theme switching, and the no-JavaScript fallback. Third-party requests are blocked during these checks.

## Visitor postcard

Home uses a real Stats4U counter, **1881857609**, created on 22 September 2026.
Its public dashboard is https://www.stats4u.net/live/1881857609.

- `visitors.js` loads one counting map image per production page load and reads its totals from the provider's public JSON endpoint. The map is not lazy-loaded, so visitors do not have to scroll to the footer to be counted.
- `t` is page views, not unique people; `c` contains country/region totals. Statistics begin when this counter is activated and do not include earlier Google Analytics history. Provider counts may include automated traffic.
- Local previews append `rl=1`, the provider's display-only flag. Theme changes do not reload the map or increase counts.
- The embed uses only the map image and a read-only totals request, with no Stats4U tracking script, city dots, click tracking or screen measurement. Approximate country/region locations come from the provider.
- If the service is unavailable or blocked, the card shows a short message and dashes, never invented totals. `visitors.css` and `visitors-locales.js` contain its theme and copy.
- `assets/visitor-world.svg` is an empty map exported from the same Stats4U image endpoint with `rl=1` before activation. It supplies an unmarked outline while loading or if remote images are blocked; it contains no sample visitor locations or counts.

Official references: [map options](https://www.stats4u.net/en/maps), [counting information](https://www.stats4u.net/en/about), [display-only refresh in the embed source](https://www.stats4u.net/s4u.js), [public totals format used by the provider](https://www.stats4u.net/js/globe.js).
