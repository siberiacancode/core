<div align="center">
  <a href="https://siberiacancode.dev/docs/design/">
    <picture>
      <img alt="Core Design logo" src="https://siberiacancode.dev/branding/design.png" height="128">
    </picture>
  </a>
  <h1>Core Design</h1>
</div>

Inspect Figma layers locally, share a static viewer or export a selection to HTML, React or Vue. Use the CLI to give a coding agent the exact layer JSON and assets it needs.

[![Core Design — Local-first. Figma-native. AI-ready.](https://raw.githubusercontent.com/siberiacancode/core/main/packages/design/assets/banner.png)](https://siberiacancode.dev/docs/design/)

## Documentation

Visit [siberiacancode.dev/docs/design](https://siberiacancode.dev/docs/design/) for the full documentation and examples.

## Getting started

```bash
npm install @siberiacancode/design
```

Place your Figma JSON file in `design/document.json`.

```bash
npx core-design ui design --open
```

Select a layer and open **Code** to preview or download the source.

## Assets and CLI

Save the Figma image fills response as `fills.json`. Run the following command while its download URLs are valid.

```bash
npx core-design images fills.json --out design/images.json
```

The command saves PNG and JPEG files in `design/images/` and maps each Figma reference to a relative path in `images.json`. Keep both together. Place project fonts in `design/fonts/` or pass `--fonts` to the CLI.

```bash
npx core-design validate design
npx core-design list design
npx core-design export design --node 1:2 --format json
npx core-design export design --node 1:2 --framework react --css modules --out ./selection
```

Use a node ID from `list`. Without `--out`, agents receive source text in `files` and a map from export paths to local files in `assets`. With `--out`, the CLI copies the selection and its assets into a new directory.

## React

Place `document.json` in `public/design/` and render the full viewer on a page. For images, include `images.json` and `images/` alongside it. For custom fonts, add `fonts.css` with local `@font-face` URLs such as `url(./fonts/inter.woff2)`.

```tsx
import { Design } from '@siberiacancode/design/react';

const DesignPage = () => <Design src='/design' />;

export default DesignPage;
```

To publish a [static site](https://siberiacancode.dev/docs/design/static-site/), run `npx core-design build design` and deploy `dist/`.
