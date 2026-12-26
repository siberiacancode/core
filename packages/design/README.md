# ◈ Design

Inspect Figma JSON locally and export selected layers to HTML, React or Vue.

[SiberiaCanCode](https://siberiacancode.dev/)

## Installation

Use Node.js 24 and run these commands from the repository root.

```sh
pnpm install
cd packages/design
```

## Usage

Add your Figma REST response at `designs/my-project/document.json` before running the viewer.

```sh
pnpm run ui designs --open
```

Choose a project, open a page and select a layer. In **Code**, choose a framework and style format. Use the eye icon for an HTML preview or download the source ZIP from the menu.

## CLI

Run the local CLI from the package directory. If you linked the package, you can also use `core-design` directly.

```sh
pnpm --silent run cli ui designs/my-project/document.json --port 5180 --open
pnpm --silent run cli validate designs/my-project
pnpm --silent run cli list designs/my-project --page PAGE_ID
pnpm --silent run cli export designs/my-project --node NODE_ID --framework vue --css tailwind --out ./output
```

For automation, validate first and use the IDs returned by `list`. Errors exit with status 1. Omit `--out` for JSON on stdout. With `--out`, specify a new directory.

| Option          | Values                                                                                                  |
| --------------- | ------------------------------------------------------------------------------------------------------- |
| `--framework`   | `html` (default), `react`, `vue`                                                                        |
| `--css`         | HTML supports `plain` (default) or `tailwind`. React and Vue support `tailwind` (default) or `modules`. |
| `--format json` | Export a source node. Omit both framework and CSS options.                                              |
| `--layout`      | `exact` (default) or `adaptive` for Auto Layout                                                         |
| `--variables`   | Optional path to the variables response for validate, list and export                                   |

Vue exports use `<script setup lang="ts">`. Keep sibling components, styles and assets together. For Tailwind, include the generated files in your Tailwind 4 sources.

## Projects

Place a Figma REST file response in `designs/<project>/document.json` and optional local variables in a sibling `variables.json`. These filenames are local conventions. Each CANVAS is a page. An INSTANCE can reference a COMPONENT on any page of the same document. Export vector paths and supply image assets for accurate rendering.

## Development

```sh
pnpm run types
pnpm run lint:check
pnpm run format:check
pnpm run unit-test
pnpm run build
```

The build produces a standalone `dist/index.html`. Use the local server to save comments to disk.
