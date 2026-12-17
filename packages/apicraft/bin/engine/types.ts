import type ts from 'typescript';

import type { ApicraftOption } from '../schemas';
import type { filterDocument } from './filterDocument';

export interface GeneratedFile {
  add: (...statements: ts.Statement[]) => void;
}

export type PluginContext<Options extends object = object> = ReturnType<typeof filterDocument> & {
  config: Options &
    Pick<ApicraftOption, 'baseUrl' | 'groupBy' | 'nameBy'> & { generateOutput: string };
  createFile: (name: string) => GeneratedFile;
};

export interface ClientPlugin {
  exportFromIndex?: boolean;
  name: string;
  handler: (context: PluginContext) => void;
}

export type ResolvePlugins = (option: ApicraftOption) => ClientPlugin[];
