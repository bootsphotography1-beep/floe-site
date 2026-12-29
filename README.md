# floe-site

The website of [floe](https://github.com/bootsphotography1-beep/drift-browser), a calm, open source browser for Mac and Windows: https://bootsphotography1-beep.github.io/floe-site/

One page. Open `index.html` through any static server, for example `python3 -m http.server`.

- `index.html` holds the page and its styles. Colors, the S-curve and the brush mark come from floe.
- `site.js` runs the time-of-day view, the launch bars and everything that moves with the page.
- `marks.js` draws the water marks: the sea under the window, the small pictures, the letters and the big name.
- `img` holds pictures of the real app. The sites shown in them are made up.
- `room.js` is the desk on the ice, made with [three.js](https://threejs.org). It is loaded only when somebody gets near it. Its source is `src/room.js`; after a change, build it again:

  ```sh
  npm install --no-save three@0.188.0 esbuild@0.25.0
  npx esbuild src/room.js --bundle --minify --format=esm --legal-comments=inline --outfile=room.js
  ```

With reduced motion turned on, nothing moves by itself and the 3D scene is never loaded.

## License

[MIT](LICENSE). three.js is under the [MIT license](LICENSE-three.txt) too. Junicode is under the [SIL Open Font License 1.1](fonts/OFL-Junicode.txt).
