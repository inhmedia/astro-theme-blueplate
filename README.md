# Blueplate

A free Astro theme for restaurants, cafés and diners. The home page has the restaurant's name,
whether it's open, the day's special on a blue divided plate, the menu, the hours and the
address. Headings are set in Besley, everything else in Libre Franklin.

The demo is **Nettie's Lunchroom**, a fictional diner in a fictional town.

Made by [PixelRaider](https://pixelraider.com/themes/blueplate/).

## Features

- A line that says "Open now until 3 pm" or "Closed today. Opens Monday at 6:30 am", by the
  restaurant's clock wherever the visitor is
- A special for each day of the week, and for single dates such as December 24, with buttons to
  see the other days
- As many menus as you need: sections, descriptions, dietary marks, sold-out dishes, and prices
  that are a number, a word or several sizes
- One page with every menu, which prints as a paper menu without the header and footer
- Hours with more than one opening a day, openings past midnight, and days closed
- On phones, a bar at the bottom of the screen with Call, Menu and Directions
- Buttons for online orders and reservations, if you have links for them
- Standalone pages from Markdown: the demo has an about page, an allergen list, jobs and gift
  cards
- Structured data for search engines: Restaurant with hours, closures and address, and Menu
  with sections, dishes, prices and diets
- Title, description, canonical address and Open Graph tags on every page, a sitemap,
  `robots.txt`, `llms.txt` and a 404 page
- Works without JavaScript: the specials are then a list for the week. The one script is under
  5 KB and runs only on the home page
- Fonts are downloaded when you build and served from your own site. Files for Central European,
  Turkish and Vietnamese letters load only on pages that use them. Besley has no Vietnamese
  letters, so in headings and on the plate those come from the visitor's own fonts

## Quick start

```sh
npm create astro@latest -- --template inhmedia/astro-theme-blueplate
cd your-project
npm install
npm run dev
```

You need Node 22.23.4 or newer. `.nvmrc` sets Node 24.

| Command | What it does |
| --- | --- |
| `npm run dev` | Starts a local server at `http://localhost:4321` |
| `npm run build` | Builds the site into `dist/` |
| `npm run preview` | Serves `dist/` locally |
| `npm run check` | Checks types with `astro check` |
| `npm run art` | Draws the favicon and the picture for shared links again, in your colors |

Before you publish:

1. Fill in `src/site.config.ts`.
2. Replace the menus in `src/content/menus/` and the specials in `src/data/plates.yaml`.
3. Rewrite the pages in `src/content/pages/`. **The allergen list is sample text. Replace it with
   your own or delete it.**
4. Change the address in `public/robots.txt`.

## Settings

Everything about the restaurant is in `src/site.config.ts`. Settings marked "optional" can be
deleted. Their part of the page goes too, unless the table says what's used instead.

| Setting | What it's for |
| --- | --- |
| `title` | The restaurant's name |
| `tagline` | Optional. Words after the name in the home page's title tag |
| `description` | Meta description of the home page, and of pages without one |
| `url` | The site's address, without a slash at the end |
| `locale` | Language and date order, such as `en-US` or `en-GB` |
| `author` | Optional. The author in the page heads, if it isn't the restaurant |
| `place` | Optional. The line at the top of every page. The street and town if left out |
| `intro` | Optional. A line or two under the opening hours at the top of the home page |
| `address` | Street, town and country, plus region and postal code if you use them |
| `addressLine` | Optional. The address as you'd say it, in "Find us". The street and town if left out |
| `directions` | Optional. Parking, buses and what to look for |
| `mapUrl` | Optional. A link to the place in a map app. Without it, Directions on phones goes to the address |
| `phone` | Optional. The whole number with country code. Every phone link uses it. Without it, there are none |
| `phoneShown` | Optional. The number the way you print it. The whole number if left out |
| `timeZone` | Such as `America/New_York` ([full list](https://en.wikipedia.org/wiki/List_of_tz_database_time_zones)) |
| `hours` | The week on one line. See [Hours](#hours) |
| `hoursSummary` | Optional. The line under the name before the script runs, true on any day. Made from the hours if left out |
| `clock` | `12` for "3 pm", `24` for "15:00" |
| `closures` | Optional. Days closed that the weekly hours don't cover. See [Hours](#hours) |
| `currency` | The three-letter code for search engines, and the symbol on the plate. `decimals` is optional: how many digits prices have after the point, `2` if left out. Use `0` for yen. The build stops at a price with more digits |
| `marks` | Optional. Dietary marks. See [Dietary marks](#dietary-marks) |
| `menuNote` | Optional. Printed after the marks at the top of the menu |
| `specials` | What you call the daily specials, and the words above the day buttons |
| `dish` | Optional. One dish for the plate, if you have no specials |
| `cuisine`, `priceRange` | Optional. For search engines |
| `groups` | Optional. A heading and a sentence or two about large groups |
| `order`, `reserve` | Optional. Links for the "Order online" and "Book a table" buttons |
| `giftCards` | Optional. A link in the footer |
| `nav` | Optional. More links in the header. On phones they're in the footer |
| `footer` | Optional. Links in the footer |
| `social` | Optional. Your profiles elsewhere. Shown in the footer and given to search engines |
| `copyright` | The first words of the footer |
| `defaultImage` | The picture for shared links, and its description. A photo in `src/assets/` is published as a copy, cropped to 1200 by 630. A picture in `public/` is used as it is |
| `credit` | The "Theme: Blueplate by PixelRaider" link in the footer |

If a setting is missing or has a mistake in it, the build stops and says which one.

### Hours

```ts
timeZone: 'America/New_York',
hours: 'Mon-Thu 6:30-15:00; Fri 11:00-14:00, 17:00-26:00; Sat 7:00-14:00',
```

- A semicolon separates days. A comma separates two openings on one day.
- Times use the 24-hour clock, whatever `clock` says. Write 5 pm as `17:00`. The build stops at
  `9-5`, which could be morning or evening.
- A day you leave out is closed. `Daily 8:00-16:00` is every day.
- For a night that ends after midnight, keep counting past 24. Friday in the example ends at 2 am,
  which is `26:00`. `17:00-2:00` means the same.

Holidays and vacations go in `closures`. `to` is the last closed day, and `note` is the reason:

```ts
closures: [
  { from: '2026-12-25', to: '2026-12-26', note: 'Christmas holiday' },
  { from: '2027-07-04' },
],
```

They're listed under the hours with their dates. Once a closure is over, the home page's script
takes it off the list. The other pages list it until you delete it from `closures`.

### Dietary marks

```ts
marks: [
  { code: 'V', label: 'vegetarian', diet: 'VegetarianDiet' },
  { code: 'N', label: 'contains nuts' },
],
```

`code` is printed beside the dish and `label` explains it at the top of the menu. `diet` is
optional: a [schema.org diet](https://schema.org/RestrictedDiet) for search engines. Dishes can
only use marks from this list. A menu's key only has the marks that menu uses.

## Menus

One file per menu in `src/content/menus/`. The file name is its link on the menu page:
`friday-supper.yaml` is at `/menu/#friday-supper`. A menu's file can't be called `main.yaml`.

```yaml
name: Friday supper
note: Fridays from 3 pm to 8 pm       # optional
order: 2                              # optional; the lowest is on the home page
sections:
  - name: Soup and salad
    note: With saltines               # optional
    items:
      - name: Navy bean soup
        price: Cup 4.00, Bowl 6.50
        marks: [GF]                   # optional
        description: Ham hock, onion and bay.   # optional
      - name: Fried lake perch
        price: Market price
      - name: Wedge salad
        price: 8.00
        soldOut: true                 # optional; strikes it through
```

`price` is a number, a word, or sizes with a price each, separated by commas. Numbers print without
the currency symbol, whether you write it or not. Write a decimal point, not a comma: `6.50`. Put quotes around text that has a colon followed by a space.

## Daily specials

They're in `src/data/plates.yaml`:

```yaml
week:
  mon:
    main: Pot roast and gravy
    sides: [Buttered greens, Mashed potato]
    price: 14.50
    with: coffee                      # optional; prints "with coffee"
dates:
  "2026-12-24":
    main: Baked ham and raisin sauce
    sides: [Scalloped potatoes, Green beans]
    price: 16.00
```

- Days are `mon`, `tue`, `wed`, `thu`, `fri`, `sat` and `sun`. A day you leave out has no button.
- A plate under `dates` replaces that weekday's plate on that date. Past dates do nothing.
- On a day with no plate, or a day you're closed, the page shows the next one with its day. After
  closing time, that day's plate stays up until midnight.
- The day buttons are for the next seven days, today included. A day you're closed has no button.
- Long names are set smaller to fit the plate. To let a long word break, put a soft hyphen in it:
  `"Hush\u00ADpuppies"`, in double quotes.
- With no specials, keep the file and leave `week:` and `dates:` empty. The plate then shows
  `dish` from the settings, or isn't shown at all.

The build puts every plate in the page and the script picks today's, so you don't need to publish
the site again each day.

## Pages

Each Markdown file in `src/content/pages/` is a page: `jobs.md` is at `/jobs/`. Link to it from
`nav` or `footer` in the settings.

```yaml
---
title: Jobs                           # the title tag, and the heading
heading: Work here                    # optional; a different heading on the page
description: Two open jobs at…        # optional; the first paragraph without it
image: ../../assets/kitchen.jpg       # optional; the picture for shared links
imageAlt: The kitchen at lunch        # optional
about: true                           # optional; tells search engines it's the about page
noindex: true                         # optional; keeps it out of search engines and the sitemap
---
```

A page can't be called `menu`, `index` or `404`.

## Photos

Photos go in `src/assets/` or beside a page. The theme publishes copies of them, without the camera
and the place a phone writes into a photo. Everything in `public/` is published as it is, with the
folders and files linked into it, so the build stops for a picture there with the camera's make,
model or serial number, or where it was taken, in its EXIF, XMP or IPTC data, including a second
picture that a phone keeps after the first. A copy made smaller can still have it. The build also
stops for metadata it can't read, such as compressed text in a PNG, and for a camera's raw files,
such as `.CR3`, `.NEF` or `.DNG`. A copyright, the creator's or the camera owner's name, or the
software may stay.

A file there is read as a picture when its name ends like one or its first bytes start like one,
whatever else its name says: a copy a photo program keeps, such as `IMG_0001.jpg_original`, a
camera's `.THM` or `.MPO`, or a name that starts with a dot or has no ending. A sidecar (`.xmp`)
is read as a photo's XMP. Only files whose endings can't be a picture's, such as `.css`, `.pdf` or
`.mp4`, are left unread.

SVG drawings are published as they are, from `public/`, `src/assets/` or beside a page. The build
stops for a drawing with the camera's make, model or serial number, or the place, in its text, such
as XMP in its metadata, and for one with a picture inside it that has them: a drawing made over a
phone photo can keep the whole photo in it. It also stops for a picture inside a drawing it can't
read, and for a compressed drawing (`.svgz`). In `src/`, it stops whether or not a page uses the
drawing.

Move such a photo to `src/assets/`, after saving a HEIC or raw file as a JPEG. Take sidecars and
copies kept by photo programs out of `public/`. Icons that browsers ask for by name, such as
`apple-touch-icon.png`, have to stay in `public/`: save them again without that data.

A page or component of your own can put a photo on the site as it is. For a photo's `.src`, or an
import that ends in `?url`, Astro copies the photo into `dist/_astro/`, or writes a small one into
the page itself. At the end, the build stops for a picture in `dist/` with that data, and for one
written into a page, a script or styles, and names the file. It takes such a file out of `dist/`
again. Delete `dist/` before you build again.

The build doesn't check these, so keep photos with that data out of them:

- The JSON files that Google Takeout writes beside each photo, which can hold the place: take them
  out of `public/`
- PDFs, videos and archives such as `.zip`. The build doesn't open them, and a PDF made from
  photos or an archive of photos keeps their data, as a video from a phone keeps the place.
- A photo that a page or endpoint of your own writes into a file that isn't a picture, a page, a
  script or styles, such as a `.json` file
- `astro dev`, which shows `public/` and your photos as they are, on your own computer. The checks
  run with `astro build`.

## Printing

`/menu/` has a print style. Print it from the browser to get the menus in two columns, with the
name, address and phone number at the top. The demo's three menus take two sheets.

## Colors and fonts

Every color, font, size and space is in `src/styles/tokens.css`. The plate, the counter and the
stools use the same colors as the text and buttons:

```css
--color-sky: oklch(90% 0.04 228);     /* background */
--color-plate: oklch(56% 0.105 241);  /* the plate and the double rules */
--color-well: oklch(47% 0.105 244);   /* the parts the names sit on */
--color-red: oklch(51% 0.19 27);      /* buttons, menu sections and the counter */
```

- Keep text at a contrast of 4.5 to 1: `--color-ink` and `--color-muted` on `--color-sky` and
  `--color-china`, and `--color-china` on `--color-well`, `--color-red` and `--color-coffee`.
- Run `npm run art` after changing colors. It draws `public/favicon.svg` and
  `public/og-default.png` again. Skip it if you've replaced them with your own.
- For other fonts, change the `fonts` list in `astro.config.mjs`, then `--font-display` and
  `--font-body`. If the new display font is wider than Besley, lower `--plate-type` until the
  names fit the plate again. `0.9` makes them a tenth smaller.

## Publishing

The build is a folder of plain files, so `dist/` works on any host. Set `url` first.

- Cloudflare Pages: build command `npm run build`, output directory `dist`, and a
  `NODE_VERSION` variable set to `24`.
- Netlify: build command `npm run build`, publish directory `dist`.
- Vercel: choose the Astro preset.

**In a subfolder:** for an address like `https://example.com/restaurant/`, add
`base: '/restaurant'` to `astro.config.mjs`. Links in the settings and in Markdown follow it. Links
written as HTML tags don't, so include the folder in those.

## Removing the credit

Set `credit: false` in `src/site.config.ts`, or delete the line.

## License

MIT © 2026 PixelRaider (Ian Howells). See [LICENSE](./LICENSE). Nettie's Lunchroom, Marrow Falls
and the people in the demo are fictional.
