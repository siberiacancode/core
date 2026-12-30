export type DependencyType =
  | 'dependencies'
  | 'devDependencies'
  | 'optionalDependencies'
  | 'peerDependencies';

export type LockFileType = 'bun' | 'npm' | 'pnpm' | 'yarn';

export interface VersionRange {
  /** Whether the parser considers this an exact pin (no operator). */
  exact: boolean;
  /**
   * The leading operator/prefix, if any: `^`, `~`, `>=`, `>`, `<=`, `<`,
   * `=`, `*`, `npm:`, `workspace:`, `file:`, `git:`, `link:`, ... `null`
   * when the range is an exact pinned version with no prefix.
   */
  operator: string | null;
  /** The raw range string exactly as it appeared in the lockfile. */
  raw: string;
  /** Effective range from a catalog or npm alias, when available. */
  resolved?: string;
  /** The version portion with the operator stripped (`1.2.0`). */
  version: string;
}

export interface ParsedDependency {
  dependencies: ParsedDependency[];
  devDependencies: ParsedDependency[];
  name: string;
  optionalDependencies: ParsedDependency[];
  peerDependencies: ParsedDependency[];
  /** One record per outgoing link, with the requested range and its type. */
  requires: DependencyEdge[];
  version: string;
}

export interface DependencyEdge {
  /** Declared dependency name when it differs from the resolved package. */
  alias?: string;
  /** The node that owns this record; never serialised. */
  from: ParsedDependency;
  /** The required package. */
  node: ParsedDependency;
  range: VersionRange | null;
  type: DependencyType;
}

export interface ParsedLockFile {
  packages: ParsedDependency[];
  root: ParsedDependency;
  type: LockFileType;
  workspaces?: Record<string, ParsedDependency>;
}

export type Catalogs = Record<string, Record<string, string>>;

export interface PackageJson {
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
  name?: string;
  optionalDependencies?: Record<string, string>;
  packageManager?: string;
  peerDependencies?: Record<string, string>;
  peerDependenciesMeta?: Record<string, { optional?: boolean }>;
  version?: string;
  workspaces?: string[] | { packages: string[] };
}
