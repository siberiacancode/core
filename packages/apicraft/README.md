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

Each configuration generates an independent client. Within one configuration, combine YAML or JSON files, URLs, document objects and functions returning one or more sources. When fetching JSON yourself, return the parsed document with `response.json()`. Functions may be synchronous or asynchronous. References resolve relative to their own source. Identical models with the same name are shared. Conflicting definitions, routes or operation IDs stop generation and identify both sources.

```ts
import { defineConfig } from '@siberiacancode/apicraft';

export default defineConfig([
  {
    input: ['./users.yaml', () => 'https://example.org/orders.json'],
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

## Plugins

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
