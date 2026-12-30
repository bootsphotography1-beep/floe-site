# floe-site

The website of [floe](https://github.com/bootsphotography1-beep/drift-browser), a calm, open source browser for Mac and Windows: https://bootsphotography1-beep.github.io/floe-site/

One page. Open `index.html` through any static server, for example `python3 -m http.server`.

- `index.html` holds the page, its styles and the first state of the window. Colors, the S-curve and the brush mark come from floe.
- `browser.js` is floe in small: the window that floats beside the text, and the one to try. Its rows, wording and six inks follow the app. The sites in it are made up, and it never asks the network for a page. `SCENES` says what the window shows next to each part of the text.
- `icons.js` holds the icons in that window. They are the ones the app uses.
- `site.js` runs the story, the window to try, the launch bars and everything that moves with the page.
- `sprites.js` draws the things made of characters: the ice behind the window, the pile of tabs, the lock and the ribbon of water between two parts. They are small 3D shapes, and the characters are picked by how well they fit. It also holds the one clock that everything on the page moves by.
- `marks.js` draws the water marks: the sea under the window, the letters and the big name.
- `prints.js` shows the ink prints: the sun behind the window, the forest on the privacy stage and the peak near the end. They grow out of their horizon, and after that only the water moves. It also changes one place in the window into the next, cell by cell. The day slider has its dots from here too.
- `src/prints.mjs` paints those prints and the paper grain and saves them as small pictures in `img` (`print-*.png` and `paper-*.png`). Three tones each, with an 8 by 8 Bayer pattern for the sky and the water and Floyd-Steinberg for the shapes. It needs nothing but Node. After a change, run `node src/prints.mjs`, or name one: `node src/prints.mjs peak`.
- `img/sky` holds floe's four new tab places at five hours of the day, painted with the app's own scenery and light. `img/card.webp` is the picture that links to the page show.

On a wide page the window stays beside the text and changes with it. On a narrow one every part has a window of its own. With reduced motion turned on, nothing moves by itself, the things made of characters stand still, and the window changes at once. Phones get fewer characters and fewer pictures a second.

The page keeps one note in the browser (`localStorage.floe`), so the opening plays only on the first visit.

## License

[MIT](LICENSE). The icons in the window are from [Lucide](https://lucide.dev), under the [ISC license](LICENSE-lucide.txt). The sun and moon of the light switch are from the free set of [Hugeicons](https://hugeicons.com), under the [MIT license](LICENSE-hugeicons.txt). Junicode is under the [SIL Open Font License 1.1](fonts/OFL-Junicode.txt). The sidebar proportions are adapted from Laris Lite by Thestudios, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
