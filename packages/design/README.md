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

Save the [Figma file response](https://developers.figma.com/docs/rest-api/file-endpoints/) as `design/document.json`. Include `geometry=paths` for vector icons.

```bash
npx core-design ui design --open
```

Select a layer and open **Code** to preview or download the source.

## React

Place `document.json` in `public/design/` and render the full viewer on a page.

```tsx
import { Design } from '@siberiacancode/design/react';

export default function DesignPage() {
  return <Design src='/design' />;
}
```

To publish a [static site](https://siberiacancode.dev/docs/design/static-site/), run `npx core-design build design` and deploy `dist/`.
