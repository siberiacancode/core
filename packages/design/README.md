# 🔮 design

Inspect Figma layers locally and export them to HTML, React or Vue.

## Installation

Use Node.js 24 and run these commands from the repository root.

```bash
pnpm install
cd packages/design
```

## Usage

Save the Figma file response as `designs/my-project/document.json`. To resolve local variables, place the variables response in `designs/my-project/variables.json`.

```bash
pnpm run ui designs --open
```

Select a layer and open **Code**. Choose a framework and a styling option, then preview the result or download the source files.

The local server saves comments in the project directory. The standalone viewer built with `pnpm run build:standalone` includes all local projects and comments in `dist/index.html`. New comments in that viewer stay in browser storage.

## CLI

| Command            | Description                                        |
| ------------------ | -------------------------------------------------- |
| `ui [input]`       | Open the viewer for a directory or JSON file       |
| `validate <input>` | Check the document and variables and list page IDs |
| `list <input>`     | List layers and their IDs                          |
| `export <input>`   | Export a layer to source files or JSON             |

Use the page ID from `validate` and the layer ID from `list`.

```bash
pnpm --silent run cli validate designs/my-project
pnpm --silent run cli list designs/my-project --page PAGE_ID
pnpm --silent run cli export designs/my-project --node NODE_ID --framework vue --css tailwind --out ./output
```

| Flag                | Description                                                                                               |
| ------------------- | --------------------------------------------------------------------------------------------------------- |
| `--variables`       | Path to a separate variables file                                                                         |
| `--framework`       | `html` (default), `react` or `vue`                                                                        |
| `--css`             | HTML supports `plain` (default) and `tailwind`. React and Vue support `tailwind` (default) and `modules`. |
| `-f, --format json` | Export the source node. Omit `--framework` and `--css`.                                                   |
| `--layout`          | `exact` (default) or `adaptive` for Auto Layout                                                           |
| `-o, --out`         | Write files to a new directory. Omit this flag to print JSON to stdout.                                   |

Use `pnpm run cli export --help` for command options. Errors return exit code 1.
