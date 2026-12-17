# 🔮 apicraft

Generate types, requests and hooks for your API with one command.

## Installation

```bash
npm install @siberiacancode/apicraft
```

## Usage

Create `apicraft.config.ts`:

```typescript
import { defineConfig } from '@siberiacancode/apicraft';

export default defineConfig([
  {
    input: 'api.yaml',
    output: 'generated/api',
    instance: 'fetches',
    nameBy: 'path',
    groupBy: 'tags'
  }
]);
```

Then use:

```bash
npx apicraft generate
```

## Migrating from the previous release

ApiCraft runs on Node.js 22.13 or later. Replace `export default apicraft([...])` in your config with `export default defineConfig([...])`. Importing the config has no side effects. Calling `apicraft` now generates files. The CLI alone offers to install missing dependencies.

```ts
import { apicraft, parseOpenApi } from '@siberiacancode/apicraft';

import config from './apicraft.config';

const document = await parseOpenApi('./api.yaml');
console.info(document.info?.title);
await apicraft(config);
```

`parseOpenApi` validates one OpenAPI 3.0 or 3.1 document and bundles its references using Redocly. It returns an `Oas3Definition | Oas3_1Definition` without writing output. Replace Hey API's `parser` settings with `filters` and plugin options. Remove third-party plugins and use the built-in plugin names.

## CLI

### generate

```bash
npx apicraft generate
```

- `--input, -i` - Path to input OpenAPI specification file (YAML or JSON)
- `--output, -o` - Path to output folder for generated files
- `--config, -c` - Path to a specific configuration file
- `--watch, -w` - Generate immediately and regenerate on local changes

### Watch mode

```bash
npx apicraft generate --watch
npx apicraft -w -c ./apicraft.config.ts
npx apicraft -w -i ./openapi.yaml -o ./generated/api
```

ApiCraft watches the configuration file, its local imports, local OpenAPI inputs and files reached through nested `$ref` references. JavaScript and TypeScript configurations support `.js`, `.ts`, `.mjs`, `.mts`, `.cjs` and `.cts`. Run the CLI from your project directory so relative input and output paths resolve correctly.

Each local change regenerates every client in the configuration, including clients that use remote URLs. ApiCraft calls `input` functions again, fetches remote sources again and updates the list of watched files after a successful run. Remote changes alone do not trigger generation. To refresh a custom authenticated request on every run, pass `input: () => fetch(url, options)`.

Rapid edits are grouped together. Edits during generation queue another run after the current one finishes. A configuration or OpenAPI error leaves the last successful output in place. Save the corrected file to retry, or press `Ctrl+C` to stop.

## Configuration

Apicraft consumes an array of options exported from `apicraft.config.ts`.

### `input`

Each configuration generates an independent client. Within one configuration, combine YAML or JSON files, URLs, document objects, `Response` objects and functions returning one or more sources. Functions may be synchronous or asynchronous. References resolve relative to their own source. Identical models with the same name are shared. Conflicting definitions, routes or operation IDs stop generation and identify both sources.

```ts
import { defineConfig } from '@siberiacancode/apicraft';

export default defineConfig([
  {
    input: ['./users.yaml', () => fetch('https://example.org/orders.json')],
    output: './generated/backend',
    filters: {
      include: [
        { paths: ['/api/users/**'], methods: ['GET'] },
        { tags: ['orders'], operationIds: [/^list/] }
      ],
      exclude: { deprecated: true },
      schemas: ['Shared*']
    }
  }
]);
```

### `filters`

Rules use the original paths before `baseUrl` is applied. All conditions in one rule must match. Any rule in an array can match. Exclusions take priority. For paths, tags and operation IDs use exact strings, regular expressions or wildcards. A single `*` stays within one path segment, while `**` crosses slashes.

Without filters all models are kept. With operation filters, the client includes every model referenced by selected operations, including indirect and recursive dependencies. Set `schemas` to an array of original model name patterns to include extra models, `'all'` to include every model or `'used'` to keep only dependencies.

### `output`

Use a directory path or `{ path: './generated', clean: true, indexFile: false }`. The index is enabled by default. Cleaning is opt-in and removes only files carrying ApiCraft's generated header. On macOS and Windows use native paths for output directories. Generated module imports use forward slashes.

### `baseUrl`

`baseUrl` lets you describe the path prefix that every request should strip while generating the
client. This is particularly useful when a reverse-proxy rewrites the upstream path.

```ts
import { defineConfig } from '@siberiacancode/apicraft';

export default defineConfig([
  {
    input: 'api.yaml',
    output: 'generated/api',
    baseUrl: '/api', // drop /api when generating request paths
    instance: 'fetches'
  }
]);
```

### `runtimeInstance`

Set the `instance` option to an object to keep using an HTTP client you already initialize at runtime
while still benefiting from generated request helpers. The `runtimeInstancePath` is an import that apicraft will use instead of creating a new instance.

```ts
export default defineConfig([
  {
    input: 'api.yaml',
    output: 'generated/api',
    baseUrl: '/api',
    instance: {
      name: 'axios',
      runtimeInstancePath: './src/lib/http/axiosInstance' // must export { instance }
    }
  }
]);
```

Also in that file you can define custom request return type/interface that will be used instead of default one:

```ts
export type ApicraftApiResponse<Data, Error> = AxiosResponse<Data | Error>;
```

## Client Instances

Apicraft supports three HTTP client instances:

### Fetches

Uses `@siberiacancode/fetches` for making requests:

```json
{
  "input": "api.yaml",
  "output": "generated/api",
  "instance": "fetches"
}
```

### Axios

Uses `axios` for making requests:

```json
{
  "input": "api.yaml",
  "output": "generated/api",
  "instance": "axios"
}
```

### Ofetch

Uses `ofetch` for making requests:

```json
{
  "input": "api.yaml",
  "output": "generated/api",
  "instance": "ofetch"
}
```

When using `runtimeInstancePath` with ofetch, export the same typed instance as the generated client. This overload lets requests infer their response type even when the configuration accepts multiple response formats.

```ts
import type { $Fetch, FetchOptions, FetchRequest, ResponseType } from 'ofetch';

import { ofetch } from 'ofetch';

interface Instance extends $Fetch {
  <T>(request: FetchRequest, options?: FetchOptions<ResponseType>): Promise<T>;
}

export const instance: Instance = ofetch.create({ baseURL: '/api' });
```

## Plugins

### TypeScript

Each client includes one `types.gen.ts` file by default. Import types from the output directory or directly from this file. To override defaults, add one `typescript` entry to `plugins`.

```ts
import { defineConfig } from '@siberiacancode/apicraft';

export default defineConfig([
  {
    input: './api.yaml',
    output: './generated',
    plugins: [{ name: 'typescript', declaration: 'interface', jsdoc: true }]
  }
]);
```

| Option            | Default     | Effect                                                        |
| ----------------- | ----------- | ------------------------------------------------------------- |
| `declaration`     | `'type'`    | Use `'interface'` for named object types.                     |
| `arrayType`       | `'generic'` | Use `'array'` for `T[]` instead of `Array<T>`.                |
| `enums`           | `'union'`   | Use `'const'` to export a constant object and its value type. |
| `jsdoc`           | `false`     | Include descriptions and deprecation annotations.             |
| `exportFromIndex` | `true`      | Re-export the types from `index.ts`.                          |

For a model with read-only or write-only fields, responses use the model name and requests use a separate writable type, such as `UserWritable`. The same rule applies to nested models.

### Zod

Install `zod@^4.3.6` in the application and set `plugins: ['zod']`. The generated schemas work without an HTTP client. Call `parse` or `safeParse` where your application needs validation. Generated requests never run validation automatically.

```ts
import { zGetUserByNameData, zGetUserByNameResponse } from './generated';

const request = zGetUserByNameData.parse({ path: { username: 'alex' } });
const response = await fetch(`/api/users/${encodeURIComponent(request.path.username)}`);
const user = zGetUserByNameResponse.parse(await response.json());
```

The request schema accepts the parameters and body without `url`. For models with directional fields, request schemas use the writable model, such as `zUserWritable`. Responses use `zUser`.

To also validate a form or a specific HTTP status, enable additional exports.

```ts
import { defineConfig } from '@siberiacancode/apicraft';

export default defineConfig([
  {
    input: './api.yaml',
    output: './generated',
    plugins: [
      {
        name: 'zod',
        requestParts: ['path', 'body'],
        responseStatuses: true,
        errorStatuses: true,
        metadata: true,
        types: true
      }
    ]
  }
]);
```

```ts
import type { ZNewUserInput, ZNewUserOutput } from './generated';

import { zCreateUserRecordBody, zCreateUserRecordError422 } from './generated';

const draft: ZNewUserInput = { username: 'alex', email: 'alex@example.org' };
const value: ZNewUserOutput = zCreateUserRecordBody.parse(draft);
const result = zCreateUserRecordError422.safeParse({ message: 'Username already taken' });
```

The input type uses `z.input` and allows missing optional fields. The output type uses `z.output`, so `value.status` is a string when the schema supplies the default `pending`. The TypeScript plugin still exports `NewUser`.

| Option                              | Default   | Effect                                                                                                                                  |
| ----------------------------------- | --------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `prefix`                            | `'z'`     | Prefix schema names.                                                                                                                    |
| `objectMode`                        | `'strip'` | Remove unknown fields, reject them with `'strict'` or keep them with `'passthrough'`. Explicit `additionalProperties` takes precedence. |
| `requests`, `responses`, `errors`   | `true`    | Enable each group independently, including its optional exports.                                                                        |
| `defaults`                          | `true`    | Fill missing optional fields with their OpenAPI defaults.                                                                               |
| `exportFromIndex`                   | `true`    | Re-export schemas and inferred types through `index.ts`. Direct imports always work.                                                    |
| `requestParts`                      | `false`   | Use `true` or select from `['path', 'query', 'headers', 'body']`. Only documented parts produce exports.                                |
| `responseStatuses`, `errorStatuses` | `false`   | Export a schema per status alongside the general response or error schema.                                                              |
| `metadata`                          | `false`   | Read OpenAPI descriptions through `schema.meta()?.description`.                                                                         |
| `types`                             | `false`   | Use `true` for both inferred types or select `{ input: true }` or `{ output: true }`.                                                   |
| `names`                             | `{}`      | Override individual templates for `models`, `requests`, `responses` and `errors`.                                                       |

For example, `names: { models: '{prefix}{name}Model', requests: '{prefix}{name}{part}Input', errors: '{prefix}{name}Error{status}' }` produces `zUserModel`, `zGetUserByNameInput`, `zGetUserByNamePathInput` and `zGetUserByNameError404`. Templates use the model or operation name. Missing `{part}` and `{status}` placeholders append the part or status to the template for additional exports.

With `groupBy: 'standalone'` or `'class'`, import schemas from `zod.gen.ts`. With `'tags'` or `'paths'`, shared models live in `zod/models.gen.ts` and each operation has its own file under `zod/`. For example, with `baseUrl: '/api'`, the path `/api/users/{username}` produces `zod/users/{username}/get.gen.ts` in path grouping.

### Valibot

Install `valibot@^1.4.2` and set `plugins: ['valibot']`. The generated files import only Valibot for validation. No HTTP instance is needed.

```ts
import * as v from 'valibot';

import { vGetUserByNameData, vGetUserByNameResponse } from './generated';

const request = v.parse(vGetUserByNameData, { path: { username: 'alex' } });
const response = await fetch(`/api/users/${encodeURIComponent(request.path.username)}`);
const result = v.safeParse(vGetUserByNameResponse, await response.json());
```

Valibot supports the [same options as Zod](#zod) with the default prefix `v`. The `standalone` and `class` modes generate `valibot.gen.ts`. The `tags` and `paths` modes share `valibot/models.gen.ts` across operation files in `valibot/`.

Both plugins can run together. Their options apply independently.

```ts
import { defineConfig } from '@siberiacancode/apicraft';

export default defineConfig([
  {
    input: './api.yaml',
    output: './generated',
    plugins: [
      'zod',
      {
        name: 'valibot',
        requestParts: ['body'],
        errorStatuses: true,
        metadata: true,
        types: true
      }
    ]
  }
]);
```

With this configuration, use `v.parse(vCreateUserRecordBody, draft)` to check a form and `v.safeParse(vCreateUserRecordError422, data)` to check a specific error. Read descriptions with `v.getMetadata(vGetUserByNameResponse).description` or `v.getDescription(vGetUserByNameResponse)`. The inferred types `VNewUserInput` and `VNewUserOutput` use `v.InferInput` and `v.InferOutput` respectively.

Names exported by both validators through `index.ts` must be distinct, including inferred types. You can share a prefix if your templates produce distinct names. To keep identical names, set `exportFromIndex: false` on one plugin and import its schemas directly from the generated files.

### TanStack Query Plugin

Generate React Query query, mutations and options for your API requests:

```json
{
  "input": "api.yaml",
  "output": "generated/api",
  "instance": "fetches",
  "plugins": ["tanstack"]
}
```

### Faker.js plugin

Generate faker functions for your API schemas:

```json
{
  "input": "api.yaml",
  "output": "generated/api",
  "instance": "fetches",
  "plugins": ["faker"]
}
```

Set the plugin option to an object to specify `runtimeInstancePath`. This path provides a custom import that Apicraft will use instead of the default Faker.js instance.

```ts
export default defineConfig([
  {
    input: 'api.yaml',
    output: 'generated/api',
    baseUrl: '/api',
    plugins: [
      {
        name: 'faker',
        runtimeInstancePath: './src/lib/faker/instance' // must export { faker }
      }
    ]
  }
]);
```
