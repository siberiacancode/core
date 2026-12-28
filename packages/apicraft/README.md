<div align="center">
  <a href="https://siberiacancode.dev/docs/apicraft/">
    <picture>
      <img alt="Apicraft logo" src="https://siberiacancode.dev/branding/apicraft.png" height="128">
    </picture>
  </a>
  <h1>Apicraft</h1>
</div>

Generate TypeScript types, HTTP clients and React Query hooks from an OpenAPI specification.

## Documentation

Visit [siberiacancode.dev/docs/apicraft](https://siberiacancode.dev/docs/apicraft/) for the full documentation and examples.

## Getting started

```bash
npm install @siberiacancode/apicraft
```

Save your OpenAPI specification as `api.yaml` and generate TypeScript types.

```bash
npx apicraft generate -i ./api.yaml -o ./generated/types
```

## Axios

To generate a typed client, install `axios` and create `apicraft.config.ts` next to `api.yaml`.

```ts
import { apicraft } from '@siberiacancode/apicraft';

export default apicraft([{ input: './api.yaml', output: './generated/api', instance: 'axios' }]);
```

```bash
npx apicraft generate
```

Import the generated requests and types from `./generated/api`.
