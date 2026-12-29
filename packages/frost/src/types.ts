import type { DependencyType, PackageJson } from '@siberiacancode/lockparse';

export type LockFileName = 'bun.lock' | 'package-lock.json' | 'pnpm-lock.yaml' | 'yarn.lock';

export interface ProjectFiles {
  lockFile: string;
  lockFileName: LockFileName;
  packageJson: PackageJson;
  workspaces?: Record<string, PackageJson>;
}

export interface Options {
  exclude?: string[];
  include?: string[];
  maturityPeriod?: number;
  nodeVersion?: string;
  osvUrl?: string;
  production?: boolean;
  registry?: string;
}

export type AnalyzeOptions = Options & (ProjectFiles | { cwd?: string });

export interface Dependency {
  direct: { workspace: string; type: DependencyType; range: string | null }[];
  name: string;
  path: string[];
  version: string;
}

export interface AnalysisError {
  message: string;
  source: 'lockfile' | 'osv' | 'registry';
  target: string;
}

export const severities = ['critical', 'high', 'moderate', 'low', 'unknown'] as const;
export type Severity = (typeof severities)[number];
