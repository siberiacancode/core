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

## Animations

Run `node bin/bin.ts ui examples/loading` from the package directory to open the [loading example](examples/loading/document.json). The first page shows a pulsing skeleton, a spinning square, a jumping dot and a morphing shape. Select **Morph instance** and expand **Design → Animation → CSS keyframes** to inspect and copy the custom rule inherited from **Morph**. Component definitions stay static on the viewer canvas. Instances and exported components play their animations.

The viewer and HTML, React and Vue exports turn timed Figma variants into CSS keyframes. Use `AFTER_TIMEOUT` with a `NODE` action, `CHANGE_TO` and a destination component ID. Delays and durations are in milliseconds. A chain returning to the first variant loops. A chain ending at a variant without a timer holds its last frame.

`SMART_ANIMATE` interpolates opacity and relative rotation (radians, shortest turn). Use intermediate quarter turns for a spinner. Nested layers must match by type and unique name under the same parent. Supported easing values are `LINEAR`, `EASE_IN`, `EASE_OUT` and `EASE_IN_AND_OUT`. Other easing values use linear timing. An instant transition switches at the end of the delay.

For a preset, add this field to a layer in `document.json`. Choose `spin`, `pulse` or `bounce`.

```json
{
  "sharedPluginData": {
    "design-animations": {
      "animation": "spin 1s linear infinite"
    }
  }
}
```

For custom motion, supply one named keyframe rule and put the name and duration first in the animation shorthand.

```json
{
  "sharedPluginData": {
    "design-animations": {
      "animation": "jump 800ms ease-in-out infinite",
      "keyframes": "@keyframes jump { 50% { translate: 0 -8px; } }"
    }
  }
}
```

Keyframes accept opacity, transform, rotate, scale, translate, background-color, color, border-radius, width and height. External resources and arbitrary stylesheet rules are excluded. When fetching a file from Figma, include `plugin_data=shared` to retrieve shared data written by a plugin. The `design-animations` namespace is interpreted by Core Design. A valid custom animation takes priority over timed variants on that layer. Both paths respect reduced motion.

Core Design only reads registered namespaces. It preserves unrelated plugin data. Invalid animation settings produce a warning with the source layer ID and field path. Instances sharing the same invalid component settings report the problem once.

Each generated stylesheet shares identical keyframes across layers, including layers with different speeds. Layers with the same timing share an animation rule. The viewer generates a separate stylesheet for each mounted top-level frame.
