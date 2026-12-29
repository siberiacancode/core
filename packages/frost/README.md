# ❄ Frost

Read-only dependency reports for Node.js 22+ projects. The CLI and the server API use the same analysis.

## Run in this repository

```sh
pnpm install --frozen-lockfile
pnpm --filter @siberiacancode/frost... build
# Link the compiled CLI on a fresh checkout
pnpm install --offline --frozen-lockfile --ignore-scripts --filter siberiacancode-core
npx --no-install frost
npx --no-install frost --production --json > frost.json
```

Install **@siberiacancode/frost** as a local dependency before using the short command elsewhere. The unscoped npm package named `frost` is unrelated. No global installation is needed.

## CI

```sh
npx --no-install frost --json --fail-on critical,high > frost.json
```

Store the file as an artifact even when the command fails. JSON goes to stdout. Fatal errors also go to stderr.

| Exit status | Meaning                                           |
| ----------- | ------------------------------------------------- |
| 0           | Scan completed and no selected severity matched   |
| 1           | At least one finding matched a selected severity  |
| 2           | Invalid input, failed request or partial coverage |

The default is to report all findings without failing a complete scan. `--fail-on` accepts exact severity names from `critical,high,moderate,low,unknown`. Partial results take precedence over severity failures.

- `--cwd path` selects the project directory.
- `--production` skips devDependency roots. This does not establish runtime reachability.
- `--include name,name` and `--exclude name,name` filter exact package names after traversal.
- `--maturity-period 7` limits recommendations to releases at least seven days old.
- `--registry URL` and `--osv-url URL` select alternative API base URLs.

## Node API

Both ESM imports and CommonJS `require('@siberiacancode/frost')` expose the same functions.

```ts
import { analyze } from '@siberiacancode/frost';

const local = await analyze({ cwd: './app', production: true });

// From a repository API, without checking out files
const report = await analyze({
  packageJson: JSON.parse(packageJsonText),
  lockFile: lockFileText,
  lockFileName: 'pnpm-lock.yaml',
  maturityPeriod: 7,
  nodeVersion: '22.14.0'
});

if (report.errors.length) console.warn(report.errors);
const { summary } = report;
```

Invalid project files can throw. Check `errors` before using a partial report. Each report includes `schemaVersion`, an ISO creation time, duration in milliseconds, project information, summaries, the dependency list, version data and advisory matches. To run individual checks use `analyzeDependencies(files, options)` and pass its `packages` to `analyzeFreshness(packages, options)` or `analyzeVulnerabilities(packages, options)`.

## Coverage

Supports npm package-lock v2/v3, pnpm lockfile v9, Yarn Classic and Berry, and Bun text lockfiles. When sending a Yarn monorepo from memory, pass `workspaces` as a map from relative directory to parsed package.json. Local Yarn scans read workspace manifests from disk. Binary bun.lockb is unsupported. If several lockfiles exist, set packageManager in the root manifest.

Counts use distinct package name and resolved version pairs. Direct dependencies from all workspaces are checked for freshness, deprecation and Node compatibility. Each declaration retains its own version range. Wanted is the highest stable version allowed by that range. Recommended also considers age, deprecation and Node compatibility, without checking the candidate for advisories. Non-semver declarations may have no recommendation. Libyears measure the difference in publication dates between current and latest, summed across direct package versions with known dates.

OSV checks cover direct and transitive resolved versions. Each match includes one shortest dependency path. A single advisory may affect several versions. Fixed versions come from individual advisories and may require updating an upstream package. Severity uses OSV database-specific labels and falls back to unknown.

By default, Frost sends direct dependency names to the public npm registry and package names and exact versions to OSV. It does not upload project files or read .npmrc credentials. For private projects, configure trusted API endpoints or exclude private packages before scanning.
