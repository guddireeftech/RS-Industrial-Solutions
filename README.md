# RS Industrial Solutions — Website Project

Original source was an HTTrack mirror of an old Swift Pack site, rebranded for
**RS Industrial Solutions** (Sales, Service & Manufacturing, New Delhi, since 2000).
This folder now contains the completed, working website.

## Folder structure

```
RS/
├── index.html                  ← Redirect page (folder entry point)
├── brochure.pdf                ← RS product brochure (also inside the site folder)
├── README.md                   ← this file
├── tools/
│   ├── inject-theme.js         ← re-applies the shared theme to legacy pages
│   ├── serve.js                ← local preview server (Range/PDF support)
│   ├── verify.js               ← site checks (links, theme tags, anchors)
│   ├── audit-links.js          ← all-pages broken-link audit
│   └── make-banner.ps1         ← regenerates gifs/banner.jpg (inner-page banner)
└── www.swiftpack.in/           ← ★ THE WEBSITE (upload this folder's CONTENTS to hosting root)
    ├── index.html              ← New homepage (hero banner, products, enquiry)
    ├── brochure.pdf            ← Brochure linked across the whole site
    ├── css/
    │   ├── rs-site.css         ★ Shared theme: header/dropdown fix + animations + homepage
    │   ├── rs-animations.css     (legacy pages, kept)
    │   ├── st.css / bootstrap.min.css / font-awesome.min.css (legacy pages)
    ├── js/
    │   ├── rs-site.js          ★ Vanilla JS: dropdown, mobile nav, reveal, filter, enquiry
    │   └── rs-animations.js    (legacy pages, kept)
    ├── gifs/                     banners, logo, action images
    │   └── secondary-line.jpg  ← "Complete Secondary Packaging Line" banner (optimized from s11.png, 2.1 MB → 279 KB)
    ├── prd/                      product photos
    └── *.html                    66 legacy product/profile/enquiry pages (now themed + fixed)
```

## What was wrong & what is fixed

| Problem | Fix |
|---|---|
| Header dropdown dead everywhere | Cause: Bootstrap **3.3.6** was loaded with Bootstrap-5 `data-bs-toggle` attributes, and jQuery **1.7.2** (BS3 needs ≥1.9.1) killed Bootstrap JS entirely. Fixed with `css/rs-site.css` + `js/rs-site.js` (pure vanilla, no jQuery): desktop hover/click/keyboard dropdowns, working Products **megamenu**, mobile hamburger + accordion submenus, `aria-expanded`, Esc/outside-click close — injected into **all 66 pages**. |
| Megamenu overflowing / mis-positioned | Old CSS (`left:-173%!important; min-width:750px`) replaced: centered max-1020px panel on desktop, stacked scrollable accordion on mobile. |
| Banner was a static, heavy (2.1 MB PNG) image with unreadable text on mobile | Rebuilt as a live hero: page headline + the same “Complete Secondary Packaging Line” artwork (now 279 KB JPG) + animated conveyor track + 8 clickable line steps (Carton Erector → Truck Loading) + brochure/quote CTAs. Fully responsive. |
| No animations on most pages | Scroll-reveal, sticky-header shrink, scroll-progress bar, animated counters, card shine/tilt, clientele marquee, floating Call/WhatsApp/Brochure/Email dock — all in the shared theme, `prefers-reduced-motion` respected. |
| Enquiry form posted to a dead legacy CGI | Homepage form is validated in JS and sends via **WhatsApp / Email** composition (works with zero backend). |
| Mixed Bootstrap 3/4/5 classes, broken grid (`col-6`, `g-3` don't exist in BS3) | Homepage is clean semantic HTML/CSS (no Bootstrap). Legacy pages keep BS3 but the shared CSS overrides the broken header/megamenu parts. |
| Brochure not reachable | `brochure.pdf` linked from topbar, Products megamenu, hero, brochure section, footer and floating dock on every page. |
| HTTrack junk at folder root (`index.html`, `hts-cache/`, mirror CDN folders) | Root `index.html` is now a clean redirect to the site. Mirror folders kept untouched as archive/reference. |

## Final polish round (Dec 2026 — verified in browser)

| Problem found | Fix |
|---|---|
| Header was a Bootstrap-5 style navbar on a Bootstrap-3/jQuery-1.7.2 page, so the dropdown never opened | Shared vanilla JS + CSS (`rs-site.js`/`rs-site.css`) injected into all 67 pages: **desktop hover/click/keyboard dropdowns + Products megamenu**, mobile hamburger + accordion, `aria-expanded`, Esc/outside-click close |
| Clicking "Products"/"Corporate Info" toggled the menu shut instead of opening the page | New click logic: closed menu → opens; already-open menu → follows the link (2nd tap on mobile). Touch taps don't fight the hover state |
| Nav wrapped to two lines / overflowed at 992–1200px, bullets & underlines on homepage (no Bootstrap CSS there) | Compact nav sizing for 992–1199px, single-line links, `list-style:none`, smaller logo — fits Bootstrap-3 (1170px) and homepage (1240px) containers at every width |
| Active menu item was "Home" on every inner page | JS now highlights the current section (product pages → Products) |
| Homepage hero / banner placement | Homepage layout kept **exactly as before** (eyebrow → COMPLETE / SECONDARY PACKAGING LINE heading → sub-line → intro → CTAs → trust row), with the "Complete Secondary Packaging Line" banner artwork (`gifs/secondary-line.jpg`) placed below the heading as originally designed, followed by the animated conveyor track + 8 clickable line steps. Global `box-sizing` + image `max-width` fixes megamenu columns & horizontal overflow |
| Inner-page banner (`gifs/banner.jpg`) had a tiny unreadable thumbnail | Regenerated clean 1200×180 RS banner (logo + name + tagline + phones) via `tools/make-banner.ps1`; old file kept as `gifs/banner-old.jpg`. One file replaces the banner on all 60+ legacy pages |
| Legacy enquiry page (`enquiry.html`) posted to a dead CGI | Its submit is intercepted in `rs-site.js` → validated → opens WhatsApp with the enquiry pre-filled (same as homepage form). Page design untouched |
| Checklist ticks overlapped text, footer email overflowed, anchors hid under sticky header | Specificity fix for `.rs-checklist`, `overflow-wrap` on footer contacts, `scroll-padding-top` |
| `tools/serve.js` couldn't serve the brochure PDF in Chrome locally | Range (206) + Content-Length + HEAD support |
| Animations missing/flat on legacy pages | Scroll-reveal, sticky-header shrink, scroll-progress bar, counters, card shine, clientele marquee, floating Call/WhatsApp/Brochure/Email dock — shared theme, `prefers-reduced-motion` respected |

**Verified:** `node tools/verify.js` → no broken homepage refs, no duplicate ids/theme tags, all profile anchors OK ·
`node tools/audit-links.js` → only the unlinked HTTrack strays (`call.html`, `Popover…html`) reference missing files ·
Browser-tested: dropdown hover/click navigation, megamenu layout, mobile menu, product filter, both enquiry forms, zero console errors, no horizontal overflow at tested widths.
Note: the in-app preview browser's PDF viewer renders *every* PDF blank (tested with a minimal PDF too) — `brochure.pdf` itself is a standard 6-page RS PDF and opens normally in Chrome/Edge/Acrobat.

## Run locally

```powershell
cd "C:\My Web Sites\RS"
node tools/serve.js 8080
```

Then open <http://localhost:8080>. Or just open `www.swiftpack.in/index.html` directly in a browser.
(`tools/serve.js` supports Range requests, so `brochure.pdf` opens in Chrome locally too.)

## Deploying

Upload the **contents of `www.swiftpack.in/`** to your web hosting root
(e.g. `rsindustrialsolutions.in`), keeping `css/`, `js/`, `gifs/`, `prd/`,
`brochure.pdf` and the `*.html` pages together. No build step, no backend needed.
Note: when hosting the contents at the domain root, page links already work as-is
(`index.html`, `profile.html`, `brochure.pdf`, …).

## Re-applying the theme (if you restore old pages)

```powershell
node tools/inject-theme.js
```

## Known leftovers (harmless, can be deleted before upload)

- `www.swiftpack.in/call.html`, `Popover requires tooltip.html` — stray HTTrack captures, not linked from the site.
- `www.swiftpack.in/cgi/`, `../cws.imimg.com/`, `../utils.imimg.com/` etc. — old IndiaMART popup assets still referenced by some legacy pages' footer popup; pages work without them, the popup form itself posts to the old CGI and should not be relied on. The homepage no longer uses them.
- Legacy pages still load their old Bootstrap/jQuery/IndiaMART scripts; the new theme is independent of them and overrides the header/menu behaviour.
