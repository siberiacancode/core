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

Select a layer to update the address bar. **Copy link** in its context menu copies the project, page and layer URL. Recipients need access to the same viewer and project. For a local instance, **Go to component** opens its source component, including variants on another page.

Theme and panel visibility persist in local storage. Install project fonts locally for accurate text metrics.

The local server saves comments in the project directory. The standalone viewer built with `pnpm run build:standalone` includes all local projects and comments in `dist/index.html`. New comments in that viewer stay in browser storage.

## Figma image fills

Save the response from [GET /v1/files/{file_key}/images](https://developers.figma.com/docs/rest-api/file-endpoints/) as `images.json` next to `document.json`. This endpoint maps `fills[].imageRef` and `strokes[].imageRef` to temporary URLs. The rendered-node endpoint `GET /v1/images/{file_key}` has a different response format.

```json
{
  "error": false,
  "status": 200,
  "meta": { "images": { "example-ref": "https://example.org/image.png" } }
}
```

For offline rendering, save the original response as `fills.json` and run the following command while the URLs are valid. Use only a trusted response. The command downloads HTTPS images and creates a new file without overwriting existing files.

```bash
pnpm --silent run cli images fills.json --out designs/my-project/images.json
```

The offline file keeps the same keys and replaces URLs with PNG or JPEG data URLs. This is a local convention. The viewer, validator and exporter read the file automatically without network requests. Missing references and remote URLs produce warnings. Invalid image responses fail validation. Projects without images can omit this file. Local entries take precedence over legacy embedded images with the same key.

In JavaScript, call `validateDesign(documentResponse, variablesResponse, imageFillsResponse)`. Use `undefined` for missing variables.

## CLI

| Command                       | Description                                                |
| ----------------------------- | ---------------------------------------------------------- |
| `ui [input]`                  | Open the viewer for a directory or JSON file               |
| `validate <input>`            | Check the document, variables and images and list page IDs |
| `images <input> --out <file>` | Save a trusted image fills response for offline use        |
| `list <input>`                | List layers and their IDs                                  |
| `export <input>`              | Export a layer to source files or JSON                     |

Use the page ID from `validate` and the layer ID from `list`.

```bash
pnpm --silent run cli validate designs/my-project
pnpm --silent run cli list designs/my-project --page PAGE_ID
pnpm --silent run cli export designs/my-project --node NODE_ID --framework vue --css tailwind --out ./output
```

| Flag                | Description                                                                                               |
| ------------------- | --------------------------------------------------------------------------------------------------------- |
| `--images`          | Override the image fills file for validate, list and export                                               |
| `--variables`       | Path to a separate variables file                                                                         |
| `--framework`       | `html` (default), `react` or `vue`                                                                        |
| `--css`             | HTML supports `plain` (default) and `tailwind`. React and Vue support `tailwind` (default) and `modules`. |
| `-f, --format json` | Export the source node. Omit `--framework` and `--css`.                                                   |
| `--layout`          | `exact` (default) or `adaptive` for Auto Layout                                                           |
| `-o, --out`         | Write files to a new directory. Omit this flag to print JSON to stdout.                                   |

Use `pnpm run cli export --help` for command options. Errors return exit code 1.
