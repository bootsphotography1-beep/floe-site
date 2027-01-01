# floe-site

The website of [floe](https://github.com/bootsphotography1-beep/drift-browser), a calm, open source browser for Mac and Windows: https://bootsphotography1-beep.github.io/floe-site/

One page. Open `index.html` through any static server, for example `python3 -m http.server`.

- `index.html` holds the page, its styles and the first state of the window. The S-curve and brush mark come from floe. The page uses warm paper and blue ink. The interactive window has its own day and night switch.
- `browser.js` is floe in small: the window that floats beside the text, and the one to try. Its rows and wording follow the app. The scenery changes with each scene. The sites in it are made up, and it never asks the network for a page. `SCENES` says what the window shows next to each part of the text.
- `icons.js` holds the icons in that window. They are the ones the app uses.
- `site.js` runs the story, the window to try, the launch bars and everything that moves with the page.
- `inks.js` colors individual marks in the sun, forest, section breaks, brush stroke and water. It uses the 8 by 8 Bayer pattern and 3 px cells from `pattern.js`.
- `art.js` paints the opening and closing pictures. The last one is a sunset with the name in the water. Its layers drift on a loop of 24 seconds. As somebody scrolls through it the sun goes down, the sky gets deeper, the reflection gets narrower and the name rises out of the water.
- `dawn.js` is the first one. It stands over the page while it loads and goes away dot by dot as somebody scrolls. It is drawn in a worker, so the page never waits for it. Browsers that cannot do that draw it on the page.
- `sprites.js` draws the things made of characters: the ice behind the window, the lock and the ribbon of water between two parts. They are small 3D shapes, and the characters are picked by how well they fit.
- `marks.js` draws the sea under the window.
- `prints.js` shows the ink prints: the sun behind the window and the forest on the privacy stage. They grow out of their horizon, and after that only the water moves. It also changes one place in the window into the next, cell by cell. The day slider has its dots from here too.
- `scroll.js` holds what follows the scroll and nothing else: three bands of mist before the privacy part, the loose dots that close into an ensō around the lock, and the petals under the window to try. It goes back when somebody scrolls back. `follow` measures how far something has come, and the closing picture uses it too. Nothing is drawn while the page rests.
- `clock.js` is the one clock that everything on the page moves by. `pattern.js` holds the curve and the dot pattern, which the worker needs too.
- `src/prints.mjs` paints those prints and the paper grain and saves them as small pictures in `img` (`print-*.png` and `paper-*.png`). Three tones each, with an 8 by 8 Bayer pattern for the sky and the water and Floyd-Steinberg for the shapes. It needs nothing but Node. After a change, run `node src/prints.mjs`, or name one: `node src/prints.mjs sun`.
- `img/sky` holds floe's four new tab places at five hours of the day, painted with the app's own scenery and light. `img/card.webp` is the picture that links to the page show.

On a wide page the window stays beside the text and changes with it. On a narrow one every part has a window of its own. With reduced motion turned on, nothing moves by itself or with the scroll: the sun is down, the name and the ensō are finished, the petals lie still and one band of mist stays. The things made of characters stand still too, and the window changes at once. Phones get fewer characters and fewer pictures a second.

For a new Mac release, change the file name in the two `Download for Mac` links and the one line `class="build"` at the end of `index.html`.

The page keeps nothing in the browser. A link to a part of the page (`#privacy`) opens there, without the picture in front.

## License

[MIT](LICENSE). The icons in the window are from [Lucide](https://lucide.dev), under the [ISC license](LICENSE-lucide.txt). The sun and moon of the light switch are from the free set of [Hugeicons](https://hugeicons.com), under the [MIT license](LICENSE-hugeicons.txt). The only typeface is Work Sans, cut down to Latin and the weights 400 to 700 (`fonts/work-sans.woff2`), under the [SIL Open Font License 1.1](fonts/OFL-WorkSans.txt). The sidebar proportions are adapted from Laris Lite by Thestudios, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
