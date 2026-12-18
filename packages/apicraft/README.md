# 🔮 apicraft

Generate types, requests and hooks for your API with one command.

## Installation

```bash
npm install @siberiacancode/apicraft
```

## Usage

Create `apicraft.config.ts`:

```typescript
import { apicraft } from '@siberiacancode/apicraft';

export default apicraft([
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

ApiCraft runs on Node.js 22.13 or later. Keep `export default apicraft([...])` in your config. The helper returns the configuration without generating files. Run `await generate(config)` to generate files from code. The CLI alone offers to install missing dependencies.

```ts
import { generate, parseOpenApi } from '@siberiacancode/apicraft';

import config from './apicraft.config';

const document = await parseOpenApi('./api.yaml');
console.info(document.info?.title);
await generate(config);
```

`parseOpenApi` validates one OpenAPI 3.0 or 3.1 document and bundles its references using Redocly. It returns an `ApicraftOpenApiDocument` without writing output. Replace Hey API's `parser` settings with `filters` and plugin options. Remove third-party plugins and use the built-in plugin names.

## CLI

### generate

```bash
npx apicraft generate
```

- `--input, -i` - Path to input OpenAPI specification file (YAML or JSON)
- `--output, -o` - Path to output folder for generated files
- `--config, -c` - Path to a specific `apicraft.config.(js|ts)` file

## Configuration

Apicraft consumes an array of options exported from `apicraft.config.ts`.

### `input`

Each configuration takes one OpenAPI source and generates an independent client. Use a YAML or JSON file path, a URL, a document object, or a synchronous or asynchronous function that returns one of these. When fetching JSON yourself, return the parsed document with `response.json()`.

For multiple specifications, add a separate configuration for each one.

```ts
import { apicraft } from '@siberiacancode/apicraft';

export default apicraft([
  {
    input: './users.yaml',
    output: './generated/users',
    filters: {
      include: { paths: ['/api/users/**'], methods: ['GET'] },
      exclude: { deprecated: true },
      schemas: ['Shared*']
    }
  },
  {
    input: () => 'https://example.org/orders.json',
    output: './generated/orders',
    filters: { include: { tags: ['orders'], operationIds: [/^list/] } }
  }
]);
```

### `filters`

Use `include` and `exclude` to select operations by path, method, tag, operation ID or deprecation status. All conditions in one rule must match. Any rule in an array can match. Exclusions take priority.

Paths, tags, operation IDs and schema names accept exact strings, regular expressions and wildcards. Paths are matched against the original OpenAPI path before applying `baseUrl`. A trailing slash matters.

| Path pattern               | Matches                                                       |
| -------------------------- | ------------------------------------------------------------- |
| `/users/{id}`              | The exact OpenAPI path `/users/{id}`                          |
| `/users/:id` or `/users/*` | One nonempty segment, including `/users/{id}` and `/users/me` |
| `/users/**`                | Any suffix after `/users/`, including nested paths            |
| `/users/list*`             | A segment beginning with `list`, including `list` itself      |

Add a synchronous `match` function to either rule to check operation metadata. It runs after the other conditions pass and must return `true` or `false`. Its argument is an `ApicraftOperationEntry` with the original `path`, lowercase `method`, OpenAPI `operation` and merged path and operation `parameters`.

```ts
import { apicraft } from '@siberiacancode/apicraft';

export default apicraft([
  {
    input: './api.yaml',
    output: './generated',
    filters: {
      include: [
        {
          paths: ['/users/:id'],
          methods: ['GET'],
          match: ({ parameters }) => parameters.some((param) => param.in === 'query')
        },
        { tags: ['public'] }
      ],
      exclude: { match: ({ operation }) => operation.operationId?.startsWith('internal') ?? false }
    }
  }
]);
```

Without filters all models are kept. With operation filters, the client includes every model referenced by selected operations, including indirect and recursive dependencies. Set `schemas` to an array of original model name patterns to include extra models, `'all'` to include every model or `'used'` to keep only dependencies.

### `output`

Use a directory path or `{ path: './generated', clean: true, indexFile: false }`. The index is enabled by default. Cleaning is opt-in and removes only files carrying ApiCraft's generated header. On macOS and Windows use native paths for output directories. Generated module imports use forward slashes.

### `baseUrl`

`baseUrl` lets you describe the path prefix that every request should strip while generating the
client. This is particularly useful when a reverse-proxy rewrites the upstream path.

```ts
import { apicraft } from '@siberiacancode/apicraft';

export default apicraft([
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
export default apicraft([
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

## Plugins

### TypeScript

Each client includes one `types.gen.ts` file by default. Import types from the output directory or directly from this file. To override defaults, add one `typescript` entry to `plugins`.

```ts
import { apicraft } from '@siberiacancode/apicraft';

export default apicraft([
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
export default apicraft([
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
