# Orrin 38: animated showcase site

A scroll-driven 3D product page in plain HTML, CSS and JavaScript. No build step.

## Run it

    npx serve .

Then open the address it prints.

## Where things are

| File | What it does |
|---|---|
| `index.html` | All the words and sections |
| `css/style.css` | Layout and type. Portrait layout starts at the `max-aspect-ratio` rule |
| `js/main.js` | `THEMES` (colours), `POSES` (where the watch is at each scroll point), controls |
| `js/watch.js` | Builds the 3D watch from code |
| `assets/poster.webp` | Still image shown before 3D loads, or if WebGL is missing |
| `vendor/three.min.js` | three.js 0.160.0 (MIT licence) |

## Make it yours

1. Change the words in `index.html`.
2. Change the colours in `THEMES`.
3. Move the camera work by editing `POSES`: position, size, rotation, `open` (exploded) and `night`.
4. Replace the watch: load your own `.glb` model into `rig` in `js/main.js`. That needs GLTFLoader, which in turn means moving three.js to ES modules.

## Put it online

Push the folder to GitHub, then import the repository in Vercel, Netlify or Cloudflare Pages.
Choose "no framework", leave the build command empty and use the root folder as output.
