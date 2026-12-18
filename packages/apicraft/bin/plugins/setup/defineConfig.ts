import type { ApicraftSelection } from '@/src/types';

import type { ApicraftParsedOption } from '../../schemas';

export type ApicraftPluginContext<Options extends object = object> = ApicraftSelection & {
  config: Options &
    Pick<ApicraftParsedOption, 'baseUrl' | 'groupBy' | 'nameBy'> & { generateOutput: string };
  createFile: (name: string) => { add: (content: string) => void };
};

export interface ApicraftClientPlugin {
  exportFromIndex?: boolean;
  name: string;
  handler: (context: ApicraftPluginContext) => void;
}

export const defineConfig =
  <Options extends object>(plugin: {
    name: string;
    handler: (context: ApicraftPluginContext<Options>) => void;
  }) =>
  (options: Options & { exportFromIndex?: boolean }): ApicraftClientPlugin => ({
    name: plugin.name,
    exportFromIndex: options.exportFromIndex,
    handler: (context) => plugin.handler({ ...context, config: { ...context.config, ...options } })
  });
