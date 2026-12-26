# 🔮 design

Inspect Figma layers locally and export them to HTML, React or Vue.

## Installation

```bash
npm install @siberiacancode/design
```

## Usage

Save the [Figma file response](https://developers.figma.com/docs/rest-api/file-endpoints/) as `design/document.json`. Request `geometry=paths` to include vector paths for icons and illustrations.

```bash
npx core-design ui design --open
```

Select a layer on the canvas and open **Code**. Choose a framework and a styling option, then preview the result or download the source files.

To export from the terminal, run `validate` to find the page ID and `list` to find the layer ID. Replace `0:1` and `1:6` with the IDs from your project.

```bash
npx core-design validate design
npx core-design list design --page 0:1
npx core-design export design --node 1:6 --framework react --css modules --out ./output
```

Open `output/Design.tsx` and `output/Design.module.css` to inspect the generated React component and its styles. Choose a new output directory for each export.

### Static site

```bash
npx core-design build design
```

Deploy the contents of `dist/` to any static host at the site root or a subpath such as `/design/`. The viewer loads projects on demand over HTTP. Rebuild and redeploy to publish changes.

The build includes design data, image fills and matching fonts. Anyone with access to the site can download them. Comments and live reload are disabled. The build skips `comments.json`.

To use shared fonts or change the output directory, run the following command.

```bash
npx core-design build design --fonts "./shared fonts" --out ./public/design
```

Choose an empty directory or reuse a previous Core Design build directory.

## Project files

Only `document.json` is required. The viewer and CLI automatically read the other files from the same directory.

| File             | Purpose                                                        |
| ---------------- | -------------------------------------------------------------- |
| `document.json`  | Figma file or file nodes response                              |
| `variables.json` | Local variables response for resolving design tokens and modes |
| `images.json`    | Image fills indexed by `imageRef`                              |
| `comments.json`  | Comments saved by the local viewer                             |

### Fonts

Place unpacked `ttf`, `otf`, `woff` or `woff2` files in `fonts/` next to `document.json`. The viewer scans subfolders. No system installation is required.

```text
design/
  document.json
  fonts/
    Nunito.ttf
    JetBrainsMono.ttf
    OverpassMono.ttf
    PixelifySans.ttf
```

To share one font directory across projects, override the default folder with a relative or absolute path.

```bash
npx core-design ui design --fonts "./shared fonts" --open
```

File names are up to you. The viewer matches Figma's `fontFamily` to the family names inside each font. For example, `JetBrainsMono.ttf` can match `JetBrains Mono`. Renaming a file does not change its family. Use a variable font covering the weights you need or include separate files for each weight and style. For split web fonts, include the subsets for all scripts in the design.

The canvas, code preview and raster exports use the project fonts. Standalone viewer builds embed matching fonts. Generated source files reference font families, so load the fonts separately in your app.

### Image fills

Save the response from `GET /v1/files/{file_key}/images` as `fills.json`. This endpoint maps image references in fills and strokes to temporary URLs. The rendered-node endpoint `GET /v1/images/{file_key}` returns a different format.

Run this command while the URLs are valid. Use a trusted response because the command downloads the images.

```bash
npx core-design images fills.json --out design/images.json
```

The command creates a new file and preserves the Figma `meta.images` mapping, replacing HTTPS URLs with PNG or JPEG data URLs for offline use. If you already have this offline file, place it next to `document.json` and skip the download.

The viewer, validator and exporter read images without network requests. Missing references and remote URLs produce warnings. Invalid image responses fail validation. Entries in `images.json` take precedence over embedded images with the same key.

## Viewer

- **Copy link** copies the selected layer's URL. Selecting a layer also updates the address bar. Recipients need access to the same viewer and project.
- **Go to component** opens the source component of a local instance, even on another page.
- The viewer remembers the theme and panel visibility in browser storage.

## CLI

Use [images](#image-fills) to prepare offline assets. Run `npx core-design <command> --help` for all options.

### ui

Open a project directory, a directory containing multiple projects or a JSON file. The default directory is `designs`.

```bash
npx core-design ui design --open
```

- `--fonts` selects a font directory instead of the project’s `fonts/` folder.
- `--open` opens the viewer in your browser.
- `--port, -p` sets the local server port.

### validate

Check the document, variables and image references. The JSON result includes validation issues and page IDs.

```bash
npx core-design validate design
```

### list

List layer IDs, names, types and parent IDs. Omit `--page` to include all pages.

```bash
npx core-design list design --page 0:1
```

### export

Export a layer to HTML, React, Vue or the original node JSON.

```bash
npx core-design export design --node 1:6 --out ./html
npx core-design export design --node 1:6 --framework vue --css tailwind --out ./vue
npx core-design export design --node 1:6 --format json --out ./node
```

| Option                     | Description                                                                                               |
| -------------------------- | --------------------------------------------------------------------------------------------------------- |
| `--node`                   | Layer ID from `list`. Optional when there is only one root layer.                                         |
| `--framework`              | `html` (default), `react` or `vue`                                                                        |
| `--css`                    | HTML supports `plain` (default) and `tailwind`. React and Vue support `tailwind` (default) and `modules`. |
| `--layout`                 | `exact` (default) preserves layer bounds. `adaptive` uses flexbox for Auto Layout.                        |
| `--format json`, `-f json` | Export the source node. Omit `--framework` and `--css`.                                                   |
| `--out`, `-o`              | Write files to a new directory. Omit this option to print JSON to stdout.                                 |

The `validate`, `list` and `export` commands accept `--page`, `--variables` and `--images` to select a page or override the default file paths. Errors return exit code 1.

## Programmatic usage

Use the same project files to generate a React component in Node.js.

```typescript
import { createDesignProject, generateCode, validateDesign } from '@siberiacancode/design';
import { readFile, writeFile } from 'node:fs/promises';

const document = JSON.parse(await readFile('design/document.json', 'utf8'));
const result = validateDesign(document);

if (!result.valid) throw new Error(JSON.stringify(result.issues));

const project = createDesignProject(result.file, result.meta);
const page = project.pageScene('0:1');
const layer = page.byId.get('1:6');

if (!layer) throw new Error('Layer not found');

const { files } = await generateCode(layer, { framework: 'react', styles: 'modules' });

await writeFile('Design.tsx', files['Design.tsx'], { flag: 'wx' });
```

Pass parsed variables and image fills as `validateDesign(document, variables, images)`. Use `undefined` for missing variables.

## Standalone viewer

From `packages/design` in the core repository, run `pnpm run build:standalone` to bundle the projects in `designs/` into a single `dist/index.html` without comments.
