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

`input` accepts either a direct path/object value or an async/sync function that returns that value.
This is useful when the OpenAPI source needs to be resolved dynamically before generation starts.

```ts
import { apicraft } from '@siberiacancode/apicraft';

export default apicraft([
  {
    input: async () => {
      const schema = await getSchema();

      return schema;
    },
    // input: 'api.yaml',
    // input: 'http://api.example.com/api.yaml',
    // input: {
    //   version: '3.0.0',
    //   paths: {
    //     '/api/users': {
    //       get: {
    //         operationId: 'getUser'
    //       }
    //     }
    //   }
    // },
    output: 'generated/api',
    instance: 'fetches'
  }
]);
```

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

### `runtimeInstancePath`

Set `runtimeInstancePath` to the module that exports your HTTP client as `instance`.
Apicraft uses this client for all generated requests.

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

You can also export any of these types from the same file to describe the values your client returns.

```ts
export type ApicraftApiData<Data, Status> = Status extends 201 ? { result: Data } : Data;
export type ApicraftApiError<Error, _Status> = Error & { notification: string };
export type ApicraftApiResponse<Response> = Response & { requestId: string };
```

If you used `ApicraftApiResponse<Data, Error>`, switch to `ApicraftApiResponse<Response>` and regenerate your client.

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

## Response types

Check `response.status` to narrow the type of `response.data`.

```ts
const response = await getUserByName({ path: { username: 'alice' } });

if (response.status === 200) {
  showUser(response.data);
}
```

Apicraft matches the exact status code first, then a range such as `4XX`, then `default`.
Ofetch returns the response body directly.

## Plugins

### TanStack Query Plugin

Generate queries, mutations and options for your API requests.
Hooks infer the request's return type and accept both HTTP errors and TanStack Query's `DefaultError`.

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
